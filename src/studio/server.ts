/**
 * OTelGuard Embedded Bento Grid Studio Server (Port 7777)
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

import http from 'http';
import { OtelAuditor } from '../core/otelAuditor.js';
import { SamplingSimulator } from '../core/samplingSimulator.js';
import { SamplingStrategy, TelemetryProfile } from '../types.js';

export class StudioServer {
  private server?: http.Server;

  constructor(private readonly port = 7777) {}

  async start(): Promise<void> {
    return new Promise((resolve) => {
      this.server = http.createServer((req, res) => {
        const url = new URL(req.url || '/', `http://localhost:${this.port}`);

        if (req.method === 'GET' && url.pathname === '/api/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, service: 'otelguard', port: this.port }));
          return;
        }

        if (req.method === 'POST' && url.pathname === '/api/audit') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            try {
              const profile = JSON.parse(body || '{}') as TelemetryProfile;
              const report = OtelAuditor.audit(profile);
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ profile, report }));
            } catch (err) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Invalid payload' }));
            }
          });
          return;
        }

        if (req.method === 'POST' && url.pathname === '/api/simulate') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}') as { strategy?: SamplingStrategy };
              const sim = SamplingSimulator.simulate(payload.strategy || 'intelligent-tail-sampling');
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify(sim));
            } catch (err) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Simulation failed' }));
            }
          });
          return;
        }

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(this.renderHtml());
      });

      this.server.listen(this.port, () => resolve());
    });
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => this.server!.close(() => resolve()));
  }

  private renderHtml(): string {
    const initial = OtelAuditor.getBuiltInProfiles().map((profile) => ({
      profile,
      report: OtelAuditor.audit(profile)
    }));
    const sims = {
      head100: SamplingSimulator.simulate('100-pct-head'),
      head10: SamplingSimulator.simulate('naive-10-pct-head'),
      tail: SamplingSimulator.simulate('intelligent-tail-sampling')
    };

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>OTelGuard — OpenTelemetry Cardinality &amp; FinOps Studio</title>
  <style>
    :root {
      --bg: #070a12; --surface: rgba(15, 23, 42, 0.72); --border: rgba(148,163,184,0.16);
      --text: #f8fafc; --muted: #94a3b8; --emerald: #10b981; --cyan: #38bdf8; --amber: #f59e0b; --rose: #f43f5e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: Inter, -apple-system, sans-serif; color: var(--text); min-height: 100vh;
      background: radial-gradient(circle at 15% 10%, rgba(56,189,248,0.09), transparent 36%),
                  radial-gradient(circle at 85% 0%, rgba(16,185,129,0.08), transparent 32%), var(--bg);
    }
    .shell { max-width: 1320px; margin: 0 auto; padding: 20px; }
    .topbar {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
      padding: 14px 20px; border-radius: 16px; background: var(--surface); backdrop-filter: blur(16px);
      border: 1px solid var(--border); box-shadow: 6px 6px 18px rgba(0,0,0,0.45);
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .logo {
      width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center;
      background: linear-gradient(135deg, #38bdf8, #818cf8); color: #041016; font-weight: 800; font-family: monospace;
    }
    .pills { display: flex; flex-wrap: wrap; gap: 8px; }
    .btn {
      border: 1px solid var(--border); background: #0b1220; color: var(--text);
      padding: 7px 13px; border-radius: 999px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .btn.active { background: #f8fafc; color: #070a12; border-color: #f8fafc; }
    .bento { display: grid; grid-template-columns: repeat(12, 1fr); gap: 16px; margin-top: 16px; }
    .card {
      background: var(--surface); backdrop-filter: blur(16px); border: 1px solid var(--border);
      border-radius: 16px; padding: 18px; box-shadow: 6px 6px 16px rgba(0,0,0,0.38);
    }
    .span-3 { grid-column: span 3; } .span-4 { grid-column: span 4; }
    .span-6 { grid-column: span 6; } .span-12 { grid-column: span 12; }
    @media (max-width: 960px) { .span-3, .span-4, .span-6 { grid-column: span 12; } }
    .eyebrow { font-family: monospace; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
    .metric { font-size: 28px; font-weight: 700; margin-top: 8px; }
    .sub { font-size: 12px; color: var(--muted); margin-top: 4px; }
    .finding { border: 1px solid var(--border); border-radius: 12px; padding: 12px; margin-top: 10px; background: rgba(7,10,18,0.6); }
    .sev { font-family: monospace; font-size: 10px; padding: 2px 7px; border-radius: 999px; font-weight: 700; text-transform: uppercase; margin-right: 6px; }
    .sev-critical { background: rgba(244,63,94,.18); color: var(--rose); }
    .sev-high { background: rgba(245,158,11,.18); color: var(--amber); }
    .sev-medium { background: rgba(56,189,248,.18); color: var(--cyan); }
    .sev-low { background: rgba(16,185,129,.18); color: var(--emerald); }
    .row { display: flex; justify-content: space-between; padding: 9px 11px; border: 1px solid var(--border); border-radius: 10px; margin-top: 8px; font-size: 12px; background: rgba(7,10,18,0.55); }
    pre { margin: 10px 0 0; padding: 12px; border-radius: 12px; background: #05070d; border: 1px solid var(--border); overflow-x: auto; font-size: 11px; color: #e2e8f0; }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="logo">OG</div>
        <div>
          <div style="font-weight:700;font-size:15px;">OTelGuard <span style="color:var(--cyan);font-family:monospace;font-size:12px;">v1.0</span></div>
          <div style="font-size:11px;color:var(--muted);">OpenTelemetry Cardinality Linter · Tail-Sampling &amp; FinOps Studio</div>
        </div>
      </div>
      <div class="pills" id="tabs"></div>
      <div class="pills"><button class="btn" onclick="exportJson()">Export JSON</button></div>
    </header>

    <section class="bento">
      <div class="card span-3">
        <div class="eyebrow">01 // Health Score</div>
        <div style="display:flex;align-items:center;gap:14px;margin-top:10px;">
          <svg width="84" height="84" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" stroke="rgba(148,163,184,0.16)" stroke-width="10" fill="none"></circle>
            <circle id="gaugeRing" cx="50" cy="50" r="42" stroke="#10b981" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="263.89" stroke-dashoffset="263.89" transform="rotate(-90 50 50)"></circle>
            <text id="gaugeScore" x="50" y="55" text-anchor="middle" fill="#f8fafc" font-size="20" font-weight="700">--</text>
          </svg>
          <div><div class="metric" id="gradeText">--</div><div class="sub" id="nameMeta">--</div></div>
        </div>
      </div>
      <div class="card span-3"><div class="eyebrow">02 // Est. Monthly Bill</div><div class="metric" id="billMetric">$0</div><div class="sub" id="hardenedSub">Hardened: $0/mo</div></div>
      <div class="card span-3"><div class="eyebrow">03 // Monthly Savings</div><div class="metric" style="color:var(--emerald);" id="saveMetric">$0</div><div class="sub">Via tail sampling &amp; label stripping</div></div>
      <div class="card span-3"><div class="eyebrow">04 // Daily Time Series</div><div class="metric" id="seriesMetric">0</div><div class="sub">Metric cardinality footprint</div></div>

      <div class="card span-6">
        <div class="eyebrow">05 // Cardinality &amp; Collector Diagnostics</div>
        <div id="findingsList" style="max-height:320px;overflow-y:auto;"></div>
      </div>

      <div class="card span-6">
        <div class="eyebrow">06 // Head vs Intelligent Tail-Sampling Simulator (1M Traces)</div>
        <div id="simCards"></div>
      </div>

      <div class="card span-12">
        <div class="eyebrow">07 // Hardened otel-collector-config.yaml</div>
        <pre id="yamlOut"></pre>
      </div>
    </section>
  </div>

  <script>
    const DATA = ${JSON.stringify(initial)};
    const SIMS = ${JSON.stringify(sims)};
    let idx = 0;

    function renderTabs() {
      document.getElementById('tabs').innerHTML = DATA.map((d, i) =>
        '<button class="btn ' + (i === idx ? 'active' : '') + '" onclick="pick(' + i + ')">' + d.profile.name + '</button>'
      ).join('');
    }
    function pick(i) { idx = i; renderTabs(); render(); }
    function render() {
      const { report } = DATA[idx];
      const circ = 263.89;
      const ring = document.getElementById('gaugeRing');
      ring.style.strokeDashoffset = String(circ - (circ * report.healthScore) / 100);
      ring.style.stroke = report.healthScore >= 82 ? '#10b981' : report.healthScore >= 60 ? '#f59e0b' : '#f43f5e';
      document.getElementById('gaugeScore').textContent = report.healthScore + '%';
      document.getElementById('gradeText').textContent = 'Grade ' + report.grade;
      document.getElementById('nameMeta').textContent = report.name;
      document.getElementById('billMetric').textContent = '$' + report.estimatedMonthlyBillUsd.toLocaleString() + '/mo';
      document.getElementById('hardenedSub').textContent = 'Hardened: $' + report.hardenedMonthlyBillUsd.toLocaleString() + '/mo';
      document.getElementById('saveMetric').textContent = '$' + report.monthlySavingsUsd.toLocaleString() + '/mo';
      document.getElementById('seriesMetric').textContent = report.estimatedDailySeries.toLocaleString();
      document.getElementById('yamlOut').textContent = report.hardenedCollectorYaml;
      document.getElementById('findingsList').innerHTML = report.findings.length === 0
        ? '<div class="sub" style="margin-top:12px;color:var(--emerald);">✔ Zero cardinality or collector hazards.</div>'
        : report.findings.map(f => '<div class="finding"><div><span class="sev sev-' + f.severity + '">' + f.severity + '</span><strong>' + f.ruleId + ': ' + f.title + '</strong></div><div class="sub">' + f.description + '</div><div class="sub" style="color:var(--cyan);">Fix: ' + f.remediation + '</div></div>').join('');

      document.getElementById('simCards').innerHTML = [SIMS.head100, SIMS.head10, SIMS.tail].map(s =>
        '<div class="row"><div><strong>' + s.strategy + '</strong><div class="sub">Errors Captured: ' + s.errorCapturePct + '% (' + s.errorTracesCaptured + '/' + s.errorTracesTotal + ')</div></div>' +
        '<div style="text-align:right;"><strong>$' + s.estimatedMonthlyUsd.toLocaleString() + '/mo</strong><div class="sub">' + s.tracesStored.toLocaleString() + ' stored</div></div></div>'
      ).join('');
    }
    function exportJson() {
      const blob = new Blob([JSON.stringify(DATA[idx], null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = DATA[idx].profile.name + '-otelguard.json'; a.click();
    }
    renderTabs(); render();
  </script>
</body>
</html>`;
  }
}
