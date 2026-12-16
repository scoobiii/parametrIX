#!/usr/bin/env python3
"""Local CD1 GeoPackage MCP server. No cloud account or QFieldCloud required."""
import hashlib, json, os, pathlib, sys, uuid
from datetime import datetime, timezone
from osgeo import ogr, osr

ROOT = pathlib.Path(os.environ.get("CD1_DATA_DIR", "data/cd1")).resolve()
GPKG = ROOT / "CD1.gpkg"
CRS_DEFAULT = os.environ.get("CD1_EPSG", "EPSG:31983")
LAYERS = {
    "assets": (ogr.wkbPoint, ["asset_id", "class", "label", "block", "floor", "source_file", "method", "uncertainty_m", "validation"]),
    "routes": (ogr.wkbLineString, ["asset_id", "class", "label", "block", "source_file", "method", "uncertainty_m", "validation"]),
    "zones": (ogr.wkbPolygon, ["asset_id", "class", "label", "block", "source_file", "method", "uncertainty_m", "validation"]),
}
VALID_CLASSES = {"pillar","beam","rack","wifi_ap","cctv","evaporator","condenser","duct","pipe","cable_tray","door","aisle","room","other"}
VALID_STATES = {"PASS","FAIL","UNVERIFIED"}

def now():
    return datetime.now(timezone.utc).isoformat()

def open_ds():
    if not GPKG.exists():
        raise ValueError("CD1.gpkg inexistente; execute cd1_init primeiro.")
    ds = ogr.Open(str(GPKG), 1)
    if ds is None:
        raise RuntimeError("Não foi possível abrir CD1.gpkg para escrita.")
    return ds

def init_project(args):
    ROOT.mkdir(parents=True, exist_ok=True)
    if GPKG.exists() and not args.get("overwrite", False):
        return {"path": str(GPKG), "created": False, "message": "Projeto já existe; preservado."}
    if GPKG.exists(): GPKG.unlink()
    drv = ogr.GetDriverByName("GPKG")
    ds = drv.CreateDataSource(str(GPKG))
    srs = osr.SpatialReference()
    if srs.SetFromUserInput(args.get("crs", CRS_DEFAULT)) != 0:
        raise ValueError("CRS inválido.")
    srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    for name, (geom, fields) in LAYERS.items():
        lyr = ds.CreateLayer(name, srs=srs, geom_type=geom)
        for field in fields:
            fd = ogr.FieldDefn(field, ogr.OFTReal if field == "uncertainty_m" else ogr.OFTString)
            if field == "validation": fd.SetWidth(16)
            lyr.CreateField(fd)
    ds = None
    import sqlite3
    con = sqlite3.connect(GPKG)
    con.execute("""CREATE TABLE IF NOT EXISTS evidence (
      evidence_id TEXT PRIMARY KEY, asset_id TEXT, file_name TEXT NOT NULL,
      relative_path TEXT NOT NULL, sha256 TEXT NOT NULL, captured_at TEXT,
      source TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', imported_at TEXT NOT NULL,
      )""")
    con.commit(); con.close()
    return {"path": str(GPKG), "created": True, "crs": args.get("crs", CRS_DEFAULT), "layers": list(LAYERS)}

def list_layers(_args):
    ds = open_ds()
    result = []
    for i in range(ds.GetLayerCount()):
        lyr = ds.GetLayerByIndex(i)
        result.append({"name": lyr.GetName(), "count": lyr.GetFeatureCount(), "geometry": ogr.GeometryTypeToName(lyr.GetGeomType())})
    ds = None
    return {"path": str(GPKG), "layers": result}

def add_feature(args):
    name = args.get("layer")
    if name not in LAYERS: raise ValueError("Camada inválida.")
    props = args.get("properties") or {}
    if props.get("class") not in VALID_CLASSES: raise ValueError("Classe inválida.")
    if props.get("validation", "UNVERIFIED") not in VALID_STATES: raise ValueError("Estado de validação inválido.")
    if not props.get("source_file") or not props.get("method"):
        raise ValueError("source_file e method são obrigatórios para rastreabilidade.")
    geom_json = args.get("geometry")
    geom = ogr.CreateGeometryFromJson(json.dumps(geom_json))
    if geom is None: raise ValueError("Geometria GeoJSON inválida.")
    ds = open_ds(); lyr = ds.GetLayerByName(name)
    expected = lyr.GetGeomType()
    if ogr.GT_Flatten(geom.GetGeometryType()) != ogr.GT_Flatten(expected):
        ds = None; raise ValueError("Tipo de geometria não corresponde à camada.")
    feat = ogr.Feature(lyr.GetLayerDefn())
    feat.SetGeometry(geom)
    feat.SetField("asset_id", props.get("asset_id") or str(uuid.uuid4()))
    feat.SetField("validation", props.get("validation", "UNVERIFIED"))
    for field in LAYERS[name][1]:
        if field != "asset_id" and props.get(field) is not None: feat.SetField(field, props[field])
    if props.get("uncertainty_m") is not None and float(props["uncertainty_m"]) < 0:
        ds = None; raise ValueError("uncertainty_m não pode ser negativa.")
    if props.get("validation") == "PASS" and (not props.get("method") or props.get("uncertainty_m") is None):
        ds = None; raise ValueError("PASS exige método e incerteza declarados.")
    result = lyr.CreateFeature(feat)
    fid = feat.GetField("asset_id")
    feat = None; ds = None
    if result != 0: raise RuntimeError("Falha ao gravar feição.")
    return {"asset_id": fid, "layer": name, "validation": props.get("validation", "UNVERIFIED")}

def add_evidence(args):
    root = ROOT.resolve()
    file_path = pathlib.Path(args["file_path"]).resolve()
    if root not in file_path.parents or not file_path.is_file():
        raise ValueError("Arquivo deve existir dentro do diretório local CD1.")
    digest = hashlib.sha256(file_path.read_bytes()).hexdigest()
    import sqlite3
    con = sqlite3.connect(GPKG)
    eid = str(uuid.uuid4())
    con.execute("INSERT INTO evidence VALUES (?,?,?,?,?,?,?,?,?)", (
      eid, args.get("asset_id"), file_path.name, str(file_path.relative_to(root)),
      digest, args.get("captured_at"), args.get("source", "QField/local"),
      args.get("notes", ""), now()))
    con.commit(); con.close()
    return {"evidence_id": eid, "sha256": digest, "file": file_path.name}

def validate_project(_args):
    ds = open_ds(); report = {"layers": {}, "unverified": 0, "missing_provenance": 0}
    for name in LAYERS:
        lyr = ds.GetLayerByName(name); report["layers"][name] = lyr.GetFeatureCount()
        for feat in lyr:
            if feat.GetField("validation") != "PASS": report["unverified"] += 1
            if not feat.GetField("source_file") or not feat.GetField("method"): report["missing_provenance"] += 1
    ds = None
    return {"verdict": "PASS" if report["missing_provenance"] == 0 else "FAIL", **report,
            "note": "PASS aqui valida integridade/proveniência mínima, não precisão topográfica."}

TOOLS = [
 {"name":"cd1_init","description":"Cria CD1.gpkg local com camadas assets, routes, zones e tabela de evidências. Não sobrescreve sem autorização explícita.","inputSchema":{"type":"object","properties":{"crs":{"type":"string"},"overwrite":{"type":"boolean"}}}},
 {"name":"cd1_list_layers","description":"Lista camadas e quantidade de feições do GeoPackage CD1 local.","inputSchema":{"type":"object","properties":{}}},
 {"name":"cd1_add_feature","description":"Adiciona geometria GeoJSON a assets, routes ou zones. Exige classe, arquivo de origem e método; estado padrão UNVERIFIED.","inputSchema":{"type":"object","required":["layer","geometry","properties"],"properties":{"layer":{"type":"string","enum":["assets","routes","zones"]},"geometry":{"type":"object"},"properties":{"type":"object"}}}},
 {"name":"cd1_add_evidence","description":"Registra fotografia/arquivo local no catálogo de evidências com SHA-256; o arquivo deve estar dentro de CD1_DATA_DIR.","inputSchema":{"type":"object","required":["file_path"],"properties":{"file_path":{"type":"string"},"asset_id":{"type":"string"},"captured_at":{"type":"string"},"source":{"type":"string"},"notes":{"type":"string"}}}},
 {"name":"cd1_validate","description":"Verifica contagens e proveniência mínima. Não certifica precisão métrica.","inputSchema":{"type":"object","properties":{}}}
]
HANDLERS = {"cd1_init":init_project,"cd1_list_layers":list_layers,"cd1_add_feature":add_feature,"cd1_add_evidence":add_evidence,"cd1_validate":validate_project}

def send(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n"); sys.stdout.flush()

def main():
    for line in sys.stdin:
        try:
            msg = json.loads(line); method = msg.get("method"); rid = msg.get("id")
            if method == "notifications/initialized": continue
            if method == "initialize":
                send({"jsonrpc":"2.0","id":rid,"result":{"protocolVersion":"2024-11-05","capabilities":{"tools":{"listChanged":False}},"serverInfo":{"name":"parametrix-cd1-local","version":"0.1.0"}}})
            elif method == "ping": send({"jsonrpc":"2.0","id":rid,"result":{}})
            elif method == "tools/list": send({"jsonrpc":"2.0","id":rid,"result":{"tools":TOOLS}})
            elif method == "tools/call":
                params=msg.get("params",{}); name=params.get("name")
                if name not in HANDLERS: raise ValueError("Ferramenta desconhecida.")
                result=HANDLERS[name](params.get("arguments") or {})
                send({"jsonrpc":"2.0","id":rid,"result":{"content":[{"type":"text","text":json.dumps(result,ensure_ascii=False)}]}})
            elif rid is not None:
                send({"jsonrpc":"2.0","id":rid,"error":{"code":-32601,"message":"Method not found"}})
        except Exception as exc:
            if 'rid' in locals() and rid is not None:
                send({"jsonrpc":"2.0","id":rid,"error":{"code":-32000,"message":str(exc)}})

if __name__ == "__main__": main()
