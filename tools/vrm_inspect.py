# 探测 VRM/GLB：骨骼、表情、形态键、网格、贴图
import json, struct, sys

def read_glb(path):
    d = open(path, 'rb').read()
    assert d[:4] == b'glTF', 'not glb'
    ln = struct.unpack('<I', d[12:16])[0]
    return json.loads(d[20:20 + ln])

for path in sys.argv[1:]:
    j = read_glb(path)
    print('=' * 70)
    print(path)
    print('generator:', j.get('asset', {}).get('generator'))
    ext = j.get('extensions', {})
    vrm = ext.get('VRM') or ext.get('VRMC_vrm') or {}
    meta = vrm.get('meta', {})
    print('VRM meta:', {k: meta.get(k) for k in ('title', 'author', 'version') if k in meta})
    # 骨骼
    nodes = j.get('nodes', [])
    names = [n.get('name', '?') for n in nodes]
    is_bone = [n for n in names if n.startswith(('J_Bip', 'J_Sec'))]
    print(f'nodes: {len(nodes)}, bones(J_Bip/J_Sec): {len(is_bone)}')
    print('key bones:', [n for n in names if n in (
        'J_Bip_C_Head', 'J_Bip_C_Neck', 'J_Bip_C_Spine', 'J_Bip_C_UpperChest',
        'J_Bip_L_UpperArm', 'J_Bip_R_UpperArm', 'J_Bip_L_LowerArm', 'J_Bip_R_LowerArm',
        'J_Bip_L_UpperLeg', 'J_Bip_R_UpperLeg', 'J_Bip_L_LowerLeg', 'J_Bip_R_LowerLeg',
        'J_Bip_C_Hips', 'J_Bip_L_Hand', 'J_Bip_R_Hand')])
    skirt = [n for n in names if 'Skirt' in n or 'Hair' in n or 'Sleeve' in n]
    print('skirt/hair/sleeve bones:', len(skirt), skirt[:8])
    # humanoid 映射
    hum = (vrm.get('humanoid') or {}).get('humanBones') or {}
    if isinstance(hum, list):
        hum = {hb.get('bone', '?'): hb for hb in hum}
    if hum:
        mapped = {}
        for bname, hb in hum.items():
            node = (hb or {}).get('node')
            mapped[bname] = names[node] if isinstance(node, int) and node < len(names) else node
        print('humanoid head/arms:', {k: mapped.get(k) for k in
              ('head', 'neck', 'upperChest', 'leftUpperArm', 'rightUpperArm', 'leftUpperLeg', 'hips')})
    # 形态键
    morphs = set()
    for m in j.get('meshes', []):
        for p in m.get('primitives', []):
            for t in (p.get('extras') or {}).get('targetNames', []):
                morphs.add(t)
    fcl = sorted(t for t in morphs if t.startswith('Fcl'))
    print(f'morph targets total: {len(morphs)}, Fcl_*: {len(fcl)}')
    interesting = [t for t in fcl if any(s in t for s in
        ('ALL_Neutral', 'ALL_Joy', 'MTH_Joy', 'EYE_Close', 'EYE_Spread', 'BRW_Sorrow',
         'MTH_Angry', 'ALL_Angry', 'EYE_Angry', 'MTH_Sorrow', 'ALL_Surprised', 'EYE_Surprised'))]
    print('expressions of interest:', interesting)
    # 官方表情（VRM 1.0 / 0.x）
    expr = (vrm.get('expressions') or {})
    presets = expr.get('preset') or {}
    if isinstance(presets, dict):
        print('VRM preset expressions:', list(presets.keys()))
    # 网格/蒙皮
    skins = j.get('skins', [])
    print('meshes:', len(j.get('meshes', [])), 'skins:', len(skins),
          'joints in skin0:', len(skins[0].get('joints', [])) if skins else 0)
    # 贴图
    imgs = j.get('images', [])
    print('images:', [(im.get('mimeType'), (j['bufferViews'][im['bufferView']]['byteLength'] // 1024), 'KB')
                      for im in imgs if 'bufferView' in im])
