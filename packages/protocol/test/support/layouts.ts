type Place = readonly [offset: number, width: number];

export const THE_SAMPLE_LAYOUT = {
  seq: [2, 4],
  mpuTimeMs: [6, 4],
  bmpTimeMs: [10, 4],
  mpuStatus: [14, 1],
  accelX: [15, 2],
  accelY: [17, 2],
  accelZ: [19, 2],
  mpuTempCenti: [21, 2],
  gyroX: [23, 2],
  gyroY: [25, 2],
  gyroZ: [27, 2],
  bmpStatus: [29, 1],
  rawPress: [30, 3],
  rawTemp: [33, 3],
  tempCenti: [36, 2],
  pressQ24_8: [38, 4],
} as const satisfies Record<string, Place>;

export const THE_DIAG_LAYOUT = {
  uptimeS: [2, 4],
  recover: [6, 4],
  busClear: [10, 4],
  mpuReady: [14, 1],
  mpuOk: [15, 2],
  mpuNack: [17, 2],
  mpuTimeout: [19, 2],
  mpuBus: [21, 2],
  mpuOther: [23, 2],
  mpuCompError: [25, 2],
  bmpReady: [27, 1],
  bmpOk: [28, 2],
  bmpNack: [30, 2],
  bmpTimeout: [32, 2],
  bmpBus: [34, 2],
  bmpOther: [36, 2],
  bmpCompError: [38, 2],
  lastSampleSeq: [40, 4],
} as const satisfies Record<string, Place>;

export const THE_CALIB_LAYOUT = {
  digT1: [2, 2],
  digT2: [4, 2],
  digT3: [6, 2],
  digP1: [8, 2],
  digP2: [10, 2],
  digP3: [12, 2],
  digP4: [14, 2],
  digP5: [16, 2],
  digP6: [18, 2],
  digP7: [20, 2],
  digP8: [22, 2],
  digP9: [24, 2],
} as const satisfies Record<string, Place>;

export const written = <Field extends string>(
  protectedBytes: Uint8Array,
  layout: Readonly<Record<Field, Place>>,
  values: Readonly<Partial<Record<Field, number>>>,
): Uint8Array<ArrayBuffer> => {
  const bytes = Uint8Array.from(protectedBytes);

  for (const field of Object.keys(values) as Field[]) {
    const [offset, width] = layout[field];
    const value = values[field] ?? 0;

    bytes.set(
      Array.from({ length: width }, (_, index) => (value >>> (8 * index)) & 0xff),
      offset,
    );
  }

  return bytes;
};
