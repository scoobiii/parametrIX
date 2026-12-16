#!/usr/bin/env bash
set -u
fail=0
check() {
  local label="$1"; shift
  if command -v "$1" >/dev/null 2>&1; then
    printf 'PASS  %-18s %s\n' "$label" "$("$@" 2>&1 | head -n 1)"
  else
    printf 'FAIL  %-18s not found\n' "$label"
    fail=1
  fi
}
check GDAL gdalinfo --version
check OGR ogrinfo --version
check PROJ projinfo --version
check SQLite sqlite3 --version
check ExifTool exiftool -ver
check jq jq --version

if python3 - <<'PY'
from osgeo import gdal
import pyproj, shapely
print("Python GIS bindings: GDAL=%s PROJ=%s Shapely=%s" %
      (gdal.VersionInfo("--version"), pyproj.__version__, shapely.__version__))
PY
then
  echo "PASS  Python GIS bindings"
else
  echo "FAIL  Python GIS bindings"
  fail=1
fi

if sqlite3 :memory: "SELECT load_extension('mod_spatialite'); SELECT spatialite_version();" >/dev/null 2>&1; then
  echo "PASS  SpatiaLite extension"
else
  echo "FAIL  SpatiaLite extension"
  fail=1
fi

exit "$fail"
