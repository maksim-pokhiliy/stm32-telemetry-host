const THE_STATUSES_BY_CODE = [
  "VALID",
  "NOT_READY",
  "INVALID_DATA",
  "NACK_ADDR",
  "NACK_DATA",
  "TIMEOUT",
  "BUS_ERROR",
  "OTHER_ERROR",
] as const;

export type SensorStatus = (typeof THE_STATUSES_BY_CODE)[number];

export function sensorStatusOf(code: number): SensorStatus | undefined {
  return THE_STATUSES_BY_CODE[code];
}
