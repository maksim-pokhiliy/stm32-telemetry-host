import { type FrameVerdict } from "./frame.ts";

interface SegmentPlace {
  readonly offset: number;
  readonly length: number;
}

export type Candidate = SegmentPlace &
  (FrameVerdict | { readonly outcome: "rejected"; readonly reason: "malformed-cobs" });

export interface UnfinishedTail extends SegmentPlace {
  readonly outcome: "unfinished";
}

export interface FrameReceiver {
  readonly push: (chunk: Uint8Array) => readonly Candidate[];
  readonly end: () => UnfinishedTail | undefined;
}

export function createFrameReceiver(): FrameReceiver {
  throw new Error("createFrameReceiver is not implemented");
}
