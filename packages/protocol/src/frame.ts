import { type CalibBody, readCalibBody, THE_CALIB_LENGTH } from "./calib.ts";
import { crcOf } from "./crc.ts";
import { type DiagBody, readDiagBody, THE_DIAG_LENGTH } from "./diag.ts";
import { readSampleBody, type SampleBody, THE_SAMPLE_LENGTH } from "./sample.ts";

const THE_LONGEST_FRAME = 46;

const THE_SHORTEST_FRAME = 4;

const THE_SUPPORTED_VERSION = 1;

const THE_CRC_LENGTH = 2;

interface CommonFields {
  readonly version: 1;
  readonly crc: number;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

export type SampleFrame = CommonFields & { readonly type: "SAMPLE" } & SampleBody;

export type DiagFrame = CommonFields & { readonly type: "DIAG" } & DiagBody;

export type CalibFrame = CommonFields & { readonly type: "CALIB" } & CalibBody;

export type Frame = SampleFrame | DiagFrame | CalibFrame;

export type FrameVerdict =
  | { readonly outcome: "accepted"; readonly frame: Frame }
  | { readonly outcome: "skipped"; readonly reason: "unsupported-version" | "unknown-type" }
  | {
      readonly outcome: "rejected";
      readonly reason:
        "oversized" | "too-short" | "crc-mismatch" | "wrong-length" | "field-constraint";
    };

type TypedBody =
  | ({ readonly type: "SAMPLE" } & SampleBody)
  | ({ readonly type: "DIAG" } & DiagBody)
  | ({ readonly type: "CALIB" } & CalibBody);

interface KnownType {
  readonly length: number;
  readonly read: (view: DataView) => TypedBody | undefined;
}

const THE_KNOWN_TYPES: ReadonlyMap<number, KnownType> = new Map<number, KnownType>([
  [
    0x01,
    {
      length: THE_SAMPLE_LENGTH,
      read: (view) => {
        const body = readSampleBody(view);

        return body && { type: "SAMPLE", ...body };
      },
    },
  ],
  [
    0x02,
    {
      length: THE_DIAG_LENGTH,
      read: (view) => {
        const body = readDiagBody(view);

        return body && { type: "DIAG", ...body };
      },
    },
  ],
  [0x03, { length: THE_CALIB_LENGTH, read: (view) => ({ type: "CALIB", ...readCalibBody(view) }) }],
]);

export function readFrame(bytes: Uint8Array): FrameVerdict {
  if (bytes.length > THE_LONGEST_FRAME) {
    return { outcome: "rejected", reason: "oversized" };
  }

  if (bytes.length < THE_SHORTEST_FRAME) {
    return { outcome: "rejected", reason: "too-short" };
  }

  const copy = new Uint8Array(bytes);
  const view = new DataView(copy.buffer);

  if (view.getUint8(1) !== THE_SUPPORTED_VERSION) {
    return { outcome: "skipped", reason: "unsupported-version" };
  }

  const crc = view.getUint16(copy.length - THE_CRC_LENGTH, true);

  if (crc !== crcOf(copy.subarray(0, -THE_CRC_LENGTH))) {
    return { outcome: "rejected", reason: "crc-mismatch" };
  }

  const known = THE_KNOWN_TYPES.get(view.getUint8(0));

  if (!known) {
    return { outcome: "skipped", reason: "unknown-type" };
  }

  if (copy.length !== known.length) {
    return { outcome: "rejected", reason: "wrong-length" };
  }

  const body = known.read(view);

  if (!body) {
    return { outcome: "rejected", reason: "field-constraint" };
  }

  return {
    outcome: "accepted",
    frame: { version: THE_SUPPORTED_VERSION, crc, bytes: copy, ...body },
  };
}
