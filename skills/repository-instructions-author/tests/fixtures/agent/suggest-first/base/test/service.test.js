import assert from 'node:assert/strict';
import test from 'node:test';
import { total } from '../src/orders/service.js';

test('totals the amounts', () => {
  assert.equal(total([{ amount: 4 }, { amount: 6 }]), 10);
});
