import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSecretSantaPairings, validatePairings } from './santaDraw';

test('rejects fewer than 3 participants', () => {
  assert.throws(() => generateSecretSantaPairings(['a', 'b']));
  assert.equal(validatePairings(['a', 'b'], { a: 'b', b: 'a' }).valid, false);
});

test('generates valid pairings without self-gifting or 2-cycles across sizes 3..20', () => {
  for (const size of [3, 4, 5, 6, 8, 12, 20]) {
    const ids = Array.from({ length: size }, (_, i) => `user-${i + 1}`);
    for (let trial = 0; trial < 40; trial++) {
      const pairings = generateSecretSantaPairings(ids);
      const check = validatePairings(ids, pairings);
      assert.equal(check.valid, true, check.reason);

      for (const giver of ids) {
        const receiver = pairings[giver];
        assert.notEqual(giver, receiver);
        assert.notEqual(pairings[receiver], giver, '2-cycle detected');
      }
    }
  }
});

test('validatePairings catches mutual 2-cycle even when no self-gift exists', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const invalid = {
    a: 'b',
    b: 'a',
    c: 'd',
    d: 'c',
  };
  const res = validatePairings(ids, invalid);
  assert.equal(res.valid, false);
});
