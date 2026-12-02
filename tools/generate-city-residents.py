import bpy
import json
import random
import argparse
import sys
from pathlib import Path
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument('--count', type=int, default=24)
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
if args.count < 1:
    parser.error('--count must be positive')

bpy.ops.preferences.addon_enable(module='bl_ext.blender_org.mpfb')
from bl_ext.blender_org.mpfb.ui.new_human.randomize.randomizeproperties import scene_to_spec
from bl_ext.blender_org.mpfb.ui.new_human.randomize import characterbuilder
from bl_ext.blender_org.mpfb.services import RandomizationService

root = Path(__file__).resolve().parents[1]
out = root / 'output/mpfb-city'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
spec = scene_to_spec(bpy.context.scene)
spec['creation']['add_subdiv_modifier'] = False
spec['phenotype']['discrete_age'] = True
spec['phenotype']['attributes']['age']['allowed'] = ['young', 'middleage', 'old']
spec['assets']['skin']['match_gender'] = True
spec['assets']['hair']['match_gender'] = True
spec['assets']['hair']['randomize_alt_materials'] = True
spec['assets']['clothes']['full_body']['enabled'] = True
spec['assets']['clothes']['full_body']['chance'] = 100
spec['assets']['clothes']['full_body']['include_any'] = 'suit'
discovery = characterbuilder.build_discovery_context()
print('CLOTHES', [c['name'] for c in discovery['clothes_candidates']], flush=True)
records = []
for index in range(args.count):
    seed = 1201 + index
    gender = 'female' if index % 2 == 0 else 'male'
    spec['phenotype']['attributes']['gender']['allowed'] = [gender]
    rng = random.Random(seed)
    macro = RandomizationService.randomize_macro_info_dict(spec, rng)
    outfits = [candidate for candidate in discovery['clothes_candidates']
               if candidate['name'].startswith(gender + '_')]
    outfit = outfits[(index // 2) % len(outfits)]
    character_discovery = dict(discovery)
    character_discovery['clothes_candidates'] = [outfit] + [candidate for candidate in
        discovery['clothes_candidates'] if candidate['name'].startswith('shoes')]
    before = set(bpy.data.objects)
    body = characterbuilder.build_character(spec, macro, rng, lambda kind, msg: print(kind, msg, flush=True), character_discovery)
    created = set(bpy.data.objects) - before
    for obj in created:
        if obj.parent not in created:
            obj.location.x += (index - (args.count - 1) / 2) * 1.25
        if obj.type == 'ARMATURE':
            obj['resident_index'] = index
    records.append({'seed': seed, 'phenotype': macro, 'outfit': outfit['name'], 'objects': len(created)})
    print('CREATED', seed, flush=True)

bpy.ops.object.camera_add(location=(0, -8.5, 2.8))
camera = bpy.context.object
camera.rotation_euler = (Vector((0, 0, 1.0)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = max(6, args.count * 1.3)
bpy.context.scene.camera = camera
for location, power, size in [((0, -4, 5), 1400, 5), ((3, 1, 4), 900, 4)]:
    bpy.ops.object.light_add(type='AREA', location=location)
    light = bpy.context.object
    light.data.energy = power
    light.data.shape = 'DISK'
    light.data.size = size
    light.rotation_euler = (Vector((0, 0, 1)) - light.location).to_track_quat('-Z', 'Y').to_euler()
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.render.resolution_x = 1400
scene.render.resolution_y = 850
scene.render.resolution_percentage = 100
scene.world.color = (0.18, 0.18, 0.18)
scene.render.filepath = str(out / 'lineup.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'random-residents.blend'))
(out / 'recipes.json').write_text(json.dumps(records, indent=2) + '\n', encoding='utf-8', newline='\n')
bpy.ops.render.render(write_still=True)
