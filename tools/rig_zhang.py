import bpy, os, math
from mathutils import Vector

ROOT = r"D:\《逃离现代职业技术学校》"
SRC = os.path.join(ROOT, "tools", "intro_assets", "laozhang.glb")
OUT = os.path.join(ROOT, "model", "laozhang_rigged.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
obj = meshes[0]
bpy.context.view_layer.objects.active = obj
print('>> mesh:', obj.name, len(obj.data.vertices))

# Blender 空间：Z 向上，模型正面朝 -Y（glTF +z → Blender -y）
# 元组：(x, y深度[前负后正], z高度)
BONES = [
    ('Hips',        (0, 0, 0.55),        (0, 0, 0.63),        None),
    ('Spine',       (0, 0, 0.63),        (0, 0, 0.76),        'Hips'),
    ('Chest',       (0, 0, 0.76),        (0, 0, 0.90),        'Spine'),
    ('Neck',        (0, 0, 0.90),        (0, 0, 0.97),        'Chest'),
    ('Head',        (0, 0, 0.97),        (0, 0, 1.13),        'Neck'),
    ('UpperArm.L',  (0.16, 0, 0.88),     (0.20, -0.01, 0.70), 'Chest'),
    ('LowerArm.L',  (0.20, -0.01, 0.70), (0.21, -0.02, 0.54), 'UpperArm.L'),
    ('Hand.L',      (0.21, -0.02, 0.54), (0.21, -0.03, 0.44), 'LowerArm.L'),
    ('UpperArm.R',  (-0.16, 0, 0.88),    (-0.20, -0.01, 0.70),'Chest'),
    ('LowerArm.R',  (-0.20, -0.01, 0.70),(-0.21, -0.02, 0.54),'UpperArm.R'),
    ('Hand.R',      (-0.21, -0.02, 0.54),(-0.21, -0.03, 0.44),'LowerArm.R'),
    ('UpperLeg.L',  (0.09, 0, 0.55),     (0.10, -0.01, 0.30), 'Hips'),
    ('LowerLeg.L',  (0.10, -0.01, 0.30), (0.10, 0, 0.06),     'UpperLeg.L'),
    ('Foot.L',      (0.10, 0, 0.06),     (0.10, -0.13, 0.015),'LowerLeg.L'),
    ('UpperLeg.R',  (-0.09, 0, 0.55),    (-0.10, -0.01, 0.30),'Hips'),
    ('LowerLeg.R',  (-0.10, -0.01, 0.30),(-0.10, 0, 0.06),    'UpperLeg.R'),
    ('Foot.R',      (-0.10, 0, 0.06),    (-0.10, -0.13, 0.015),'LowerLeg.R'),
]

arm_data = bpy.data.armatures.new('ZhangRig')
arm = bpy.data.objects.new('ZhangRig', arm_data)
bpy.context.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
for name, head, tail, parent in BONES:
    b = arm_data.edit_bones.new(name)
    b.head = Vector(head); b.tail = Vector(tail)
    b.roll = 0.0
for name, head, tail, parent in BONES:
    if parent:
        arm_data.edit_bones[name].parent = arm_data.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')

bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE')
if not any(m.type == 'ARMATURE' for m in obj.modifiers):
    mod = obj.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm

# ---------- 手写距离权重（热权重对 AI 网格会失败） ----------
import numpy as np
mw = np.array(obj.matrix_world)
verts = np.empty(len(obj.data.vertices) * 3)
obj.data.vertices.foreach_get('co', verts)
V = verts.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]

amw = np.array(arm.matrix_world)
bones_world = []
for name, head, tail, parent in BONES:
    h = amw[:3, :3] @ np.array(head) + amw[:3, 3]
    t = amw[:3, :3] @ np.array(tail) + amw[:3, 3]
    bones_world.append((name, h, t))

best = np.full(len(V), 1e9); second = np.full(len(V), 1e9)
best_i = np.zeros(len(V), dtype=int); second_i = np.zeros(len(V), dtype=int)
for bi, (name, h, t) in enumerate(bones_world):
    d = t - h
    L2 = float((d * d).sum()) or 1e-9
    tt = np.clip(((V - h) @ d) / L2, 0, 1)
    dist = np.linalg.norm(V - (h + tt[:, None] * d), axis=1)
    upd = dist < best
    second[upd] = best[upd]; second_i[upd] = best_i[upd]
    best[upd] = dist[upd]; best_i[upd] = bi
    upd2 = (~upd) & (dist < second)
    second[upd2] = dist[upd2]; second_i[upd2] = bi

w1 = 1.0 / (best + 1e-4) ** 2
w2 = 1.0 / (second + 1e-4) ** 2
w2[second / (best + 1e-6) > 1.6] = 0.0
tot = w1 + w2
w1 /= tot; w2 /= tot

groups = {}
for bi, (name, h, t) in enumerate(bones_world):
    g = obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)
    groups[bi] = g
    for q in range(1, 11):
        wq = q / 10.0
        idx1 = np.where((best_i == bi) & (np.round(w1, 1) == wq))[0]
        if len(idx1): g.add(idx1.tolist(), wq, 'REPLACE')
        idx2 = np.where((second_i == bi) & (np.round(w2, 1) == wq))[0]
        if len(idx2): g.add(idx2.tolist(), wq, 'REPLACE')
print('>> manual weights done, groups:', len(obj.vertex_groups))

D = math.radians
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'

def reset_pose():
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)

def sit_pose():
    reset_pose()
    pb = arm.pose.bones
    pb['Hips'].location = (0, -0.20, 0)          # 髋部下沉到椅面
    for s in ('L', 'R'):
        pb['UpperLeg.' + s].rotation_euler = (D(-90), 0, 0)   # 大腿前抬水平
        pb['LowerLeg.' + s].rotation_euler = (D(90), 0, 0)    # 小腿垂下
    pb['Spine'].rotation_euler = (D(-6), 0, 0)
    for s in ('L', 'R'):
        pb['UpperArm.' + s].rotation_euler = (D(-25), 0, 0)   # 手臂略前放腿上
        pb['LowerArm.' + s].rotation_euler = (D(-30), 0, 0)

def key_all(action_name, frame):
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = bpy.data.actions.get(action_name) or bpy.data.actions.new(action_name)
    for pb in arm.pose.bones:
        pb.keyframe_insert('location', frame=frame)
        pb.keyframe_insert('rotation_euler', frame=frame)
    return arm.animation_data.action

sit_pose()
act_sit = key_all('sit', 1)

pb = arm.pose.bones
sit_pose()
key_all('take', 1)
sit_pose()
pb['UpperArm.R'].rotation_euler = (D(-32), D(6), 0)
pb['LowerArm.R'].rotation_euler = (D(-52), 0, 0)
pb['Hand.R'].rotation_euler = (D(-15), 0, 0)
key_all('take', 16)
sit_pose()
pb['UpperArm.R'].rotation_euler = (D(-28), D(5), 0)
pb['LowerArm.R'].rotation_euler = (D(-58), 0, 0)
pb['Hand.R'].rotation_euler = (D(-22), 0, 0)
key_all('take', 26)
sit_pose()
pb['UpperArm.R'].rotation_euler = (D(-18), D(4), 0)
pb['LowerArm.R'].rotation_euler = (D(-74), 0, 0)
pb['Hand.R'].rotation_euler = (D(-12), 0, 0)
key_all('take', 44)


# ---------- walk 循环动画（24fps，25 帧 = 1 秒一个完整步态周期） ----------
def walk_frame(f, l_thigh, l_knee, r_thigh, r_knee, l_arm, l_fore, r_arm, r_fore, bob, sway):
    reset_pose()
    pb['UpperLeg.L'].rotation_euler = (D(l_thigh), 0, 0)
    pb['LowerLeg.L'].rotation_euler = (D(l_knee), 0, 0)
    pb['UpperLeg.R'].rotation_euler = (D(r_thigh), 0, 0)
    pb['LowerLeg.R'].rotation_euler = (D(r_knee), 0, 0)
    pb['UpperArm.L'].rotation_euler = (D(l_arm), 0, 0)
    pb['LowerArm.L'].rotation_euler = (D(l_fore), 0, 0)
    pb['UpperArm.R'].rotation_euler = (D(r_arm), 0, 0)
    pb['LowerArm.R'].rotation_euler = (D(r_fore), 0, 0)
    pb['Hips'].location = (0, bob, 0)
    pb['Spine'].rotation_euler = (D(-3), 0, D(sway))
    return key_all('walk', f)

walk_frame(1,  -26, 6,  22, 28,  18, -12, -18, -22,  0.0,   -2.0)
walk_frame(7,  -8,  30, 6,  58,  6,  -16, -6,  -20, -0.012, 0.0)
walk_frame(13, 22, 28, -26, 6,  -18, -22, 18, -12,  0.0,    2.0)
walk_frame(19, 6,  58, -8,  30, -6,  -20, 6,  -16, -0.012, 0.0)
walk_frame(25, -26, 6,  22, 28,  18, -12, -18, -22,  0.0,   -2.0)
act_walk = bpy.data.actions['walk']

arm.animation_data.action = None
for name, act in (('sit', act_sit), ('take', bpy.data.actions['take']), ('walk', act_walk)):

    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, 1, act)
    st.name = name

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_image_format='AUTO',
    export_animations=True,
    export_animation_mode='NLA_TRACKS',
    export_yup=True,
)
print('>> exported:', OUT, os.path.getsize(OUT))
