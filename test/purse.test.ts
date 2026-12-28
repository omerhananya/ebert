import assert from 'node:assert/strict';
import { test } from 'node:test';
import { limitFor, MOST, type Stage } from '../scripts/purse.ts';

test('purse: if every stage spends all it may, a pack still costs no more than its limit', () => {
  let spent = 0;
  for (const stage of ['gather', 'author', 'review', 'repair', 'again'] as Stage[]) { const limit = limitFor(stage, spent); assert.ok(limit > 0); spent += limit; }
  assert.ok(spent <= MOST);
  assert.ok(limitFor('gather', 0, 5) < 2, 'a lower limit makes every share smaller');
  assert.throws(() => limitFor('again', 9.7), /Only \$0\.30/);
});
