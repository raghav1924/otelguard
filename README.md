# OTelGuard

> **Developer-First OpenTelemetry Cardinality Explosion Linter, Tail-Sampling & Bill-Shock Simulator with Embedded Bento Grid Studio**  
> Built with **zero external runtime dependencies** in TypeScript & Node.js.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript: 5.7](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)](https://www.typescriptlang.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-10b981.svg)](package.json)
[![Author](https://img.shields.io/badge/Architect-Jatin%20Sharma-38bdf8.svg)](https://jatinsh.netlify.app/)

---

## Why OTelGuard?

Accidental high-cardinality metric labels (`user_id`, `request_id`, `http.url`) and 100% head-sampling configurations trigger **Prometheus OOM crashes** and massive **observability bill shock**. **OTelGuard** audits OpenTelemetry profiles, estimates monthly ingest savings, simulates head vs tail sampling, and generates hardened `otel-collector-config.yaml` pipelines.

- **Cardinality & Collector Linter (`OG-001`–`OG-008`):** Detects high-cardinality metric labels, missing `memory_limiter`, unredacted PII, dropped error traces, and missing `batch` processors.
- **Head vs Tail Sampling Simulator:** Compares `100-pct-head`, `naive-10-pct-head` (drops 90% of errors), and `intelligent-tail-sampling` (100% error capture at ~5–8% cost).
- **Hardened `otel-collector-config.yaml` Generator:** Outputs ready-to-deploy `memory_limiter`, `transform/strip_high_cardinality`, `tail_sampling`, and `batch` processors.
- **Embedded Bento Grid Studio (`Port 7777`):** Dark-mode glassmorphic UI with Circular SVG Health Gauge, Monthly Savings telemetry, and JSON export.

---

## Installation & Quickstart

```bash
git clone https://github.com/raghav1924/otelguard.git
cd otelguard
npm install
npm test
```

### Launch the Bento Grid Studio

```bash
npm run studio
# Live at http://localhost:7777
```

### CLI Usage

```bash
node dist/cli.js presets
node dist/cli.js audit bill-shock-monolith --fail-under 80
node dist/cli.js simulate intelligent-tail-sampling
```

---

## License

MIT License. Crafted by **[Jatin Sharma](https://jatinsh.netlify.app/)**.
