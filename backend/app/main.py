"""FastAPI WebSocket bridge to Gnani's real-time STT stream."""

import asyncio
import json
import logging
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import insert
from websockets.asyncio.client import connect as websocket_connect

from app.config import allowed_origins, get_env
from app.database import DATABASE_URL, SessionFactory, engine
from app.models import Meeting, TranscriptSegment

logger = logging.getLogger(__name__)
GNANI_API_KEY = get_env("GNANI_API_KEY")
GNANI_MODEL = get_env("GNANI_MODEL", "prisma-v3.0")
GNANI_LANGUAGE = get_env("GNANI_LANGUAGE", "en-IN")
ALLOWED_ORIGINS = allowed_origins()

app = FastAPI(title="Vinxa Live Transcription", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
async def health() -> dict[str, object]:
    return {"status": "ok", "transcription_configured": bool(GNANI_API_KEY)}


@app.get("/health/database")
async def database_health() -> dict[str, str]:
    if not DATABASE_URL:
        raise HTTPException(status_code=503, detail="DATABASE_URL is not configured")
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
        return {"status": "ok"}
    except Exception:
        logger.exception("Database health check failed")
        raise HTTPException(status_code=503, detail="Database is unavailable")


async def create_meeting(meeting_id: str, title: str, started_at: datetime) -> None:
    async with SessionFactory() as session, session.begin():
        statement = insert(Meeting).values(
            id=meeting_id, title=title or "Untitled meeting", status="in_progress",
            started_at=started_at,
        ).on_conflict_do_nothing(index_elements=[Meeting.id])
        await session.execute(statement)


async def persist_transcript_line(meeting_id: str, line: dict) -> None:
    values = {
        "meeting_id": meeting_id,
        "provider_segment_id": str(line["id"]),
        "text": line["text"],
        "start_ms": line["start_ms"],
        "end_ms": line["end_ms"],
        "is_final": line["is_final"],
    }
    async with SessionFactory() as session, session.begin():
        statement = insert(TranscriptSegment).values(**values)
        statement = statement.on_conflict_do_update(
            constraint="uq_transcript_meeting_provider_segment",
            set_={key: statement.excluded[key] for key in ("text", "start_ms", "end_ms", "is_final")}
            | {"updated_at": text("now()")},
        )
        await session.execute(statement)


async def finish_meeting(meeting_id: str, started_at: datetime, status: str) -> None:
    ended_at = datetime.now(timezone.utc)
    async with SessionFactory() as session, session.begin():
        meeting = await session.get(Meeting, meeting_id)
        if meeting is not None:
            meeting.status = status
            meeting.ended_at = ended_at
            meeting.duration_seconds = max(0, int((ended_at - started_at).total_seconds()))


def gnani_headers(sample_rate: int) -> dict[str, str]:
    return {
        "x-api-key-id": GNANI_API_KEY,
        "model": GNANI_MODEL,
        "language_code": GNANI_LANGUAGE,
        "x-sample-rate": str(sample_rate),
        "x-min-silence-ms": "350",
    }


def timestamp_ms(value: str | None) -> int | None:
    if not value:
        return None
    try:
        return int(datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp() * 1000)
    except (TypeError, ValueError):
        return None


def transcript_line(payload: dict, connected_at_ms: int) -> dict | None:
    if payload.get("type") != "transcript":
        return None
    text = str(payload.get("text") or "").strip()
    if not text:
        return None

    emitted_at_ms = timestamp_ms(payload.get("timestamp"))
    latency_ms = max(0, int(payload.get("latency", 0) or 0))
    duration_ms = max(0, int(payload.get("audio_duration_ms", 0) or 0))
    end_ms = max(0, (emitted_at_ms - connected_at_ms - latency_ms) if emitted_at_ms else 0)
    start_ms = max(0, end_ms - duration_ms)
    return {
        "id": str(payload.get("segment_id") or payload.get("segment_index") or start_ms),
        "speaker": "Unidentified",
        "text": text,
        "start_ms": start_ms,
        "end_ms": max(start_ms, end_ms),
        "is_final": bool(payload.get("is_final", True)),
    }


async def send_error(websocket: WebSocket, code: str, message: str) -> None:
    try:
        await websocket.send_json({"type": "error", "code": code, "message": message})
    except (RuntimeError, WebSocketDisconnect):
        pass


@app.websocket("/ws/transcribe")
async def transcribe(websocket: WebSocket) -> None:
    origin = websocket.headers.get("origin")
    if origin and origin not in ALLOWED_ORIGINS:
        await websocket.close(code=1008, reason="Origin is not allowed")
        return

    await websocket.accept()
    upstream = None
    meeting_id = ""
    meeting_started_at: datetime | None = None
    meeting_persisted = False
    meeting_completed = False
    transcript_queue: asyncio.Queue[dict | None] | None = None
    persistence_task: asyncio.Task | None = None
    try:
        start = await websocket.receive_json()
        sample_rate = int(start.get("sample_rate", 0))
        if (
            start.get("type") != "start"
            or start.get("encoding") != "pcm_s16le"
            or not 8_000 <= sample_rate <= 48_000
        ):
            await send_error(
                websocket,
                "invalid_audio_config",
                "Expected mono signed 16-bit PCM and a supported sample rate.",
            )
            await websocket.close(code=1008)
            return
        if not GNANI_API_KEY:
            await send_error(
                websocket,
                "transcription_not_configured",
                "Add GNANI_API_KEY to backend/.env, then restart FastAPI.",
            )
            await websocket.close(code=1011)
            return

        meeting_id = str(start.get("meeting_id") or uuid4())
        meeting_title = str(start.get("title") or "Untitled meeting")[:500]
        meeting_started_at = datetime.now(timezone.utc)
        try:
            await create_meeting(meeting_id, meeting_title, meeting_started_at)
            meeting_persisted = True
        except Exception:
            # Keep the existing transcription path available if PostgreSQL is unavailable.
            logger.exception("Could not persist meeting %s at stream start", meeting_id)

        try:
            upstream = await websocket_connect(
                "wss://api.vachana.ai/stt/v3/stream",
                additional_headers=gnani_headers(sample_rate),
                open_timeout=10,
                ping_interval=20,
                max_size=2**20,
            )
        except Exception:
            await send_error(
                websocket,
                "transcription_unavailable",
                "Could not connect to Gnani. Check the API key, language access, and network connection.",
            )
            await websocket.close(code=1011)
            return

        try:
            connected = json.loads(await asyncio.wait_for(upstream.recv(), timeout=10))
        except Exception:
            await send_error(websocket, "transcription_unavailable", "Gnani did not confirm the transcription session.")
            await websocket.close(code=1011)
            return
        if connected.get("type") == "error":
            await send_error(websocket, "transcription_unavailable", str(connected.get("message", "Gnani rejected the session.")))
            await websocket.close(code=1011)
            return
        if connected.get("type") != "connected":
            await send_error(websocket, "transcription_unavailable", "Gnani returned an unexpected session response.")
            await websocket.close(code=1011)
            return

        connected_at_ms = timestamp_ms(connected.get("timestamp")) or int(datetime.now(timezone.utc).timestamp() * 1000)
        await websocket.send_json({"type": "ready"})
        stopped = asyncio.Event()
        transcript_queue = asyncio.Queue()

        async def persist_transcripts() -> None:
            while True:
                line = await transcript_queue.get()
                if line is None:
                    return
                if meeting_persisted:
                    try:
                        await persist_transcript_line(meeting_id, line)
                    except Exception:
                        # Database writes run off the audio response path. A persistence
                        # issue must not add latency to or terminate the live Gnani stream.
                        logger.exception("Could not persist transcript segment for meeting %s", meeting_id)

        persistence_task = asyncio.create_task(persist_transcripts())

        async def send_audio() -> None:
            while True:
                message = await websocket.receive()
                if message.get("bytes") is not None:
                    chunk = message["bytes"]
                    if len(chunk) != 1_024:
                        await send_error(websocket, "invalid_audio_chunk", "Gnani expects 1,024-byte PCM frames at 16 kHz.")
                        continue
                    await upstream.send(chunk)
                elif message.get("text"):
                    control = json.loads(message["text"])
                    if control.get("type") == "stop":
                        await upstream.send(json.dumps({"type": "commit"}))
                        stopped.set()
                        return

        async def receive_transcripts() -> None:
            async for raw in upstream:
                try:
                    payload = json.loads(raw)
                except (TypeError, json.JSONDecodeError):
                    continue
                if payload.get("type") == "error":
                    await send_error(websocket, "transcription_provider_error", str(payload.get("message", "Gnani transcription failed.")))
                    return
                line = transcript_line(payload, connected_at_ms)
                if line:
                    transcript_queue.put_nowait(line)
                    await websocket.send_json({"type": "transcript", "line": line})
                    if stopped.is_set():
                        return

        sender = asyncio.create_task(send_audio())
        receiver = asyncio.create_task(receive_transcripts())
        done, pending = await asyncio.wait({sender, receiver}, return_when=asyncio.FIRST_COMPLETED)
        if stopped.is_set() and receiver in pending:
            try:
                await asyncio.wait_for(receiver, timeout=2.5)
                pending.discard(receiver)
                done.add(receiver)
            except asyncio.TimeoutError:
                receiver.cancel()
        for task in pending:
            task.cancel()
        await asyncio.gather(*pending, return_exceptions=True)
        for task in done:
            exception = task.exception()
            if exception and not isinstance(exception, WebSocketDisconnect):
                raise exception
        if stopped.is_set():
            await websocket.send_json({"type": "done"})
            meeting_completed = True
    except WebSocketDisconnect:
        pass
    except (ValueError, json.JSONDecodeError):
        await send_error(websocket, "invalid_message", "The WebSocket received an invalid control message.")
    except Exception:
        await send_error(websocket, "transcription_error", "The live transcription stream ended unexpectedly. Local audio recording may continue.")
    finally:
        if transcript_queue is not None and persistence_task is not None and not persistence_task.done():
            transcript_queue.put_nowait(None)
            await asyncio.gather(persistence_task, return_exceptions=True)
        if meeting_persisted and meeting_started_at is not None:
            try:
                await finish_meeting(
                    meeting_id, meeting_started_at,
                    "completed" if meeting_completed else "interrupted",
                )
            except Exception:
                logger.exception("Could not finalize meeting %s", meeting_id)
        if upstream is not None:
            await upstream.close()
