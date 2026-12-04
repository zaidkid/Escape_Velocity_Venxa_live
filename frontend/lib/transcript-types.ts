export type TranscriptLine = {
  id: string;
  text: string;
  speaker: string;
  startMs: number;
  endMs: number;
  isFinal: boolean;
};

export type TranscriptionStatus = "idle" | "connecting" | "connected" | "unavailable";

