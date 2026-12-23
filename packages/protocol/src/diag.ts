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
