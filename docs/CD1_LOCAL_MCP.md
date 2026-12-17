# CD1 Local GeoPackage + MCP

The CD1 field workflow is intentionally local-first. QField writes/edits a QGIS
project backed by `CD1.gpkg`; no QFieldCloud account or cloud sync is required.
The same CD1 tool contract is available through the ParametrIX HTTP MCP gateway and through a direct MCP stdio process.

## Storage

Set `CD1_DATA_DIR` to a persistent directory on Debian. Keep QField's working
copy on Android and exchange/synchronize the GeoPackage and original photos
through an explicit file-transfer step. Do not open the same GeoPackage for
concurrent writes from Android and the IBM.

## Install and initialize

Inside Debian, from the repository root:

```bash
npm run geo:install
mkdir -p data/cd1
CD1_DATA_DIR="$PWD/data/cd1" python3 scripts/geo/cd1_mcp_server.py
```

The last command starts the direct MCP stdio process; it waits for MCP JSON-RPC input. The HTTP gateway also exposes the same five tools through POST /api/mcp and starts the Python adapter per call; set CD1_DATA_DIR for its persistent workspace.
To initialize a project, call `cd1_init` from an MCP client. The default CRS is
EPSG:31983 only as a project default; confirm the authoritative source CRS and
survey control before importing coordinates. You may override with `crs`.

## MCP tools

- `cd1_init`: creates `CD1.gpkg` with point `assets`, line `routes`,
  polygon `zones`, and a non-spatial `evidence` table.
- `cd1_list_layers`: lists layers and feature counts.
- `cd1_add_feature`: inserts GeoJSON geometry with class, source, method,
  uncertainty and validation state.
- `cd1_add_evidence`: records a local evidence file, linked `asset_id`, and SHA-256.
- `cd1_validate`: checks geometry integrity, provenance, uncertainty, and the SHA-256/in-scope path of evidence linked to every feature declared `PASS`.

The initial adapter is deliberately conservative: records default to
`UNVERIFIED`; it does not infer dimensions from pixels, geotag photos as
pillar coordinates, or promote phone GNSS to engineering PASS. The validation
tool returns PASS only when all features are explicitly PASS, geometry,
provenance and uncertainty are present, and each PASS feature has linked
local evidence with an intact SHA-256. Empty projects and UNVERIFIED features
remain UNVERIFIED; missing evidence or invalid provenance returns FAIL. This
is a data/evidence-integrity gate, not survey-accuracy certification.

## QField project setup

Create a QGIS project on the IBM or workstation using `CD1.gpkg` as its data
source, configure forms for the asset fields, then copy the project and
GeoPackage to the Android device and open it in QField. Collect offline and
return the edited GeoPackage plus original photos to Debian. Keep one writer at
a time and archive each received revision with a manifest/hash.

## Security and limitations

- The direct STDIO server and the HTTP gateway use local filesystem access; do not expose the STDIO process on a
  public network.
- `CD1_DATA_DIR` is the allowed evidence root.
- The first version does not implement QFieldCloud, OAuth, remote HTTP uploads,
  image inference, OCR, photogrammetry, or CAD generation.
- Do not store network credentials or sensitive access tokens in feature
  attributes. Use inventory IDs; keep restricted network details in a controlled
  asset register.
