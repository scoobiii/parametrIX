#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const contract = JSON.parse(readFileSync('architecture/contracts/ecosystem.json', 'utf8'));
const checks = [
  ['contract identity', contract.contract === 'parametrix-ecosystem-architecture'],
  ['semantic contract version', /^\d+\.\d+\.\d+$/.test(contract.version)],
  ['agent operates LLM', contract.invariants.agent_operates_llm === true],
  ['HIX is ParametrIX Harness', contract.products.hix.role === 'parametrix-integrated-harness-runtime' && contract.invariants.hix_is_parametrix_harness === true],
  ['ParametrIX integrates HIX', contract.products.parametrix.integrates.includes('hix') && contract.invariants.parametrix_integrates_hix === true],
  ['HIX is not a separate product', contract.products.hix.is_standalone_product === false && contract.invariants.hix_is_standalone_product === false],
  ['HIX is MCP client', contract.products.hix.mcp === 'client' && contract.invariants.harness_is_mcp_client === true],
  ['domain products own MCP servers', ['parametrix','vuc','oix'].every((id) => contract.products[id].mcp === 'domain-server')],
  ['VUC independent CI', contract.products.vuc.ci_independent === true && contract.invariants.vuc_verification_independent_of_harness === true],
  ['API and CI share validation engine', contract.invariants.api_and_ci_share_validation_engine === true],
  ['CI mandatory', contract.invariants.ci_is_mandatory_release_gate === true],
  ['no private cross-repository imports', contract.invariants.cross_repository_private_imports_allowed === false],
  ['missing evidence never passes', contract.invariants.missing_evidence_is_pass === false],
  ['standards alignment is not certification', contract.invariants.standards_alignment_is_certification === false],
  ['status vocabulary complete', ['PASS','FAIL','UNVERIFIED'].every((s) => contract.status_vocabulary.includes(s))]
];
for (const [name, ok] of checks) process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${name}\n`);
const failed = checks.filter(([, ok]) => !ok);
process.stdout.write(`\nArchitecture contract: ${checks.length - failed.length}/${checks.length} checks passed\n`);
if (failed.length) process.exit(1);
