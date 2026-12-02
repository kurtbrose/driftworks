import bpy, math, json
from pathlib import Path
from mathutils import Quaternion, Vector

# Keep the full authoring export separate from the derived deployment assets.
out = Path(__file__).resolve().parents[1] / 'output/mpfb-city/full'
out.mkdir(parents=True, exist_ok=True)
rigs = sorted((o for o in bpy.data.objects if o.type == 'ARMATURE'), key=lambda o:o.location.x)
records = []
recipes = json.loads((out.parent / 'recipes.json').read_text())
for image in bpy.data.images:
    if image.size[0] > 512 or image.size[1] > 512:
        ratio = 512 / max(image.size)
        image.scale(max(1, round(image.size[0] * ratio)), max(1, round(image.size[1] * ratio)))
for index, rig in enumerate(rigs):
    bpy.ops.object.select_all(action='DESELECT')
    objects = [rig] + list(rig.children_recursive)
    rig.location.x = 0
    for obj in objects:
        obj.select_set(True)
        if obj.type != 'MESH':
            continue
        bpy.context.view_layer.objects.active = obj
        if obj.data.shape_keys:
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
        for modifier in list(obj.modifiers):
            if modifier.type != 'ARMATURE':
                bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.context.view_layer.objects.active = rig
    for frame in range(25):
        phase = frame / 24 * math.tau
        for side, sign in [('L', 1), ('R', -1)]:
            swing = math.sin(phase) * sign
            rotations = {
                'upperleg01': (Vector((1,0,0)), .30 * swing),
                'lowerleg01': (Vector((1,0,0)), .48 * max(0, -swing)),
                'upperarm01': (Vector((0,1,0)), .65 * sign),
                'lowerarm01': (Vector((1,0,0)), -.15),
            }
            for name, (axis, angle) in rotations.items():
                bone = rig.pose.bones[name + '.' + side]
                rest = bone.bone.matrix_local.to_quaternion()
                q = Quaternion(axis, angle)
                if name == 'upperarm01':
                    q = Quaternion(Vector((1,0,0)), -.20 * swing) @ q
                bone.rotation_mode = 'QUATERNION'
                bone.rotation_quaternion = rest.inverted() @ q @ rest
                bone.keyframe_insert('rotation_quaternion', frame=frame + 1)
    rig.animation_data.action.name = 'Walk'
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 25
    bpy.context.scene.render.fps = 24
    bpy.context.scene.frame_set(1)
    path = out / ('resident-' + str(index) + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_format='GLB', export_animations=True, export_animation_mode='ACTIVE_ACTIONS', export_skins=True, export_morph=False, export_yup=True)
    records.append({'file':path.name, 'bytes':path.stat().st_size, 'bones':len(rig.data.bones),
                    'seed': recipes[index]['seed'], 'outfit': recipes[index]['outfit']})
(out / 'catalog.json').write_text(json.dumps(records, indent=2) + '\n', encoding='utf-8', newline='\n')
