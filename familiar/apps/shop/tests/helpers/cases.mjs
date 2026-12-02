import fc from 'fast-check';
export const ids = ['fig-cedar', 'pepper-amber', 'winter-pear'];
export const stateArb = fc.record({
  items: fc.subarray(ids).chain((sub) => fc.tuple(...sub.map((id) => fc.record({ id: fc.constant(id), quantity: fc.integer({ min: 1, max: id === 'winter-pear' ? 4 : 6 }) }, { noNullPrototype: true }))).map((a) => a)),
  giftNote: fc.string({ maxLength: 150 }),
  discountCode: fc.constantFrom(null, 'HAUNT10')
}, { noNullPrototype: true });
