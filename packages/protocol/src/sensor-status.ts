export type SensorStatus =
  | "VALID"
  | "NOT_READY"
  | "INVALID_DATA"
  | "NACK_ADDR"
  | "NACK_DATA"
  | "TIMEOUT"
  | "BUS_ERROR"
  | "OTHER_ERROR";
