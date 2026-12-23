import { decodeCobs } from "./cobs.ts";
import { type FrameVerdict, readFrame } from "./frame.ts";

const THE_LONGEST_SEGMENT = 47;

interface SegmentPlace {
  readonly offset: number;
  readonly length: number;
}

type SegmentVerdict =
  FrameVerdict | { readonly outcome: "rejected"; readonly reason: "malformed-cobs" };

export type Candidate = SegmentPlace & SegmentVerdict;

export interface UnfinishedTail extends SegmentPlace {
  readonly outcome: "unfinished";
}

export interface FrameReceiver {
  readonly push: (chunk: Uint8Array) => readonly Candidate[];
  readonly end: () => UnfinishedTail | undefined;
}

function readSegment(segment: Uint8Array): SegmentVerdict {
  const decoded = decodeCobs(segment);

  return decoded ? readFrame(decoded) : { outcome: "rejected", reason: "malformed-cobs" };
}

export function createFrameReceiver(): FrameReceiver {
  const held = new Uint8Array(THE_LONGEST_SEGMENT);
  let offset = 0;
  let length = 0;

  const theCandidate = (): Candidate => {
    const verdict: SegmentVerdict =
      length > THE_LONGEST_SEGMENT
        ? { outcome: "rejected", reason: "oversized" }
        : readSegment(held.subarray(0, length));

    return { ...verdict, offset, length };
  };

  const push = (chunk: Uint8Array): readonly Candidate[] => {
    const candidates: Candidate[] = [];

    for (const byte of chunk) {
      if (byte === 0) {
        if (length > 0) {
          candidates.push(theCandidate());
        }

        offset += length + 1;
        length = 0;
      } else {
        if (length < THE_LONGEST_SEGMENT) {
          held[length] = byte;
        }

        length += 1;
      }
    }

    return candidates;
  };

  const end = (): UnfinishedTail | undefined => {
    const tail: UnfinishedTail | undefined =
      length > 0 ? { outcome: "unfinished", offset, length } : undefined;

    offset = 0;
    length = 0;

    return tail;
  };

  return { push, end };
}
