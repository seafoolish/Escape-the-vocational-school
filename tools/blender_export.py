import bpy, os, sys

ROOT = r"D:\《逃离现代职业技术学校》"
SRC_OBJ = os.path.join(ROOT, "model_export", "3632b0d9ab4f58732bc9d69ebf249a3d.obj")
TEX_DIR = os.path.join(ROOT, "model_export")
OUT_GLB = os.path.join(ROOT, "game_source", "model", "laozhang.glb")
TARGET_FACES = 60000

bpy.ops.wm.read_factory_settings(use_empty=True)

print(">> importing obj ...", flush=True)
bpy.ops.wm.obj_import(filepath=SRC_OBJ)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
print(">> imported objects:", [(o.name, len(o.data.polygons)) for o in meshes], flush=True)

# join into one
bpy.context.view_layer.objects.active = meshes[0]
for o in meshes:
    o.select_set(True)
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
n0 = len(obj.data.polygons)
print(">> total faces:", n0, flush=True)

ratio = min(1.0, TARGET_FACES / n0)
mod = obj.modifiers.new("dec", 'DECIMATE')
mod.decimate_type = 'COLLAPSE'
mod.ratio = ratio
mod.delimit = {'UV'}
print(">> decimating, ratio", ratio, flush=True)
bpy.ops.object.modifier_apply(modifier=mod.name)
print(">> faces after decimate:", len(obj.data.polygons), flush=True)

# material
mat = bpy.data.materials.new("LaoZhang")
mat.use_nodes = True
nt = mat.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

def img_node(path, colorspace):
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = colorspace
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = img
    return n

alb = img_node(os.path.join(TEX_DIR, "albedo_2048.jpg"), "sRGB")
nt.links.new(alb.outputs["Color"], bsdf.inputs["Base Color"])

orm = img_node(os.path.join(TEX_DIR, "orm_1024.png"), "Non-Color")
sep = nt.nodes.new("ShaderNodeSeparateColor")
nt.links.new(orm.outputs["Color"], sep.inputs["Color"])
nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

nrm_img = img_node(os.path.join(TEX_DIR, "normal_1024.jpg"), "Non-Color")
nrm = nt.nodes.new("ShaderNodeNormalMap")
nt.links.new(nrm_img.outputs["Color"], nrm.inputs["Color"])
nt.links.new(nrm.outputs["Normal"], bsdf.inputs["Normal"])

obj.data.materials.clear()
obj.data.materials.append(mat)

os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
print(">> exporting glb ...", flush=True)
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_image_format='AUTO',
    export_apply=True,
    export_yup=True,
)
print(">> done:", OUT_GLB, os.path.getsize(OUT_GLB), "bytes", flush=True)
