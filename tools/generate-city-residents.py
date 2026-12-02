import bpy
import json
import random
from pathlib import Path
from mathutils import Vector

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
spec['assets']['clothes']['full_body']['enabled'] = True
spec['assets']['clothes']['full_body']['chance'] = 100
spec['assets']['clothes']['full_body']['include_any'] = 'casualsuit,worksuit,elegantsuit'
discovery = characterbuilder.build_discovery_context()
print('CLOTHES', [c['name'] for c in discovery['clothes_candidates']], flush=True)
records = []
for index, seed in enumerate([1201, 1202, 1203, 1204]):
    rng = random.Random(seed)
    macro = RandomizationService.randomize_macro_info_dict(spec, rng)
    before = set(bpy.data.objects)
    body = characterbuilder.build_character(spec, macro, rng, lambda kind, msg: print(kind, msg, flush=True), discovery)
    created = set(bpy.data.objects) - before
    for obj in created:
        if obj.parent not in created:
            obj.location.x += (index - 1.5) * 1.25
    records.append({'seed': seed, 'phenotype': macro, 'objects': len(created)})
    print('CREATED', seed, flush=True)

bpy.ops.object.camera_add(location=(0, -8.5, 2.8))
camera = bpy.context.object
camera.rotation_euler = (Vector((0, 0, 1.0)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 6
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
