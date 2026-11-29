// The pair IDs come from the division engine's three-digit by one-digit catalogue.
function pairIndex(id: string) {
  const [dividend, divisor] = id.split("/");
  return (Number(dividend) - 100) * 9 + Number(divisor) - 1;
}

/** One bounded record supplies synchronous membership lookups for exercise selection. */
export class DivisionSeen {
  constructor(readonly bits: Uint8Array = new Uint8Array(Math.ceil(900 * 9 / 8))) {}

  has(id: string) {
    const index = pairIndex(id);
    return !!(this.bits[index >>> 3]! & (1 << (index & 7)));
  }

  add(id: string) {
    const index = pairIndex(id);
    const byte = index >>> 3;
    const before = this.bits[byte]!;
    this.bits[byte] = before | (1 << (index & 7));
    return this.bits[byte] !== before;
  }
}
