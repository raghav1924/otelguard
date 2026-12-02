import test from 'node:test';
import assert from 'node:assert';
import { OtelAuditor } from '../core/otelAuditor.js';
import { SamplingSimulator } from '../core/samplingSimulator.js';
import { StudioServer } from '../studio/server.js';

test('OtelAuditor: detects cardinality explosion, bill shock, and grades hardened A+', () => {
  const [billShock, headSampled, tailHardened] = OtelAuditor.getBuiltInProfiles();

  const r1 = OtelAuditor.audit(billShock);
  assert.ok(r1.findings.some((f) => f.ruleId === 'OG-001'));
  assert.ok(r1.findings.some((f) => f.ruleId === 'OG-002'));
  assert.ok(r1.monthlySavingsUsd > 0);
  assert.strictEqual(r1.grade, 'F');

  const r2 = OtelAuditor.audit(headSampled);
  assert.ok(r2.findings.some((f) => f.ruleId === 'OG-006'));

  const r3 = OtelAuditor.audit(tailHardened);
  assert.strictEqual(r3.grade, 'A+');
  assert.strictEqual(r3.findings.length, 0);

  const md = OtelAuditor.toMarkdown(r1);
  assert.ok(md.includes('OTelGuard Audit'));
});

test('SamplingSimulator: intelligent tail sampling keeps 100% errors at fraction of cost', () => {
  const full = SamplingSimulator.simulate('100-pct-head');
  const naive = SamplingSimulator.simulate('naive-10-pct-head');
  const tail = SamplingSimulator.simulate('intelligent-tail-sampling');

  assert.strictEqual(naive.errorCapturePct, 10);
  assert.strictEqual(tail.errorCapturePct, 100);
  assert.ok(tail.estimatedMonthlyUsd < full.estimatedMonthlyUsd * 0.15);
});

test('StudioServer: serves Bento Grid UI and /api/simulate endpoint', async () => {
  const studio = new StudioServer(7878);
  await studio.start();
  try {
    const health = await fetch('http://localhost:7878/api/health');
    assert.strictEqual(health.status, 200);

    const html = await fetch('http://localhost:7878/');
    const body = await html.text();
    assert.ok(body.includes('OTelGuard'));

    const simRes = await fetch('http://localhost:7878/api/simulate', {
      method: 'POST',
      body: JSON.stringify({ strategy: 'intelligent-tail-sampling' })
    });
    const sim = (await simRes.json()) as { errorCapturePct: number };
    assert.strictEqual(sim.errorCapturePct, 100);
  } finally {
    await studio.stop();
  }
});
