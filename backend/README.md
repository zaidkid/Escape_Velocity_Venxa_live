# Vinxa Live transcription backend

The backend streams browser PCM audio to Gnani Prisma and returns timestamped transcript events over the existing WebSocket. It persists meeting metadata and live transcript segments in PostgreSQL; summary, decision, action-item, and share-link tables are ready for later workflow integration.

## Setup on Windows

The backend virtual environment is `backend/venv`. From this folder:

```powershell
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `GNANI_API_KEY` and `DATABASE_URL` in `.env` (the existing `.env` is preserved). PostgreSQL 18 should have a database named `vinxa_live`. Install dependencies and apply migrations:

```powershell
python -m pip install -r requirements.txt
python -m alembic upgrade head
```

Then run:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The frontend connects to `ws://localhost:8000/ws/transcribe`; its start and transcript message formats are unchanged. `/health` reports whether the Gnani key is configured, and `/health/database` checks PostgreSQL connectivity. The server creates a meeting when the stream starts, saves transcript segments asynchronously, and marks the meeting completed or interrupted when the stream ends. Browser capture requires localhost or HTTPS and the user must select the meeting tab with tab audio enabled, then grant microphone permission.

The `meetings`, `speakers`, `transcript_segments`, `meeting_summaries`, `decisions`, `action_items`, and `share_links` tables are managed by Alembic. Audio blobs remain in the browser; `recording_reference` and `recording_mime_type` are metadata fields for a future external file reference.

## Latency

Audio is captured at 16 kHz and sent as 1,024-byte signed 16-bit PCM frames every 32 ms. `GNANI_LANGUAGE=en-IN` constrains the realtime session to Indian English. Gnani emits completed segments after its voice activity detector sees a pause; this provider path does not provide partial words or realtime speaker diarization, so segments are marked `Unidentified`. Speaker diarization and latency under two seconds must be verified separately against the project requirements and actual calls.
