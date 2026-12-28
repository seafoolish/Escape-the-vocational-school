# VRM(GLB) 网页压缩：贴图缩到 <=1024，无 alpha 转 JPEG(80)，重建 GLB
import json, struct, sys, io, os
from PIL import Image

def read_glb(path):
    d = open(path, 'rb').read()
    assert d[:4] == b'glTF', 'not glb'
    ln = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + ln])
    off = 20 + ln
    bln, btyp = struct.unpack('<II', d[off:off + 8])
    assert btyp == 0x004E4942
    return j, bytearray(d[off + 8:off + 8 + bln])

def write_glb(path, j, binbuf):
    jb = json.dumps(j, separators=(',', ':')).encode()
    jb += b' ' * ((4 - len(jb) % 4) % 4)
    bb = bytes(binbuf) + b'\0' * ((4 - len(binbuf) % 4) % 4)
    total = 12 + 8 + len(jb) + 8 + len(bb)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(jb), 0x4E4F534A)); f.write(jb)
        f.write(struct.pack('<II', len(bb), 0x004E4942)); f.write(bb)

def pack(src, dst, maxside=1024, quality=80):
    j, binbuf = read_glb(src)
    imgs = j.get('images', [])
    # 解码所有图 → 新字节
    newdatas = []
    for i, im in enumerate(imgs):
        bv = j['bufferViews'][im['bufferView']]
        raw = bytes(binbuf[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']])
        pic = Image.open(io.BytesIO(raw))
        has_alpha = pic.mode in ('RGBA', 'LA', 'P') and (pic.mode != 'P' or 'transparency' in pic.info)
        if pic.mode == 'P': pic = pic.convert('RGBA' if has_alpha else 'RGB')
        w, h = pic.size
        if max(w, h) > maxside:
            k = maxside / max(w, h)
            pic = pic.resize((max(1, int(w * k)), max(1, int(h * k))), Image.LANCZOS)
        buf = io.BytesIO()
        if has_alpha:
            pic.save(buf, 'PNG', optimize=True)
            im['mimeType'] = 'image/png'
        else:
            if pic.mode == 'RGBA': pic = pic.convert('RGB')
            pic.save(buf, 'JPEG', quality=quality)
            im['mimeType'] = 'image/jpeg'
        newdatas.append(buf.getvalue())
    # 重建 bufferViews 与 bin
    outbin = bytearray()
    newbvs = []
    oldbvs = j.get('bufferViews', [])
    imgset = set()
    for im in imgs: imgset.add(im['bufferView'])
    datamap = {}
    for i, im in enumerate(imgs): datamap[im['bufferView']] = newdatas[i]
    for idx, bv in enumerate(oldbvs):
        data = datamap.get(idx)
        if data is None:
            data = bytes(binbuf[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']])
        pad = (4 - len(outbin) % 4) % 4
        outbin += b'\0' * pad
        nbv = dict(bv); nbv['byteOffset'] = len(outbin); nbv['buffer'] = 0
        nbv['byteLength'] = len(data)
        outbin += data
        newbvs.append(nbv)
    j['bufferViews'] = newbvs
    j['buffers'] = [{'byteLength': len(outbin)}]
    for k in ('images',):
        for im in j.get(k, []): im.pop('uri', None)
    write_glb(dst, j, outbin)
    print(os.path.basename(dst), len(outbin) + 5000, 'bytes (approx file', os.path.getsize(dst), ')')

if __name__ == '__main__':
    pack(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1024)
