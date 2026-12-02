"""Derive lean crowd GLBs from the retained full exports using Blender offline."""
import argparse
import json
import re
import sys
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--source', type=Path, default=ROOT / 'output/mpfb-city/full')
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
OUT = ROOT / 'assets/characters/mpfb-city'
if args.source.resolve() == OUT.resolve():
    raise RuntimeError('Use the retained full exports as source to prevent repeated reduction')
KEEP = {'root', 'spine05', 'spine02', 'spine01', 'neck01', 'head'}
for side in ['L', 'R']:
    KEEP.update(name + '.' + side for name in [
        'upperleg01', 'lowerleg01', 'foot', 'upperarm01', 'lowerarm01', 'wrist'])


def reduce_rig(rig, meshes):
    """Collapse weights onto retained ancestors before removing the unused bones."""
    remap = {}
    for bone in rig.data.bones:
        ancestor = bone
        while ancestor.name not in KEEP:
            ancestor = ancestor.parent
        remap[bone.name] = ancestor.name
    for mesh in meshes:
        groups = {group.index: group.name for group in mesh.vertex_groups}
        weights = []
        for vertex in mesh.data.vertices:
            combined = {}
            for group in vertex.groups:
                name = remap.get(groups[group.group])
                if name:
                    combined[name] = combined.get(name, 0) + group.weight
            weights.append(combined)
        mesh.vertex_groups.clear()
        destinations = {name: mesh.vertex_groups.new(name=name) for name in KEEP}
        for index, combined in enumerate(weights):
            total = sum(combined.values())
            for name, weight in combined.items():
                destinations[name].add([index], weight / total, 'REPLACE')
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for bone in list(rig.data.edit_bones):
        if bone.name not in KEEP:
            # Keep the child's rest transform when reconnecting the hierarchy.
            for child in list(bone.children):
                matrix = child.matrix.copy()
                child.parent = bone.parent
                child.use_connect = False
                child.matrix = matrix
            rig.data.edit_bones.remove(bone)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Imported glTF clips contain constant tracks for every original bone.
    for action in bpy.data.actions:
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for curve in list(bag.fcurves):
                        match = re.search(r'pose\.bones\["([^"]+)"\]', curve.data_path)
                        if match and match.group(1) not in KEEP:
                            bag.fcurves.remove(curve)


def atlas_and_join(meshes, index):
    """Use two 256px regions and eight 128px regions in one 512px atlas."""
    slots = [(0, 0, 256), (256, 0, 256)]
    slots += [(x, y, 128) for y in [256, 384] for x in [0, 128, 256, 384]]
    ordered = sorted(meshes, key=lambda mesh:
        0 if mesh.data.materials[0].name.endswith('.body') else
        1 if 'suit' in mesh.name else 2)
    materials = []
    for mesh in ordered:
        for material in mesh.data.materials:
            if material not in materials:
                materials.append(material)
    if len(materials) > len(slots):
        raise RuntimeError('Atlas capacity exceeded')
    pixels = np.zeros((512, 512, 4), dtype=np.float32)
    regions = {}
    for material, (x, y, size) in zip(materials, slots):
        image_nodes = [node for node in material.node_tree.nodes
                       if node.type == 'TEX_IMAGE' and node.image]
        image = image_nodes[0].image.copy()
        interior = size - 8
        image.scale(interior, interior)
        sample = np.empty(interior * interior * 4, dtype=np.float32)
        image.pixels.foreach_get(sample)
        sample = sample.reshape((interior, interior, 4))
        pixels[y:y + size, x:x + size] = np.pad(sample, ((4, 4), (4, 4), (0, 0)), mode='edge')
        regions[material] = (x + 4, y + 4, interior)
        bpy.data.images.remove(image)
    atlas = bpy.data.images.new('ResidentAtlas' + str(index), width=512, height=512, alpha=True)
    atlas.pixels.foreach_set(pixels.ravel())
    atlas.pack()
    material = bpy.data.materials.new('CrowdAtlas')
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = .85
    texture = material.node_tree.nodes.new('ShaderNodeTexImage')
    texture.image = atlas
    material.node_tree.links.new(texture.outputs['Color'], bsdf.inputs['Base Color'])
    material.node_tree.links.new(texture.outputs['Alpha'], bsdf.inputs['Alpha'])
    material.use_backface_culling = False
    for mesh in meshes:
        uv = mesh.data.uv_layers.active.data
        for polygon in mesh.data.polygons:
            x, y, size = regions[mesh.data.materials[polygon.material_index]]
            for loop in polygon.loop_indices:
                uv[loop].uv = ((x + uv[loop].uv.x * size) / 512,
                               (y + uv[loop].uv.y * size) / 512)
            polygon.material_index = 0
        mesh.data.materials.clear()
        mesh.data.materials.append(material)
    bpy.ops.object.select_all(action='DESELECT')
    for mesh in meshes:
        mesh.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    merged = bpy.context.object
    merged.name = 'CrowdResident'
    return merged


records = []
source_catalog = json.loads((args.source / 'catalog.json').read_text())
for index, source_record in enumerate(source_catalog):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=str(args.source / source_record['file']))
    rig = next(obj for obj in bpy.context.scene.objects if obj.type == 'ARMATURE')
    meshes = [obj for obj in bpy.context.scene.objects
              if obj.type == 'MESH' and obj.find_armature() == rig]
    for mesh in list(meshes):
        if any(part in mesh.name for part in ['teeth', 'tongue']):
            meshes.remove(mesh)
            bpy.data.objects.remove(mesh, do_unlink=True)
    reduce_rig(rig, meshes)
    for mesh in meshes:
        mesh.data = mesh.data.copy()
        bpy.context.view_layer.objects.active = mesh
        modifier = mesh.modifiers.new('Crowd reduction', 'DECIMATE')
        # The overlapping shirt and overall straps need more geometry to keep
        # the inner shirt from breaking through the outer garment.
        modifier.ratio = .35 if 'worksuit' in mesh.name else .12
        # This close-fitting scalp cap is already small. Decimation sinks its
        # faces into the head and exposes large bald patches in side/rear views.
        if 'low-poly' in mesh.name or 'short04' in mesh.name:
            modifier.ratio = 1
        modifier.use_collapse_triangulate = True
        while mesh.modifiers[0] != modifier:
            bpy.ops.object.modifier_move_up(modifier=modifier.name)
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    merged = atlas_and_join(meshes, index)
    rig.select_set(True)
    path = OUT / f'resident-{index}.glb'
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_format='GLB',
        export_animations=True, export_animation_mode='ACTIVE_ACTIONS', export_skins=True,
        export_morph=False, export_yup=True)
    merged.data.calc_loop_triangles()
    records.append({'file': path.name, 'bytes': path.stat().st_size,
                    'bones': len(rig.data.bones), 'triangles': len(merged.data.loop_triangles),
                    'materials': len(merged.data.materials),
                    'seed': source_record.get('seed'), 'outfit': source_record.get('outfit')})
    print('REDUCED', records[-1], flush=True)
(OUT / 'catalog.json').write_text(json.dumps(records, indent=2) + '\n', encoding='utf-8', newline='\n')
