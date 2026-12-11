# Agent Runtime Comparison — BENCH-001

Isolated benchmark for comparing the current ParametrIX harness with alternative runtimes (including LobsterAI/DSH). This is measurement infrastructure only: it does not change production routing, providers, authentication, MCP permissions, CAD kernels, or VUC policy.

## Safety and validity

- Run only on a disposable workspace or dedicated benchmark host.
- Configure each adapter as an executable plus an argument array. No shell command is evaluated.
- Use the same model, model quantization, prompt, sampling parameters, tool server, and hardware for every candidate.
- Run candidates sequentially to avoid resource contention.
- The runner measures wall latency and samples the adapter process RSS/CPU. It does not claim to measure GPU/accelerator memory.
- A zero exit code or plausible text is **not** proof of correct CAD geometry.
- CAD acceptance must be performed separately by the declared CAD kernel and independent validation steps; VUC verifies integrity/authenticity of recorded evidence, not physical correctness by itself.
- Never put secrets in adapter configuration, command arguments, environment values, or result artifacts.

## Requirements

Node.js >= 20. The ParametrIX host currently uses Node 24, which is supported.

## Configure adapters

Set `BENCH_ADAPTERS_JSON` to a JSON array. Each adapter has:
- `name`: stable candidate identifier.
- `command`: executable path/name.
- `args`: argument array; the prompt is sent on stdin.
- `env` (optional): non-secret environment overrides.

Example (replace the executable and arguments with real, verified adapter entrypoints):

```bash
export BENCH_ADAPTERS_JSON='[
  {"name":"parametrix-current","command":"node","args":["./path/to/verified-parametrix-adapter.mjs"]},
  {"name":"lobster-dsh","command":"node","args":["./path/to/verified-dsh-adapter.mjs"]}
]'
```

Do not use placeholder adapter paths for a reported benchmark. The runner refuses an empty adapter list.

## Run

From repository root:

```bash
BENCH_ADAPTERS_JSON='[...]' node bench/agent-runtime-comparison/run.mjs
```

Optional environment variables:
- `BENCH_REPETITIONS` (default 10; integer >= 1)
- `BENCH_OUTPUT_DIR` (default `bench-results`)
- `BENCH_TASK_FILE` (default `bench/agent-runtime-comparison/tasks/gear-iso-001.md`)

The runner writes one stdout/stderr pair per execution and a `summary.json` containing commit, platform, Node version, prompt hash, adapter configuration (environment values are redacted), exit status, wall latency, sampled peak RSS/CPU, and output hash.

## BENCH-001 acceptance protocol

The task defines a nominal 24-tooth, module-2, 20-degree spur gear. The adapter must produce its own real CAD artifact and report its path in stdout. A separate CAD validation stage must reopen the artifact, inspect solid validity and dimensions, and record STEP/STL export/import results. Do not mark CAD acceptance based solely on the process output.

Recommended report columns: candidate, repetitions, successful process exits, valid solids, dimensional pass rate, STEP round-trip pass rate, STL mesh pass rate, p50/p95 latency, peak RSS, CPU sample statistics, and failure categories.

## Status

Harness scaffold only. No candidate adapters have been certified and no benchmark has been executed by adding these files. Results must be generated on the target host with real adapters.
