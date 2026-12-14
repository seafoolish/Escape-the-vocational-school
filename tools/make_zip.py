import zipfile, os

root = r'D:\《逃离现代职业技术学校》'
out = os.path.join(root, 'index.zip')
INCLUDE_FILES = {'index.html'}
INCLUDE_DIRS = {'js', 'tex', 'media', 'model'}
INCLUDE_EXT = {'.js'}

if os.path.exists(out):
    os.remove(out)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, strict_timestamps=False) as z:
    for name in sorted(os.listdir(root)):
        p = os.path.join(root, name)
        if os.path.isdir(p) and name in INCLUDE_DIRS:
            for dirpath, dirs, files in os.walk(p):
                for f in sorted(files):
                    fp = os.path.join(dirpath, f)
                    arc = os.path.relpath(fp, root).replace(os.sep, '/')
                    z.write(fp, arc)
        elif os.path.isfile(p) and (name in INCLUDE_FILES or os.path.splitext(name)[1] in INCLUDE_EXT):
            z.write(p, name)
print('written', os.path.getsize(out))
with zipfile.ZipFile(out) as z:
    for n in z.namelist():
        print(' ', n)
