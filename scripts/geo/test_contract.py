#!/usr/bin/env python3
"""Dependency-light contract tests for the CD1 MCP data contract."""
import importlib.util
import io
import json
import sqlite3
import sys
import types
import unittest
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MODULE_PATH = ROOT / "scripts" / "geo" / "cd1_mcp_server.py"

# The SQL schema and verdict classifier do not need GDAL. Stub only the
# import-time geometry constants so this contract suite runs in CI.
ogr = types.ModuleType("osgeo.ogr")
ogr.wkbPoint = 1
ogr.wkbLineString = 2
ogr.wkbPolygon = 3
osr = types.ModuleType("osgeo.osr")
osgeo = types.ModuleType("osgeo")
osgeo.ogr = ogr
osgeo.osr = osr
sys.modules.setdefault("osgeo", osgeo)
sys.modules.setdefault("osgeo.ogr", ogr)
sys.modules.setdefault("osgeo.osr", osr)

spec = importlib.util.spec_from_file_location("cd1_mcp_server", MODULE_PATH)
cd1 = importlib.util.module_from_spec(spec)
assert spec and spec.loader
spec.loader.exec_module(cd1)


def make_report(**overrides):
    report = {
        "total_features": 1,
        "failed": 0,
        "unverified": 0,
        "missing_provenance": 0,
        "invalid_geometry": 0,
        "missing_evidence": 0,
        "evidence_integrity_failures": 0,
        "missing_uncertainty": 0,
    }
    report.update(overrides)
    return report


class Cd1ContractTests(unittest.TestCase):
    def test_evidence_table_schema_executes_and_has_nine_columns(self):
        con = sqlite3.connect(":memory:")
        con.execute(cd1.EVIDENCE_SCHEMA_SQL)
        columns = [row[1] for row in con.execute("PRAGMA table_info(evidence)")]
        self.assertEqual(len(columns), 9)
        self.assertEqual(columns[0], "evidence_id")
        self.assertEqual(columns[-1], "imported_at")

    def test_stdio_tool_catalog_publishes_complete_required_arguments(self):
        tools = {tool["name"]: tool for tool in cd1.TOOLS}
        self.assertEqual(set(tools), {
            "cd1_init", "cd1_list_layers", "cd1_add_feature",
            "cd1_add_evidence", "cd1_validate",
        })
        self.assertEqual(
            tools["cd1_add_feature"]["inputSchema"]["required"],
            ["layer", "geometry", "properties"],
        )
        self.assertEqual(
            tools["cd1_add_evidence"]["inputSchema"]["required"],
            ["file_path", "asset_id"],
        )

    def test_empty_project_is_unverified_not_pass(self):
        self.assertEqual(
            cd1.classify_validation_verdict(make_report(total_features=0)),
            "UNVERIFIED",
        )

    def test_unverified_geometry_cannot_be_promoted_to_pass(self):
        self.assertEqual(
            cd1.classify_validation_verdict(make_report(total_features=2, unverified=1)),
            "UNVERIFIED",
        )

    def test_failed_or_incomplete_evidence_is_fail(self):
        for key in (
            "failed",
            "missing_provenance",
            "invalid_geometry",
            "missing_evidence",
            "evidence_integrity_failures",
            "missing_uncertainty",
        ):
            with self.subTest(key=key):
                self.assertEqual(cd1.classify_validation_verdict(make_report(**{key: 1})), "FAIL")

    def test_pass_requires_all_features_verified_and_evidence_complete(self):
        self.assertEqual(cd1.classify_validation_verdict(make_report(total_features=3)), "PASS")

    def test_mcp_returns_parse_error_then_continues_serving_requests(self):
        original_stdin = sys.stdin
        try:
            sys.stdin = io.StringIO("{invalid json}\n" + json.dumps({
                "jsonrpc": "2.0", "id": 7, "method": "ping",
            }) + "\n")
            output = io.StringIO()
            with redirect_stdout(output):
                cd1.main()
            responses = [json.loads(line) for line in output.getvalue().splitlines()]
            self.assertEqual(responses[0]["error"]["code"], -32700)
            self.assertEqual(responses[1]["id"], 7)
            self.assertEqual(responses[1]["result"], {})
        finally:
            sys.stdin = original_stdin

    def test_mcp_rejects_invalid_json_rpc_envelope(self):
        original_stdin = sys.stdin
        try:
            sys.stdin = io.StringIO(json.dumps({
                "jsonrpc": "1.0", "id": 8, "method": "ping",
            }) + "\n")
            output = io.StringIO()
            with redirect_stdout(output):
                cd1.main()
            response = json.loads(output.getvalue().splitlines()[0])
            self.assertEqual(response["error"]["code"], -32600)
            self.assertEqual(response["id"], 8)
        finally:
            sys.stdin = original_stdin


    def test_mcp_initialize_negotiates_supported_protocol_and_ignores_notification(self):
        original_stdin = sys.stdin
        try:
            requests = [
                {"jsonrpc": "2.0", "id": 9, "method": "initialize",
                 "params": {"protocolVersion": "2024-11-05", "capabilities": {},
                            "clientInfo": {"name": "contract-test", "version": "1.0"}}},
                {"jsonrpc": "2.0", "method": "notifications/initialized"},
            ]
            sys.stdin = io.StringIO("\n".join(json.dumps(item) for item in requests) + "\n")
            output = io.StringIO()
            with redirect_stdout(output):
                cd1.main()
            responses = [json.loads(line) for line in output.getvalue().splitlines()]
            self.assertEqual(len(responses), 1)
            self.assertEqual(responses[0]["result"]["protocolVersion"], "2024-11-05")
        finally:
            sys.stdin = original_stdin


if __name__ == "__main__":
    unittest.main(verbosity=2)
