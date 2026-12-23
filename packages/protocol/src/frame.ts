import { type CalibBody } from "./calib.ts";
import { type DiagBody } from "./diag.ts";
import { type SampleBody } from "./sample.ts";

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

export function readFrame(_bytes: Uint8Array): FrameVerdict {
  throw new Error("readFrame is not implemented");
}
