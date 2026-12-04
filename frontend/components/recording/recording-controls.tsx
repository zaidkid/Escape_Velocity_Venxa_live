"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Check, Mic2, Radio, ShieldCheck, Square, X } from "lucide-react";
import type { TranscriptLine, TranscriptionStatus } from "@/lib/transcript-types";

function formatElapsed(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

export function ConsentRecordDialog({ onClose, onStart, error, isStarting }: {
  onClose: () => void;
  onStart: (title: string) => Promise<void>;
  error: string;
  isStarting: boolean;
}) {
  const [title, setTitle] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim() && consentAccepted) void onStart(title.trim());
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isStarting) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="record-dialog-title" className="dialog-card">
      <div className="flex items-start justify-between"><div><span className="dialog-icon"><Mic2 size={19} /></span><h2 id="record-dialog-title" className="mt-4 text-xl font-semibold tracking-[-0.04em]">Start a new meeting</h2><p className="mt-1 text-sm text-[#858795]">Capture the call from this browser tab.</p></div><button className="icon-button" aria-label="Close" disabled={isStarting} onClick={onClose}><X size={18} /></button></div>
      <form onSubmit={submit} className="mt-6">
        <label htmlFor="meeting-title" className="field-label">Meeting name</label>
        <input autoFocus id="meeting-title" className="text-field mt-2" placeholder="e.g. Weekly product sync" value={title} onChange={(event) => setTitle(event.target.value)} />

        <div className="capture-sources mt-4">
          <div className="capture-source"><span className="capture-source-icon"><Radio size={15} /></span><span><b>Browser tab audio</b><small>Select the call tab and enable tab audio in the browser picker.</small></span></div>
          <div className="capture-source"><span className="capture-source-icon"><Mic2 size={15} /></span><span><b>Your microphone</b><small>Your browser will ask for microphone access next.</small></span></div>
        </div>

        <label className="consent-row mt-4"><input type="checkbox" checked={consentAccepted} onChange={(event) => setConsentAccepted(event.target.checked)} /><span className="consent-check"><Check size={12} /></span><span>I have informed everyone on this call that it will be recorded.</span></label>
        <p className="consent-privacy"><ShieldCheck size={13} />Capture starts only after you confirm and grant browser permissions.</p>
        {error && <div role="alert" className="capture-error"><AlertCircle size={15} /><span>{error}</span></div>}
        <div className="mt-6 flex justify-end gap-2"><button type="button" className="secondary-button" disabled={isStarting} onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={!title.trim() || !consentAccepted || isStarting}><Mic2 size={15} />{isStarting ? "Waiting for permissions…" : "Consent & start recording"}</button></div>
      </form>
    </section>
  </div>;
}

export function RecordingIndicator({ title, elapsedSeconds, isStopping, transcriptionStatus, onStop }: {
  title: string;
  elapsedSeconds: number;
  isStopping: boolean;
  transcriptionStatus: TranscriptionStatus;
  onStop: () => void;
}) {
  return <div className="recording-indicator" role="status" aria-live="polite">
    <span className="recording-pulse" />
    <span className="recording-indicator-copy"><b>Recording</b><span>{title}</span></span>
    <span className="recording-timer">{formatElapsed(elapsedSeconds)}</span>
    <span className="recording-source-badge"><Radio size={13} />Tab</span>
    <span className="recording-source-badge"><Mic2 size={13} />Mic</span>
    <span className={`transcript-connection transcript-${transcriptionStatus}`} title={`Transcription: ${transcriptionStatus}`} aria-label={`Transcription ${transcriptionStatus}`} />
    <button className="recording-stop" onClick={onStop} disabled={isStopping}><Square size={12} fill="currentColor" />{isStopping ? "Saving…" : "Stop"}</button>
  </div>;
}

export function LiveTranscriptPanel({ lines, status, error }: {
  lines: TranscriptLine[];
  status: TranscriptionStatus;
  error: string;
}) {
  const formatTime = (milliseconds: number) => {
    const seconds = Math.floor(milliseconds / 1000);
    return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  };
  return <section className="live-transcript-panel" aria-label="Live transcript">
    <header className="transcript-panel-header"><div><span className="transcript-panel-icon"><Radio size={15} /></span><span><b>Live transcript</b><small>Timestamped speech segments</small></span></div><span className={`transcript-status transcript-status-${status}`}><i />{status === "connected" ? "Listening" : status === "connecting" ? "Connecting" : status === "unavailable" ? "Unavailable" : "Standby"}</span></header>
    {error && <p className="transcript-error"><AlertCircle size={14} />{error}</p>}
    {lines.length ? <div className="transcript-lines">{lines.map((line) => <article key={line.id} className={`transcript-line ${line.isFinal ? "" : "transcript-line-interim"}`}><time>{formatTime(line.startMs)}</time><b>{line.speaker}</b><p>{line.text}{!line.isFinal && <span className="interim-label"> live</span>}</p></article>)}</div> : <div className="transcript-empty"><span className="transcript-listening-dot" /><p>{status === "connected" ? "Listening for speech. Your transcript will appear here." : status === "connecting" ? "Opening a secure stream to the transcription backend…" : error ? "Audio recording can continue while transcription is unavailable." : "Start a recording to see live transcript lines."}</p></div>}
  </section>;
}
