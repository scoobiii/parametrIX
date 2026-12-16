# CD1 Geospatial Runtime — ParametrIX

## Scope

This bootstrap installs the FOSS geospatial **runtime dependencies** in Debian 13
(Trixie) ARM64/AMD64. It does not install desktop GIS applications into the
ParametrIX server process.

## Install

From the ParametrIX repository root, inside Debian (not native Termux):

```bash
bash scripts/geo/install_debian.sh
bash scripts/geo/doctor.sh
```

Packages: GDAL/OGR, PROJ, SQLite + SpatiaLite, Python GDAL/pyproj/Shapely/NumPy,
ExifTool, jq and unzip.

## Architecture

- Android: QField for field capture (installed separately as an Android app).
- GIS workstation: QGIS for project authoring and QA (optional, separate process).
- Debian ParametrIX runtime: GDAL/OGR + PROJ + SpatiaLite + EXIF metadata.
- Survey processing: RTKLIB is a separate optional tool; not installed by this
  bootstrap.
- Photogrammetry / point clouds: OpenDroneMap and PDAL are deferred to a
  separate compute profile. Do not install them in the mobile runtime by default.
- CAD: ParametrIX consumes validated GeoPackage/GeoJSON/CSV and evidence files;
  FreeCAD remains an optional CAD backend.

## Coordinate reference policy

- Geographic interchange: WGS84 longitude/latitude when source data declares it.
- CD1 engineering target: SIRGAS 2000 / UTM zone 23S (EPSG:31983).
- Never assign EPSG:31983 to coordinates merely because the site is in Osasco.
  Source CRS must be known and recorded before transformation.
- GNSS ellipsoidal height is not an engineering orthometric elevation. Record
  vertical datum/geoid model and transformation separately.
- Phone-photo EXIF GPS is the camera position, not the measured pillar position.

## ParametrIX ingestion contract (implementation target)

Accepted first-stage inputs:
- GeoPackage (.gpkg)
- GeoJSON (.geojson/.json)
- CSV with explicit CRS and X/Y/Z field mapping
- KML/KMZ with declared WGS84 coordinates
- JPEG/HEIC images with original metadata preserved

Every imported feature must retain source filename, SHA-256, import timestamp,
source CRS, transformation pipeline, measurement method, uncertainty, and
validation state (PASS/FAIL/UNVERIFIED).

No automatic promotion of photo-derived or phone-GNSS coordinates to PASS.
A pillar point requires a survey method and evidence appropriate to the declared
tolerance. Interior positions should be tied to surveyed control, typically by
total station/level or another validated method.

## Fork / upstream policy

Do not copy entire QGIS, QField, RTKLIB, OpenDroneMap or FreeCAD source trees
inside ParametrIX. They are independent upstream projects with separate build
systems, dependencies and licenses. Use packaged binaries or documented upstream
builds; maintain ParametrIX adapters and reproducible manifests here. A GitHub
fork of an upstream project must be created in that project's repository and
requires a GitHub fork operation/authorization.
