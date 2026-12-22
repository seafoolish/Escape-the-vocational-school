import bpy, os, math
from mathutils import Vector, Matrix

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
    ('Hips',        (0, 0, 0.52),        (0, 0, 0.61),        None),
    ('Spine',       (0, 0.005, 0.61),    (0, 0.005, 0.75),    'Hips'),
    ('Chest',       (0, 0.01, 0.75),     (0, 0.02, 0.89),     'Spine'),
    ('Neck',        (0, 0.02, 0.89),     (0, 0.02, 0.96),     'Chest'),
    ('Head',        (0, 0.01, 0.96),     (0, 0.0, 1.14),      'Neck'),
    ('UpperArm.L',  (0.145, 0.025, 0.89),(0.172, 0.018, 0.68),'Chest'),
    ('LowerArm.L',  (0.172, 0.018, 0.68),(0.163, -0.012, 0.53),'UpperArm.L'),
    ('Hand.L',      (0.163, -0.012, 0.53),(0.158, -0.032, 0.45),'LowerArm.L'),
    ('UpperArm.R',  (-0.145, 0.025, 0.89),(-0.172, 0.018, 0.68),'Chest'),
    ('LowerArm.R',  (-0.172, 0.018, 0.68),(-0.163, -0.012, 0.53),'UpperArm.R'),
    ('Hand.R',      (-0.163, -0.012, 0.53),(-0.158, -0.032, 0.45),'LowerArm.R'),
    ('UpperLeg.L',  (0.085, 0, 0.52),    (0.088, -0.01, 0.29),'Hips'),
    ('LowerLeg.L',  (0.088, -0.01, 0.29),(0.09, 0.0, 0.065),  'UpperLeg.L'),
    ('Foot.L',      (0.09, 0.0, 0.065),  (0.09, -0.10, 0.012),'LowerLeg.L'),
    ('UpperLeg.R',  (-0.085, 0, 0.52),   (-0.088, -0.01, 0.29),'Hips'),
    ('LowerLeg.R',  (-0.088, -0.01, 0.29),(-0.09, 0.0, 0.065),'UpperLeg.R'),
    ('Foot.R',      (-0.09, 0.0, 0.065), (-0.09, -0.10, 0.012),'LowerLeg.R'),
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

nB = len(bones_world)
D = np.full((len(V), nB), 1e9)
for bi, (name, h, t) in enumerate(bones_world):
    d = t - h
    L2 = float((d * d).sum()) or 1e-9
    tt = np.clip(((V - h) @ d) / L2, 0, 1)
    dist = np.linalg.norm(V - (h + tt[:, None] * d), axis=1)
    # 解剖区域约束：防止手骨吸到腹/下摆顶点、左右手脚互吸
    if name.split('.')[0] in ('UpperArm', 'LowerArm'):
        if name.endswith('L'):
            dist = np.where(V[:, 0] > 0.09, dist, 1e9)
        else:
            dist = np.where(V[:, 0] < -0.09, dist, 1e9)
    if name.startswith('Hand.'):
        if name.endswith('L'):
            dist = np.where((V[:, 0] > 0.11) & (V[:, 2] < 0.60), dist, 1e9)
        else:
            dist = np.where((V[:, 0] < -0.11) & (V[:, 2] < 0.60), dist, 1e9)
    if name.startswith('UpperLeg'):
        dist = np.where(V[:, 0] > 0.0, dist, 1e9) if name.endswith('L') else np.where(V[:, 0] < 0.0, dist, 1e9)
    if name.startswith('LowerLeg') or name.startswith('Foot'):
        if name.endswith('L'):
            dist = np.where((V[:, 0] > 0.0) & (V[:, 2] < 0.34), dist, 1e9)
        else:
            dist = np.where((V[:, 0] < 0.0) & (V[:, 2] < 0.34), dist, 1e9)
    D[:, bi] = dist

# 平滑核取前 4 根候选骨骼，过渡连续不撕裂
order4 = np.argsort(D, axis=1)[:, :4]          # (N,4) 骨骼下标
d4 = np.take_along_axis(D, order4, axis=1)
w4 = 1.0 / (d4 + 0.035) ** 3
w4[d4 >= 1e8] = 0.0
w4 /= np.maximum(w4.sum(axis=1, keepdims=True), 1e-12)

# 最大余数法量化为总和严格=10 的整数权重（导出即权重和严格=1）
raw = w4 * 10.0
q = np.floor(raw).astype(int)
rem = (10 - q.sum(axis=1)).astype(int)
ranks = np.argsort(np.argsort(-(raw - q), axis=1), axis=1)
q += (ranks < rem[:, None]).astype(int)

groups = {}
for bi, (name, h, t) in enumerate(bones_world):
    g = obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)
    groups[bi] = g
    for k in range(4):
        col_b = order4[:, k]
        col_q = q[:, k]
        for val in range(1, 11):
            idxs = np.where((col_b == bi) & (col_q == val))[0]
            if len(idxs):
                g.add(idxs.tolist(), val / 10.0, 'REPLACE')
print('>> manual weights done, groups:', len(obj.vertex_groups))

D = math.radians
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'

def reset_pose():
    if arm.animation_data is not None:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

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
    act = bpy.data.actions.get(action_name) or bpy.data.actions.new(action_name)
    arm.animation_data.action = act
    try:
        if len(act.slots) > 0 and arm.animation_data.action_slot is None:
            arm.animation_data.action_slot = act.slots[0]
    except Exception:
        pass
    for pb in arm.pose.bones:
        pb.keyframe_insert('location', frame=frame)
        pb.keyframe_insert('rotation_euler', frame=frame)
    try:
        if arm.animation_data.action_slot is None and len(act.slots) > 0:
            arm.animation_data.action_slot = act.slots[0]
    except Exception:
        pass
    return act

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


# ---------- 统一在 armature 空间旋转（避开 bone roll 造成的局部轴混乱） ----------
# armature 空间：+X 为角色左侧，-Y 为角色正前方，+Z 向上。
# 绕 X 正角旋转：向下向量 (-Z) 转向 +Y（后方）→ 腿/臂前摆传负角，膝盖屈曲传正角。
# 脊柱等向上向量 (+Z) 绕 X 正角 → 前倾传正角。
def rot_arm(name, axis, deg):
    bpose = arm.pose.bones[name]
    R = Matrix.Rotation(math.radians(deg), 4, Vector(axis).normalized())
    M = bpose.matrix.copy()
    head = M.to_translation()
    bpose.matrix = Matrix.Translation(head) @ R @ Matrix.Translation(-head) @ M
    bpy.context.view_layer.update()

def move_arm(name, dx, dy, dz):
    bpose = arm.pose.bones[name]
    M = bpose.matrix.copy()
    M.translation = M.translation + Vector((dx, dy, dz))
    bpose.matrix = M
    bpy.context.view_layer.update()

def cr_periodic(keys, t):
    n = len(keys)
    t = t % 1.0
    for i in range(n):
        p0 = keys[i][0]
        p1 = keys[(i + 1) % n][0] + (1.0 if i + 1 == n else 0.0)
        if p0 <= t <= p1:
            u = (t - p0) / (p1 - p0) if p1 > p0 else 0.0
            vm1 = keys[(i - 1) % n][1]; v0 = keys[i][1]
            v1 = keys[(i + 1) % n][1]; v2 = keys[(i + 2) % n][1]
            return 0.5 * (2 * v0 + (-vm1 + v1) * u + (2 * vm1 - 5 * v0 + 4 * v1 - v2) * u * u
                          + (-vm1 + 3 * v0 - 3 * v1 + v2) * u * u * u)
    return keys[0][1]

# ---------- 新版 walk：自然步态，膝盖只在摆动相大弯，支撑相基本伸直 ----------
# 一条腿相位 p∈[0,1)：0=脚跟着地，0.25=支撑中期，0.5=脚尖离地，0.62=摆动中期
THIGH_KEYS = [(0.00, 27.0), (0.12, 21.0), (0.25, 3.0), (0.38, -13.0), (0.50, -20.0), (0.62, 1.0), (0.75, 16.0), (0.88, 25.0)]
KNEE_KEYS  = [(0.00, 6.0),  (0.12, 17.0), (0.25, 5.0), (0.38, 9.0),   (0.50, 32.0),  (0.62, 62.0), (0.75, 32.0), (0.88, 10.0)]
FOOT_KEYS  = [(0.00, -8.0), (0.12, -1.0), (0.25, 0.0),  (0.38, 5.0),   (0.50, 20.0),  (0.62, -2.0), (0.75, -8.0), (0.88, -10.0)]

def leg_at(phase, side):
    a = cr_periodic(THIGH_KEYS, phase)          # 髋前屈角（正=向前）
    k = cr_periodic(KNEE_KEYS, phase)           # 膝屈曲角
    f = cr_periodic(FOOT_KEYS, phase)           # 脚踝相对地面目标角（正=跖屈脚尖下压）
    s = side
    rot_arm('UpperLeg.' + s, (1, 0, 0), -a)     # 大腿前屈（向下腿前摆 = 绕X负角）
    rot_arm('LowerLeg.' + s, (1, 0, 0), k)      # 膝屈（相对大腿向后弯）
    # 脚底贴合地面：foot 总转角 = -a + k + footExtra = f → footExtra = f - (-a + k)
    rot_arm('Foot.' + s, (1, 0, 0), f - (-a + k))
    # 轻微外展保持腿间距
    rot_arm('UpperLeg.' + s, (0, 1, 0), -3.0 if s == 'L' else 3.0)

def arm_at(a_swing, side, elbow_extra=0.0):
    s = side
    # a_swing 正=手臂向前摆：上臂绕 X 负角
    rot_arm('UpperArm.' + s, (1, 0, 0), -a_swing)
    rot_arm('UpperArm.' + s, (0, 1, 0), -7.0 if s == 'L' else 7.0)  # 微外展避免擦身
    fore = 13.0 + max(0.0, a_swing) * 0.32 + elbow_extra
    rot_arm('LowerArm.' + s, (1, 0, 0), -fore)

bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
reset_pose()
for f in range(1, 26, 2):    # 25 帧 = 1 秒一个完整双步周期（f=25 闭合回 f=1）
    reset_pose()
    pL = (f - 1) / 24.0
    pR = (pL + 0.5) % 1.0
    aL = cr_periodic(THIGH_KEYS, pL)
    aR = cr_periodic(THIGH_KEYS, pR)
    # 骨盆先绕 Z 轻转（左腿前迈时左髋略向前）
    yawZ = -5.0 * math.sin(2 * math.pi * pL)
    rot_arm('Hips', (0, 0, 1), yawZ)
    rot_arm('Spine', (1, 0, 0), 4.5)                 # 轻微前倾
    rot_arm('Spine', (0, 0, 1), -yawZ * 0.45)        # 上身反向扭转代偿
    rot_arm('Chest', (0, 0, 1), -yawZ * 0.35)
    rot_arm('Head', (1, 0, 0), -4.5)                 # 视线抬平
    leg_at(pL, 'L')
    leg_at(pR, 'R')
    arm_at(-0.82 * aL, 'L')
    arm_at(-0.82 * aR, 'R')
    bpy.context.view_layer.update()
    # 双脚最低点贴地校准：落地脚不陷地，髋部自然随支撑腿高低起伏
    fl, fr = arm.pose.bones['Foot.L'], arm.pose.bones['Foot.R']
    lowL = min(fl.head.z, fl.tail.z)
    lowR = min(fr.head.z, fr.tail.z)
    low = min(lowL, lowR)
    # 阻尼式髋部起伏：不完全按腿长刚性下沉，保留自然重心起伏又不过度弹跳
    target_low = 0.035
    dz = (target_low - low) * 0.6
    move_arm('Hips', 0, 0, dz)
    key_all('walk', f)
act_walk = bpy.data.actions['walk']

# ---------- 新增 squat：蹲坑（亚洲蹲）循环，3 秒轻微呼吸/重心晃动 ----------
def squat_pose(lean_extra, head_extra, arm_fidget):
    reset_pose()
    rot_arm('Spine', (1, 0, 0), 22.0 + lean_extra)   # 脊柱前倾（正角对向上骨 = 前倾）
    rot_arm('Chest', (1, 0, 0), 10.0 + lean_extra * 0.4)
    rot_arm('Neck', (1, 0, 0), 8.0)
    rot_arm('Head', (1, 0, 0), 6.0 + head_extra)
    for s in ('L', 'R'):
        # 大腿高抬 ~110°，膝盖深屈使小腿近乎竖直
        thigh_flex = 108.0
        knee_flex = 113.0
        rot_arm('UpperLeg.' + s, (0, 1, 0), -8.0 if s == 'L' else 8.0)   # 腿微外分跨在蹲坑两侧
        rot_arm('UpperLeg.' + s, (1, 0, 0), -thigh_flex)
        rot_arm('LowerLeg.' + s, (1, 0, 0), knee_flex)
        rot_arm('Foot.' + s, (1, 0, 0), 0.0 - (-thigh_flex + knee_flex))  # 脚掌平贴地
    # 双臂自然前放靠近膝盖（左手搭膝、右手略低）
    rot_arm('UpperArm.L', (1, 0, 0), -58.0)
    rot_arm('UpperArm.L', (0, 1, 0), -12.0)
    rot_arm('LowerArm.L', (1, 0, 0), -28.0)
    rot_arm('UpperArm.R', (1, 0, 0), -52.0 + arm_fidget)
    rot_arm('UpperArm.R', (0, 1, 0), 12.0)
    rot_arm('LowerArm.R', (1, 0, 0), -42.0 + arm_fidget * 0.5)
    bpy.context.view_layer.update()
    # 蹲坑高度：脚掌平贴地面（骨脚尾端 z≈0.02），髋部自动落到正确深度
    fl = arm.pose.bones['Foot.L']
    low = min(fl.head.z, fl.tail.z)
    move_arm('Hips', 0, -0.02, 0.025 - low)

bpy.context.preferences.edit.keyframe_new_interpolation_type = 'BEZIER'
for f in range(1, 74, 6):    # 1..73 帧 = 3 秒循环
    t = (f - 1) / 72.0 * 2 * math.pi
    squat_pose(2.5 * math.sin(t), 2.0 * math.sin(t + 0.6), 3.5 * math.sin(t + 1.2))
    key_all('squat', f)
act_squat = bpy.data.actions['squat']

reset_pose()
arm.animation_data.action = None
for name, act in (('sit', act_sit), ('take', bpy.data.actions['take']), ('walk', act_walk), ('squat', act_squat)):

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
