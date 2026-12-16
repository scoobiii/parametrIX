# CD1 Local GeoPackage + MCP

The CD1 field workflow is intentionally local-first. QField writes/edits a QGIS
project backed by `CD1.gpkg`; no QFieldCloud account or cloud sync is required.
The ParametrIX MCP adapter exposes local project operations over MCP stdio.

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

The last command starts the MCP stdio process; it waits for MCP JSON-RPC input.
To initialize a project, call `cd1_init` from an MCP client. The default CRS is
EPSG:31983 only as a project default; confirm the authoritative source CRS and
survey control before importing coordinates. You may override with `crs`.

## MCP tools

- `cd1_init`: creates `CD1.gpkg` with point `assets`, line `routes`,
  polygon `zones`, and a non-spatial `evidence` table.
- `cd1_list_layers`: lists layers and feature counts.
- `cd1_add_feature`: inserts GeoJSON geometry with class, source, method,
  uncertainty and validation state.
- `cd1_add_evidence`: records a local evidence file and SHA-256.
- `cd1_validate`: checks minimum provenance and counts.

The initial adapter is deliberately conservative: records default to
`UNVERIFIED`; it does not infer dimensions from pixels, geotag photos as
pillar coordinates, or promote phone GNSS to engineering PASS. The validation
tool checks data integrity/provenance only, not survey accuracy.

## QField project setup

Create a QGIS project on the IBM or workstation using `CD1.gpkg` as its data
source, configure forms for the asset fields, then copy the project and
GeoPackage to the Android device and open it in QField. Collect offline and
return the edited GeoPackage plus original photos to Debian. Keep one writer at
a time and archive each received revision with a manifest/hash.

## Security and limitations

- The MCP server uses stdio and local filesystem access; do not expose it on a
  public network.
- `CD1_DATA_DIR` is the allowed evidence root.
- The first version does not implement QFieldCloud, OAuth, remote HTTP uploads,
  image inference, OCR, photogrammetry, or CAD generation.
- Do not store network credentials or sensitive access tokens in feature
  attributes. Use inventory IDs; keep restricted network details in a controlled
  asset register.
