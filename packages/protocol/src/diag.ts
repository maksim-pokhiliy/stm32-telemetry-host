export const THE_DIAG_LENGTH = 46;

const THE_HIGHEST_UPTIME_S = 4_294_967;

export interface DiagBody {
  readonly uptimeS: number;
  readonly recover: number;
  readonly busClear: number;
  readonly mpuReady: 0 | 1;
  readonly mpuOk: number;
  readonly mpuNack: number;
  readonly mpuTimeout: number;
  readonly mpuBus: number;
  readonly mpuOther: number;
  readonly mpuCompError: number;
  readonly bmpReady: 0 | 1;
  readonly bmpOk: number;
  readonly bmpNack: number;
  readonly bmpTimeout: number;
  readonly bmpBus: number;
  readonly bmpOther: number;
  readonly bmpCompError: number;
  readonly lastSampleSeq: number;
}

const isAFlag = (value: number): value is 0 | 1 => value === 0 || value === 1;

export function readDiagBody(view: DataView): DiagBody | undefined {
  const uptimeS = view.getUint32(2, true);
  const mpuReady = view.getUint8(14);
  const bmpReady = view.getUint8(27);

  if (uptimeS > THE_HIGHEST_UPTIME_S || !isAFlag(mpuReady) || !isAFlag(bmpReady)) {
    return undefined;
  }

  return {
    uptimeS,
    recover: view.getUint32(6, true),
    busClear: view.getUint32(10, true),
    mpuReady,
    mpuOk: view.getUint16(15, true),
    mpuNack: view.getUint16(17, true),
    mpuTimeout: view.getUint16(19, true),
    mpuBus: view.getUint16(21, true),
    mpuOther: view.getUint16(23, true),
    mpuCompError: view.getUint16(25, true),
    bmpReady,
    bmpOk: view.getUint16(28, true),
    bmpNack: view.getUint16(30, true),
    bmpTimeout: view.getUint16(32, true),
    bmpBus: view.getUint16(34, true),
    bmpOther: view.getUint16(36, true),
    bmpCompError: view.getUint16(38, true),
    lastSampleSeq: view.getUint32(40, true),
  };
}
