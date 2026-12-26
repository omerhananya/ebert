import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serious } from '../scripts/check-code.ts';

test('security: only what is high or critical stops a merge, wherever the report keeps its rules', () => {
  const rule = (id: string, grade?: string) => ({ id, properties: grade ? { 'security-severity': grade } : {} });
  const run = { tool: { driver: { rules: [rule('high', '7.0')] }, extensions: [{ rules: [rule('critical', '9.8'), rule('medium', '6.9'), rule('style')] }] } };
  const found = (...ids: string[]) => serious({ runs: [{ ...run, results: ids.map((ruleId) => ({ ruleId })) }] });
  assert.equal(found('medium', 'style'), 0);
  assert.equal(found('high', 'critical', 'medium', 'critical'), 3);
  assert.equal(serious({ runs: [{ ...run, results: [{ rule: { id: 'high' } }] }, run] }), 1);
});
