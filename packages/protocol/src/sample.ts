import { type SensorStatus } from "./sensor-status.ts";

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
