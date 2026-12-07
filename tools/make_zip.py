import zipfile, os

root = r'D:\《逃离现代职业技术学校》\game_v2'
out = r'D:\《逃离现代职业技术学校》\index.zip'
if os.path.exists(out):
    os.remove(out)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, strict_timestamps=False) as z:
    for dirpath, dirs, files in os.walk(root):
        for f in files:
            p = os.path.join(dirpath, f)
            arc = os.path.relpath(p, root).replace(os.sep, '/')
            z.write(p, arc)
print('written', os.path.getsize(out))
with zipfile.ZipFile(out) as z:
    for n in z.namelist():
        print(' ', n)
