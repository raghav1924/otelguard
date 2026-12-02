#!/usr/bin/env node
/**
 * OTelGuard CLI
 * Author: Jatin Sharma (https://jatinsh.netlify.app/)
 */

import fs from 'fs';
import { OtelAuditor } from './core/otelAuditor.js';
import { SamplingSimulator } from './core/samplingSimulator.js';
import { StudioServer } from './studio/server.js';
import { SamplingStrategy, TelemetryProfile } from './types.js';

const VERSION = '1.0.0';

function printHelp() {
  console.log(`
OTelGuard v${VERSION} — OpenTelemetry Cardinality Linter & Tail-Sampling FinOps Studio

USAGE:
  otelguard <command> [options]

COMMANDS:
  studio [--port 7777]                 Launch Embedded Bento Grid Studio
  audit <profile.json|preset-name>     Audit telemetry profile (--json, --md, --fail-under N)
  simulate <strategy>                  Simulate 100-pct-head | naive-10-pct-head | intelligent-tail-sampling
  presets                              List built-in telemetry profiles
  version                              Print version
  help                                 Show help
`);
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'help';

  switch (cmd) {
    case 'presets': {
      console.log('\nBuilt-in OTelGuard Profiles:');
      for (const p of OtelAuditor.getBuiltInProfiles()) {
        console.log(`  - ${p.name}`);
      }
      console.log('');
      break;
    }
    case 'audit': {
      const target = args[1] || 'bill-shock-monolith';
      const preset = OtelAuditor.getBuiltInProfiles().find((p) => p.name === target);
      const profile = preset
        ? preset
        : (JSON.parse(fs.readFileSync(target, 'utf8')) as TelemetryProfile);
      const report = OtelAuditor.audit(profile);

      if (args.includes('--json')) {
        console.log(JSON.stringify(report, null, 2));
      } else if (args.includes('--md')) {
        console.log(OtelAuditor.toMarkdown(report));
      } else {
        console.log(
          `\nOTelGuard Audit: ${report.name} -> ${report.healthScore}/100 [Grade ${report.grade}]`
        );
        console.log(
          `Est. Monthly Bill: $${report.estimatedMonthlyBillUsd}/mo -> Hardened: $${report.hardenedMonthlyBillUsd}/mo (Save $${report.monthlySavingsUsd}/mo)\n`
        );
        for (const f of report.findings) {
          console.log(`  [${f.severity.toUpperCase()}] ${f.ruleId}: ${f.title}`);
        }
        console.log('');
      }

      const failIdx = args.indexOf('--fail-under');
      if (failIdx !== -1 && args[failIdx + 1] && report.healthScore < Number(args[failIdx + 1])) {
        process.exit(1);
      }
      break;
    }
    case 'simulate': {
      const strategy = (args[1] as SamplingStrategy) || 'intelligent-tail-sampling';
      console.log(JSON.stringify(SamplingSimulator.simulate(strategy), null, 2));
      break;
    }
    case 'studio': {
      const pIdx = args.indexOf('--port');
      const port = pIdx !== -1 && args[pIdx + 1] ? parseInt(args[pIdx + 1], 10) : 7777;
      const studio = new StudioServer(port);
      await studio.start();
      console.log(`OTelGuard Bento Grid Studio live at http://localhost:${port}`);
      break;
    }
    case 'version':
    case '-v':
    case '--version':
      console.log(`v${VERSION}`);
      break;
    default:
      printHelp();
      break;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
