import hashlib
import json
import math
import os
import sys

import FreeCAD
import Import
import Part


def create_gear(module_mm, teeth, bore_mm, thickness_mm):
    module_val = float(module_mm)
    teeth_count = int(teeth)
    bore_val = float(bore_mm)
    thick_val = float(thickness_mm)

    pitch_radius = (module_val * teeth_count) / 2.0
    outer_radius = pitch_radius + module_val
    root_radius = max(bore_val * 0.65, pitch_radius - 1.25 * module_val)

    base = Part.makeCylinder(outer_radius, thick_val)
    bore = Part.makeCylinder(bore_val / 2.0, thick_val)
    gear_shape = base.cut(bore)

    slot_depth = max(0.5, (outer_radius - root_radius) * 1.15)
    slot_width = max(0.4, (math.pi * module_val) * 0.52)
    for i in range(teeth_count):
        angle = i * (360.0 / teeth_count)
        tooth_cut = Part.makeBox(slot_depth * 1.4, slot_width, thick_val + 0.4)
        tooth_cut.translate(FreeCAD.Vector(root_radius, -slot_width / 2.0, -0.2))
        tooth_cut.rotate(FreeCAD.Vector(0, 0, 0), FreeCAD.Vector(0, 0, 1), angle)
        gear_shape = gear_shape.cut(tooth_cut)

    return gear_shape.removeSplitter()


def create_hollow_ring(outer_r, inner_r, height_mm):
    outer = Part.makeCylinder(float(outer_r), float(height_mm))
    inner = Part.makeCylinder(float(inner_r), float(height_mm))
    return outer.cut(inner).removeSplitter()


def create_bladed_stage(hub_r, outer_r, thickness_mm, blade_count):
    thick = float(thickness_mm)
    hub = Part.makeCylinder(float(hub_r), thick)
    bore = Part.makeCylinder(max(4.0, float(hub_r) * 0.35), thick)
    stage = hub.cut(bore)
    span = max(3.0, float(outer_r) - float(hub_r))
    blade_thick = max(1.6, float(hub_r) * 0.14)
    blade_chord = max(4.0, thick * 0.85)
    count = int(blade_count)

    for i in range(count):
        angle = i * (360.0 / count)
        blade = Part.makeBox(span + 1.5, blade_thick, blade_chord)
        blade.translate(FreeCAD.Vector(float(hub_r) - 1.0, -blade_thick / 2.0, (thick - blade_chord) / 2.0))
        blade.rotate(FreeCAD.Vector(float(hub_r), 0, thick / 2.0), FreeCAD.Vector(1, 0, 0), 26.0)
        blade.rotate(FreeCAD.Vector(0, 0, 0), FreeCAD.Vector(0, 0, 1), angle)
        stage = stage.fuse(blade)

    return stage.removeSplitter()


def create_bellmouth(outer_r, inner_r, length_mm):
    thick = float(length_mm)
    flare = Part.makeCone(float(outer_r) * 1.18, float(outer_r), thick)
    cavity = Part.makeCone(float(inner_r) * 1.14, float(inner_r), thick)
    spinner = Part.makeCone(2.0, float(inner_r) * 0.52, thick * 0.85)
    return flare.cut(cavity).fuse(spinner).removeSplitter()


def create_combustor(outer_r, inner_r, length_mm, injector_count):
    thick = float(length_mm)
    shell = create_hollow_ring(outer_r, inner_r, thick)
    count = int(injector_count)
    for i in range(count):
        angle = i * (360.0 / count)
        boss = Part.makeCylinder(3.8, 8.0)
        boss.translate(FreeCAD.Vector(float(outer_r) - 1.5, 0, thick * 0.25))
        boss.rotate(FreeCAD.Vector(0, 0, 0), FreeCAD.Vector(0, 0, 1), angle)
        shell = shell.fuse(boss)
    return shell.removeSplitter()


def create_diffuser(inlet_outer_r, outlet_outer_r, wall_mm, length_mm):
    thick = float(length_mm)
    outer_cone = Part.makeCone(float(inlet_outer_r), float(outlet_outer_r), thick)
    inner_cone = Part.makeCone(float(inlet_outer_r) - float(wall_mm), float(outlet_outer_r) - float(wall_mm), thick)
    tailcone = Part.makeCone(float(outlet_outer_r) * 0.45, 2.0, thick * 0.9)
    return outer_cone.cut(inner_cone).fuse(tailcone).removeSplitter()


def build_part_shape(part_type, p):
    if part_type == "turbine_bellmouth":
        return create_bellmouth(p.get("outer_r", 62.0), p.get("inner_r", 46.0), p.get("thickness_mm", 48.0))
    if part_type in ("turbine_impeller", "turbine_axial", "turbine_rotor"):
        return create_bladed_stage(
            p.get("hub_r", 24.0),
            p.get("outer_r", 50.0),
            p.get("thickness_mm", 28.0),
            p.get("blades", 16),
        )
    if part_type == "turbine_combustor":
        return create_combustor(
            p.get("outer_r", 57.0),
            p.get("inner_r", 42.0),
            p.get("thickness_mm", 60.0),
            p.get("injectors", 8),
        )
    if part_type == "turbine_ngv":
        shroud = create_hollow_ring(p.get("outer_r", 48.0), p.get("inner_r", 41.0), p.get("thickness_mm", 24.0))
        vanes = create_bladed_stage(p.get("hub_r", 24.0), p.get("inner_r", 41.5), p.get("thickness_mm", 24.0), p.get("blades", 18))
        return shroud.fuse(vanes).removeSplitter()
    if part_type == "turbine_diffuser":
        return create_diffuser(
            p.get("outer_r", 50.0),
            p.get("outlet_r", 37.0),
            p.get("wall_mm", 6.0),
            p.get("thickness_mm", 52.0),
        )
    return create_gear(p["module_mm"], p["teeth"], p["bore_mm"], p["thickness_mm"])


if __name__ == "__main__":
    req = json.loads(sys.argv[1])
    part_type = req.get("type", "gear")
    params = req["params"]
    out_dir = req.get("outDir", "./out")

    shape = build_part_shape(part_type, params)

    os.makedirs(out_dir, exist_ok=True)
    step_path = os.path.join(out_dir, "part.step")
    meta_path = os.path.join(out_dir, "part.meta.json")

    Import.export([shape], step_path)

    bbox = shape.BoundBox
    with open(step_path, "rb") as step_file:
        step_sha256 = hashlib.sha256(step_file.read()).hexdigest()

    meta = {
        "volume": float(shape.Volume),
        "bbox": {"x": float(bbox.XLength), "y": float(bbox.YLength), "z": float(bbox.ZLength)},
        "sha256": step_sha256,
        "solidCount": len(shape.Solids),
        "faceCount": len(shape.Faces),
        "isValid": bool(shape.isValid()),
        "engine": "FreeCAD %s (OpenCASCADE B-Rep)" % ".".join(FreeCAD.Version()[0:3]),
    }

    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f)

    print("OK")
