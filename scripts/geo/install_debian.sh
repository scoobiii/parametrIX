#!/usr/bin/env bash
set -Eeuo pipefail

# ParametrIX geospatial runtime bootstrap
# Target: Debian 13 (trixie) ARM64/AMD64, inside Debian/proot (never native Termux).

if [[ "${PREFIX:-}" == *com.termux* ]] || [[ "${TERMUX_VERSION:-}" != "" ]]; then
  echo "ERROR: execute inside Debian, not native Termux." >&2
  exit 2
fi

if [[ ! -r /etc/os-release ]]; then
  echo "ERROR: cannot identify Linux distribution." >&2
  exit 2
fi
. /etc/os-release
if [[ "${ID:-}" != "debian" ]]; then
  echo "ERROR: Debian required; detected ${ID:-unknown}." >&2
  exit 2
fi

ARCH="$(dpkg --print-architecture)"
case "$ARCH" in
  arm64|amd64) ;;
  *) echo "ERROR: unsupported Debian architecture: $ARCH" >&2; exit 2 ;;
esac

echo "Installing ParametrIX geospatial base on Debian $VERSION_ID ($ARCH)"
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends \
  gdal-bin \
  proj-bin \
  proj-data \
  sqlite3 \
  libsqlite3-mod-spatialite \
  python3-gdal \
  python3-pyproj \
  python3-shapely \
  python3-numpy \
  libimage-exiftool-perl \
  jq \
  unzip \
  ca-certificates

echo
echo "Base geospatial packages installed."
echo "Run: bash scripts/geo/doctor.sh"
echo "QGIS/QField, RTKLIB, photogrammetry and point-cloud engines are separate optional tools."
