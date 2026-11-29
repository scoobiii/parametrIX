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
    teeth_count = max(8, int(teeth))
    bore_val = float(bore_mm)
    thick_val = float(thickness_mm)

    pitch_radius = (module_val * teeth_count) / 2.0
    addendum = module_val
    dedendum = 1.25 * module_val
    outer_radius = pitch_radius + addendum
    root_radius = max(bore_val * 0.65, pitch_radius - dedendum)

    # Generate true involute-flank approximation profile around the full 2*pi perimeter
    pitch_step = (2.0 * math.pi) / teeth_count
    half_root_ang = pitch_step * 0.30
    half_pitch_ang = pitch_step * 0.245
    half_tip_ang = pitch_step * 0.145
    profile_pts = []

    for i in range(teeth_count):
        base_a = i * pitch_step
        angles_radii = [
            (base_a - half_root_ang, root_radius),
            (base_a - half_pitch_ang, pitch_radius),
            (base_a - half_tip_ang, outer_radius),
            (base_a + half_tip_ang, outer_radius),
            (base_a + half_pitch_ang, pitch_radius),
            (base_a + half_root_ang, root_radius),
        ]
        for ang, rad in angles_radii:
            profile_pts.append(FreeCAD.Vector(rad * math.cos(ang), rad * math.sin(ang), 0.0))

    profile_pts.append(profile_pts[0])
    gear_wire = Part.makePolygon(profile_pts)
    gear_face = Part.Face(gear_wire)
    gear_shape = gear_face.extrude(FreeCAD.Vector(0.0, 0.0, thick_val))

    bore = Part.makeCylinder(bore_val / 2.0, thick_val + 0.4)
    bore.translate(FreeCAD.Vector(0.0, 0.0, -0.2))
    gear_shape = gear_shape.cut(bore)

    # Add 6 web lightening holes when radial web width allows
    hub_outer = bore_val * 0.85
    if root_radius - hub_outer > 10.0:
        bolt_circle_r = (root_radius + hub_outer) * 0.5
        hole_r = max(2.2, (root_radius - hub_outer) * 0.24)
        for h in range(6):
            ha = (h * 2.0 * math.pi) / 6.0
            hole = Part.makeCylinder(hole_r, thick_val + 0.4)
            hole.translate(
                FreeCAD.Vector(
                    bolt_circle_r * math.cos(ha),
                    bolt_circle_r * math.sin(ha),
                    -0.2,
                )
            )
            gear_shape = gear_shape.cut(hole)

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
