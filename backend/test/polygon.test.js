import assert from 'node:assert/strict';
import { it } from 'node:test';
import { polygonProblem } from '../src/utils/polygon.js';
it('geçerli dışbükey/içbükey alanları her iki köşe yönünde kabul eder', () => {
  for (const ring of [[[34, 40], [34.02, 40], [34.02, 40.02], [34, 40.02], [34, 40]], [[0, 0], [2, 0], [1, 1], [2, 2], [0, 2], [0, 0]]]) {
    assert.equal(polygonProblem(ring), null); assert.equal(polygonProblem([...ring].reverse()), null);
  }
});
it('kesişen, üst üste binen, değen, açık, tekrarlı ve sıfır alanlı çizimleri reddeder', () => {
  const invalid = [
    [[0, 0], [2, 2], [0, 2], [2, 0], [0, 0]],
    [[0, 0], [3, 0], [1, 0], [1, 1], [0, 0]],
    [[0, 0], [2, 0], [2, 2], [1, 0], [0, 2], [0, 0]],
    [[0, 0], [2, 0], [2, 2], [0, 2]],
    [[0, 0], [2, 0], [0, 0], [0, 2], [0, 0]],
    [[0, 0], [1, 1], [2, 2], [0, 0]],
    [[179, 0], [-179, 0], [-179, 1], [179, 0]],
    [[0, 0], [Infinity, 0], [0, 1], [0, 0]],
  ];
  for (const ring of invalid) assert.ok(polygonProblem(ring));
});
