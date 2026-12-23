const THE_POLYNOMIAL = 0x1021;

const THE_INITIAL_VALUE = 0xffff;

const THE_TOP_BIT = 0x8000;

const SIXTEEN_BITS = 0xffff;

const theCrcAfter = (crc: number, byte: number): number => {
  let shifted = crc ^ (byte << 8);

  for (let bit = 0; bit < 8; bit += 1) {
    shifted = (shifted & THE_TOP_BIT) === 0 ? shifted << 1 : (shifted << 1) ^ THE_POLYNOMIAL;
  }

  return shifted & SIXTEEN_BITS;
};

export function crcOf(bytes: Uint8Array): number {
  return bytes.reduce(theCrcAfter, THE_INITIAL_VALUE);
}
