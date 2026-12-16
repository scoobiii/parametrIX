#!/usr/bin/env bash
set -u
fail=0
check() {
  local label="$1"; shift
  if command -v "$1" >/dev/null 2>&1; then
    printf 'PASS  %-18s %s\n' "$label" "$("$@" 2>&1 | head -n 1)"
  else
    printf 'FAIL  %-18s not found\n' "$label"; fail=1
  fi
}
check GDAL gdalinfo --version
check OGR ogrinfo --version
if command -v projinfo >/dev/null 2>&1 && projinfo EPSG:31983 >/dev/null 2>&1; then
  printf 'PASS  %-18s %s\n' PROJ "$(dpkg-query -W -f='${Version}' proj-bin 2>/dev/null || echo 'projinfo EPSG:31983 OK')"
else
  echo "FAIL  PROJ               projinfo EPSG:31983 failed"; fail=1
fi
check SQLite sqlite3 --version
check ExifTool exiftool -ver
check jq jq --version
if python3 - <<'PY'
from osgeo import gdal
import pyproj, shapely
print("Python GIS bindings: GDAL=%s PROJ=%s Shapely=%s" % (gdal.VersionInfo("--version"), pyproj.__version__, shapely.__version__))
PY
then echo "PASS  Python GIS bindings"; else echo "FAIL  Python GIS bindings"; fail=1; fi
if sqlite3 :memory: "SELECT load_extension('mod_spatialite'); SELECT spatialite_version();" >/dev/null 2>&1; then
 echo "PASS  SpatiaLite extension"; else echo "FAIL  SpatiaLite extension"; fail=1; fi
if python3 -c "from osgeo import ogr" >/dev/null 2>&1; then
 echo "PASS  CD1 MCP prerequisites"; else echo "FAIL  CD1 MCP prerequisites"; fail=1; fi
exit "$fail"
