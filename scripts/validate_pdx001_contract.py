# GOS3
# ARQUIVO: scripts/validate_pdx001_contract.py
# RESPONSABILIDADE: validar schema e fixtures do contrato PDX-001
# OWNER: parametrIX-quality (a designar)
# VERSAO: 1.0.0
# DATA: 2026-12-02
# STATUS: IMPLEMENTED
# GATES: PDX-001 schema validation
# CONSUMIDORES: CI, ParametrIX Core, VUC

import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_PATH = ROOT / "schemas/engineering-artifact-1.0.0.schema.json"
FIXTURES = ROOT / "tests/contracts/pdx-001"

schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema, format_checker=FormatChecker())

valid = json.loads((FIXTURES / "valid-cad-artifact.json").read_text(encoding="utf-8"))
errors = sorted(validator.iter_errors(valid), key=lambda e: list(e.path))
if errors:
    raise SystemExit("FAIL valid fixture: " + "; ".join(e.message for e in errors))

negative_files = sorted(FIXTURES.glob("invalid-*.json"))
if len(negative_files) < 5:
    raise SystemExit(f"FAIL expected >=5 negative fixtures, found {len(negative_files)}")

for fixture in negative_files:
    instance = json.loads(fixture.read_text(encoding="utf-8"))
    errors = list(validator.iter_errors(instance))
    if not errors:
        raise SystemExit(f"FAIL negative fixture unexpectedly valid: {fixture.name}")

print(f"PASS schema=Draft2020-12 valid=1 invalid={len(negative_files)}")
