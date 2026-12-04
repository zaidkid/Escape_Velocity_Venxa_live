# Vinxa Live

Vinxa Live is a no-bot, browser-tab meeting notetaker. The current build captures shared-tab and microphone audio after consent and streams it to FastAPI and Gnani for live transcription. Meeting persistence, PostgreSQL, and on-stop notes are later phases.

## Run the frontend

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in desktop Chrome or Edge. Tab-audio capture requires a secure context; localhost is supported. Copy `.env.example` to `.env.local` if FastAPI runs at a different origin, then set `NEXT_PUBLIC_API_BASE_URL`.

## Run the backend

See [`../backend/README.md`](../backend/README.md) for FastAPI setup and the Gnani streaming transcription API key.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```
