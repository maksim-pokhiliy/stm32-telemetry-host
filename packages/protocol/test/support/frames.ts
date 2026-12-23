import { bytesOf } from "./bytes.ts";
import { THE_CALIB_LAYOUT, THE_DIAG_LAYOUT, THE_SAMPLE_LAYOUT, written } from "./layouts.ts";
import { sealed } from "./wire.ts";

export const THE_REFERENCE_SAMPLE = {
  decoded: bytesOf(`
    01 01 04 03 02 01 20 00 10 00 25 00 10 00 00 C0
    F1 00 00 00 40 A7 09 7D FF 00 00 83 00 00 21 43
    05 DE BC 0A 2E 09 80 A0 86 01 3E 19
  `),
  wire: bytesOf(`
    08 01 01 04 03 02 01 20 02 10 02 25 02 10 01 03
    C0 F1 01 01 06 40 A7 09 7D FF 01 02 83 01 0F 21
    43 05 DE BC 0A 2E 09 80 A0 86 01 3E 19 00
  `),
  fields: {
    type: "SAMPLE",
    version: 1,
    seq: 0x01020304,
    mpuTimeMs: 0x00100020,
    bmpTimeMs: 0x00100025,
    mpuStatus: "VALID",
    accelX: -3648,
    accelY: 0,
    accelZ: 16384,
    mpuTempCenti: 2471,
    gyroX: -131,
    gyroY: 0,
    gyroZ: 131,
    bmpStatus: "VALID",
    rawPress: 0x54321,
    rawTemp: 0xabcde,
    tempCenti: 2350,
    pressQ24_8: 25600128,
    crc: 0x193e,
  },
} as const;

export const THE_REFERENCE_DIAG = {
  decoded: bytesOf(`
    02 01 0C 00 00 00 03 00 00 00 01 00 00 00 01 0A
    00 00 00 01 00 00 00 00 00 00 00 01 09 00 00 00
    00 00 01 00 00 00 02 00 2A 00 00 00 C0 FB
  `),
  wire: bytesOf(`
    04 02 01 0C 01 01 02 03 01 01 02 01 01 01 03 01
    0A 01 01 02 01 01 01 01 01 01 01 03 01 09 01 01
    01 01 02 01 01 01 02 02 02 2A 01 01 03 C0 FB 00
  `),
  fields: {
    type: "DIAG",
    version: 1,
    uptimeS: 12,
    recover: 3,
    busClear: 1,
    mpuReady: 1,
    mpuOk: 10,
    mpuNack: 0,
    mpuTimeout: 1,
    mpuBus: 0,
    mpuOther: 0,
    mpuCompError: 0,
    bmpReady: 1,
    bmpOk: 9,
    bmpNack: 0,
    bmpTimeout: 0,
    bmpBus: 1,
    bmpOther: 0,
    bmpCompError: 2,
    lastSampleSeq: 42,
    crc: 0xfbc0,
  },
} as const;

export const THE_REFERENCE_CALIB = {
  decoded: bytesOf(`
    03 01 4C 6F 99 67 32 00 FE 8E 72 D6 D0 0B 5F 1B
    8E FF F9 FF 8C 3C F8 C6 70 17 B8 7F
  `),
  wire: bytesOf(`
    08 03 01 4C 6F 99 67 32 15 FE 8E 72 D6 D0 0B 5F
    1B 8E FF F9 FF 8C 3C F8 C6 70 17 B8 7F 00
  `),
  fields: {
    type: "CALIB",
    version: 1,
    digT1: 28492,
    digT2: 26521,
    digT3: 50,
    digP1: 36606,
    digP2: -10638,
    digP3: 3024,
    digP4: 7007,
    digP5: -114,
    digP6: -7,
    digP7: 15500,
    digP8: -14600,
    digP9: 6000,
    crc: 0x7fb8,
  },
} as const;

const THE_CRC_LENGTH = 2;

const protectedBytesOf = ({ decoded }: { readonly decoded: Uint8Array }): Uint8Array =>
  decoded.slice(0, -THE_CRC_LENGTH);

type Values<Layout> = Readonly<Partial<Record<keyof Layout, number>>>;

export const aSample = (values: Values<typeof THE_SAMPLE_LAYOUT> = {}): Uint8Array<ArrayBuffer> =>
  sealed(written(protectedBytesOf(THE_REFERENCE_SAMPLE), THE_SAMPLE_LAYOUT, values));

export const aDiag = (values: Values<typeof THE_DIAG_LAYOUT> = {}): Uint8Array<ArrayBuffer> =>
  sealed(written(protectedBytesOf(THE_REFERENCE_DIAG), THE_DIAG_LAYOUT, values));

export const aCalib = (values: Values<typeof THE_CALIB_LAYOUT> = {}): Uint8Array<ArrayBuffer> =>
  sealed(written(protectedBytesOf(THE_REFERENCE_CALIB), THE_CALIB_LAYOUT, values));

export const aFrameOf = ({
  type,
  version = 1,
  length,
  filler = 0xff,
}: {
  readonly type: number;
  readonly version?: number;
  readonly length: number;
  readonly filler?: number;
}): Uint8Array<ArrayBuffer> =>
  sealed(
    Uint8Array.from({ length: length - THE_CRC_LENGTH }, (_, index) =>
      index === 0 ? type : index === 1 ? version : filler,
    ),
  );

export const withByte = (
  decoded: Uint8Array,
  at: number,
  byte: number,
): Uint8Array<ArrayBuffer> => {
  const protectedBytes = protectedBytesOf({ decoded });

  protectedBytes[at] = byte;

  return sealed(protectedBytes);
};

export const withAWrongCrc = (
  decoded: Uint8Array,
  wrongIn: "low" | "high" = "low",
): Uint8Array<ArrayBuffer> => {
  const wrong = Uint8Array.from(decoded);
  const at = wrong.length - (wrongIn === "low" ? 2 : 1);

  wrong[at] = (wrong[at] ?? 0) ^ 0xff;

  return wrong;
};
