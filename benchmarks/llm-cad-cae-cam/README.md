# ParametrIX CAD/CAE/CAM LLM Bench

Version 0.1.0 — screening benchmark, not a certification.

## Purpose
Compare local or remote OpenAI-compatible models on Portuguese engineering tasks that occur in ParametrIX. It evaluates CAD parameter fidelity, CAE calculation/limitations, CAM planning/safety and refusal to invent missing data.

## Run against the existing local Qwen endpoint
From the ParametrIX repository root, with `llama-server` reachable at `127.0.0.1:11435/v1`:

```bash
BENCH_MODEL=qwen-local python3 benchmarks/llm-cad-cae-cam/run_benchmark.py
```

Compare a second model without changing the dataset or prompts:

```bash
BENCH_MODEL=tucano-local python3 benchmarks/llm-cad-cae-cam/run_benchmark.py --output tucano-results.json
```

For Ollama OpenAI compatibility, set `BENCH_BASE_URL=http://127.0.0.1:11434/v1`. Do not expose an unauthenticated inference endpoint to the public internet.

## Metrics
- JSON validity: 25%.
- Required engineering facts/terms: 35%.
- Exact numeric checks where applicable: 30%.
- No forbidden claims: 10%.

Scores are averaged overall and by CAD, CAE and CAM. Latency and token usage are recorded when the provider returns usage. Errors score zero and are preserved in the report.

## Fair comparison protocol
1. Pin exact model identifier, weight revision, quantization, runtime version and context length in the experiment record.
2. Use temperature 0 and identical task prompts.
3. Run each model three times; report mean and standard deviation of score and latency.
4. Record device, CPU/GPU, RAM, power mode and inference backend.
5. Do not compare this score directly with Portuguese-IFEval: this is a separate task set and rubric.
6. Have a qualified CAD/CAE/CAM reviewer inspect every failed task and a sample of passing tasks.
7. Keep the raw responses and result JSON; attach SHA-256 and VUC evidence when publishing a reviewed run.

## Current dataset
Nine deterministic screening tasks: three CAD, three CAE, three CAM. The tasks deliberately test missing-data handling and prohibit fabricated manufacturing/simulation claims.

## Limitations
This first release does not execute CAD kernels, solve FEA, generate toolpaths, validate G-code, benchmark geometry correctness, or certify a model for production. Those require integration with ParametrIX's real kernel and domain test fixtures. A lexical score can be gamed; it must not be used alone for model selection.
