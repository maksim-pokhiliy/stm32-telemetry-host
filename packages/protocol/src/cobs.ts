export function decodeCobs(segment: Uint8Array): Uint8Array | undefined {
  const decoded = new Uint8Array(segment);
  let theNextCode = 0;

  for (const [at, byte] of segment.entries()) {
    if (at === theNextCode) {
      decoded[at] = 0;
      theNextCode += byte;
    }
  }

  return theNextCode === segment.length ? decoded.subarray(1) : undefined;
}
