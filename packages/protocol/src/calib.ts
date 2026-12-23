export const THE_CALIB_LENGTH = 28;

export interface CalibBody {
  readonly digT1: number;
  readonly digT2: number;
  readonly digT3: number;
  readonly digP1: number;
  readonly digP2: number;
  readonly digP3: number;
  readonly digP4: number;
  readonly digP5: number;
  readonly digP6: number;
  readonly digP7: number;
  readonly digP8: number;
  readonly digP9: number;
}

export function readCalibBody(view: DataView): CalibBody {
  return {
    digT1: view.getUint16(2, true),
    digT2: view.getInt16(4, true),
    digT3: view.getInt16(6, true),
    digP1: view.getUint16(8, true),
    digP2: view.getInt16(10, true),
    digP3: view.getInt16(12, true),
    digP4: view.getInt16(14, true),
    digP5: view.getInt16(16, true),
    digP6: view.getInt16(18, true),
    digP7: view.getInt16(20, true),
    digP8: view.getInt16(22, true),
    digP9: view.getInt16(24, true),
  };
}
