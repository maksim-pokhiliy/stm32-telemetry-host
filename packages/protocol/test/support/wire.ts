import { joined } from "./bytes.ts";

const THE_POLYNOMIAL = 0x1021;

const THE_INITIAL_VALUE = 0xffff;

const THE_LONGEST_BLOCK = 254;

const shifted = (crc: number): number =>
  ((crc & 0x8000) === 0 ? crc << 1 : (crc << 1) ^ THE_POLYNOMIAL) & 0xffff;

const theCrcOf = (bytes: Uint8Array): number =>
  bytes.reduce(
    (crc, byte) =>
      Array.from({ length: 8 }).reduce<number>((held) => shifted(held), crc ^ (byte << 8)),
    THE_INITIAL_VALUE,
  );

export const sealed = (protectedBytes: Uint8Array): Uint8Array<ArrayBuffer> => {
  const crc = theCrcOf(protectedBytes);

  return joined(protectedBytes, Uint8Array.of(crc & 0xff, crc >> 8));
};

const theRunsBetweenZerosOf = (bytes: Uint8Array): readonly (readonly number[])[] => {
  const runs: number[][] = [[]];

  for (const byte of bytes) {
    if (byte === 0) {
      runs.push([]);
    } else {
      runs.at(-1)?.push(byte);
    }
  }

  return runs;
};

export const theSegmentOf = (decoded: Uint8Array): Uint8Array<ArrayBuffer> => {
  const runs = theRunsBetweenZerosOf(decoded);

  if (runs.some((run) => run.length >= THE_LONGEST_BLOCK)) {
    throw new Error("The helper encodes no run of 254 nonzero bytes: no frame here has one.");
  }

  return Uint8Array.from(runs.flatMap((run) => [run.length + 1, ...run]));
};

export const theWireOf = (decoded: Uint8Array): Uint8Array<ArrayBuffer> =>
  joined(theSegmentOf(decoded), Uint8Array.of(0));
