import { type SensorStatus, sensorStatusOf } from "./sensor-status.ts";

export const THE_SAMPLE_LENGTH = 44;

const THE_HIGHEST_RAW_VALUE = 0xfffff;

const THE_MPU_MEASUREMENT = { offset: 15, length: 14 } as const;

const THE_BMP_MEASUREMENT = { offset: 30, length: 12 } as const;

type StatusWithoutMeasurement = Exclude<SensorStatus, "VALID">;

interface ValidMpu {
  readonly mpuStatus: "VALID";
  readonly mpuTimeMs: number;
  readonly accelX: number;
  readonly accelY: number;
  readonly accelZ: number;
  readonly mpuTempCenti: number;
  readonly gyroX: number;
  readonly gyroY: number;
  readonly gyroZ: number;
}

interface MpuWithoutMeasurement {
  readonly mpuStatus: StatusWithoutMeasurement;
  readonly mpuTimeMs: number;
}

interface ValidBmp {
  readonly bmpStatus: "VALID";
  readonly bmpTimeMs: number;
  readonly rawPress: number;
  readonly rawTemp: number;
  readonly tempCenti: number;
  readonly pressQ24_8: number;
}

interface BmpWithoutMeasurement {
  readonly bmpStatus: StatusWithoutMeasurement;
  readonly bmpTimeMs: number;
}

export type SampleBody = { readonly seq: number } & (ValidMpu | MpuWithoutMeasurement) &
  (ValidBmp | BmpWithoutMeasurement);

interface Place {
  readonly offset: number;
  readonly length: number;
}

const isZeroed = (view: DataView, { offset, length }: Place): boolean =>
  new Uint8Array(view.buffer, view.byteOffset + offset, length).every((byte) => byte === 0);

const uint24At = (view: DataView, offset: number): number =>
  view.getUint16(offset, true) | (view.getUint8(offset + 2) << 16);

function readMpu(view: DataView): ValidMpu | MpuWithoutMeasurement | undefined {
  const mpuStatus = sensorStatusOf(view.getUint8(14));
  const mpuTimeMs = view.getUint32(6, true);

  if (mpuStatus === "VALID") {
    return {
      mpuStatus,
      mpuTimeMs,
      accelX: view.getInt16(15, true),
      accelY: view.getInt16(17, true),
      accelZ: view.getInt16(19, true),
      mpuTempCenti: view.getInt16(21, true),
      gyroX: view.getInt16(23, true),
      gyroY: view.getInt16(25, true),
      gyroZ: view.getInt16(27, true),
    };
  }

  return mpuStatus && isZeroed(view, THE_MPU_MEASUREMENT) ? { mpuStatus, mpuTimeMs } : undefined;
}

function readBmp(view: DataView): ValidBmp | BmpWithoutMeasurement | undefined {
  const bmpStatus = sensorStatusOf(view.getUint8(29));
  const bmpTimeMs = view.getUint32(10, true);

  if (bmpStatus !== "VALID") {
    return bmpStatus && isZeroed(view, THE_BMP_MEASUREMENT) ? { bmpStatus, bmpTimeMs } : undefined;
  }

  const rawPress = uint24At(view, 30);
  const rawTemp = uint24At(view, 33);

  if (rawPress > THE_HIGHEST_RAW_VALUE || rawTemp > THE_HIGHEST_RAW_VALUE) {
    return undefined;
  }

  return {
    bmpStatus,
    bmpTimeMs,
    rawPress,
    rawTemp,
    tempCenti: view.getInt16(36, true),
    pressQ24_8: view.getUint32(38, true),
  };
}

export function readSampleBody(view: DataView): SampleBody | undefined {
  const mpu = readMpu(view);
  const bmp = readBmp(view);

  return mpu && bmp && { seq: view.getUint32(2, true), ...mpu, ...bmp };
}
