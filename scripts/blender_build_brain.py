"""
Blender Python Generator for Parkinson's Intelligence 3D Brain Assets
Run inside Blender 3.6+ / 4.x:
  blender --background --python scripts/blender_build_brain.py
Generates:
  - public/models/human-brain.glb
  - public/media/home-brain-loop.webm (EEVEE translucent cortex + glowing tracts)
"""

import math
import os

try:
    import bpy
    import bmesh
except ImportError:
    raise SystemExit("This script must be executed inside Blender (blender --background --python scripts/blender_build_brain.py).")


REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLB_OUT = os.path.join(REPO_ROOT, "public", "models", "human-brain.glb")
WEBM_OUT = os.path.join(REPO_ROOT, "public", "media", "home-brain-loop.webm")

REGIONS = [
    ("region_basal_ganglia", [(-0.17, 0.08, 0.08), (0.17, 0.08, 0.08)], (0.13, 0.83, 0.93)),
    ("region_motor_cortex", [(-0.42, 0.12, 0.70), (0.42, 0.12, 0.70)], (0.22, 0.74, 0.97)),
    ("region_cerebellum", [(0.0, -0.70, -0.42)], (0.20, 0.83, 0.60)),
    ("region_frontal_lobe", [(-0.26, 0.80, 0.26), (0.26, 0.80, 0.26)], (0.38, 0.65, 0.98)),
    ("region_speech_cortex", [(0.62, 0.22, -0.04), (-0.56, 0.22, -0.04)], (0.18, 0.83, 0.75)),
    ("region_brainstem", [(0.0, -0.22, -0.58)], (0.65, 0.55, 0.98)),
]


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)


def build_hemisphere(name: str, side: int):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=0.68, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = name

    mesh = obj.data
    for v in mesh.vertices:
        d = v.co.normalized()
        is_medial = (d.x * side) < 0
        v.co.x *= 0.16 if is_medial else 0.94
        v.co.y *= 1.36  # Anterior-posterior in Blender Y-forward
        v.co.z *= 0.92
        gyri = (1.0 - abs(math.sin(d.x * 11.5 + d.y * 4.8 + d.z * 6.2))) * 0.032
        if not is_medial:
            v.co += d * gyri
        v.co.x += side * 0.055
        v.co.z += 0.14

    mat = bpy.data.materials.new(name=f"{name}_CortexMat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.05, 0.29, 0.43, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.32
        if "Transmission Weight" in bsdf.inputs:
            bsdf.inputs["Transmission Weight"].default_value = 0.55
    obj.data.materials.append(mat)
    return obj


def build_regions():
    for name, coords, rgb in REGIONS:
        mat = bpy.data.materials.new(name=f"{name}_Mat")
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*rgb, 1.0)
                bsdf.inputs["Emission Strength"].default_value = 1.6

        for idx, loc in enumerate(coords):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.13, location=loc)
            sphere = bpy.context.active_object
            sphere.name = f"{name}_{idx}"
            sphere.data.materials.append(mat)


def export_glb():
    os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=GLB_OUT, export_format="GLB")
    print(f"Exported {GLB_OUT}")


if __name__ == "__main__":
    clear_scene()
    build_hemisphere("LeftCerebralHemisphere", -1)
    build_hemisphere("RightCerebralHemisphere", 1)
    build_regions()
    export_glb()
