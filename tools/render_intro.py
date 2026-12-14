import os
import subprocess
import imageio_ffmpeg

ROOT = r'D:\《逃离现代职业技术学校》'
SRC = os.path.join(ROOT, 'tools', 'intro_assets', 'new_intro_src.mp4')
SPAWN = os.path.join(ROOT, 'tools', 'intro_assets', 'spawn_clean.png')
OUT = os.path.join(ROOT, 'media', 'intro.mp4')

X_FADE = 1.2
HOLD = 0.6
SRC_DUR = 14.10
OFFSET = round(SRC_DUR - X_FADE, 3)
TOTAL = round(OFFSET + X_FADE + HOLD, 3)

ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
if os.path.exists(OUT):
    os.remove(OUT)

fc = (
    f"[0:v]fps=30,scale=1280:720,setsar=1,format=yuv420p,settb=AVTB[v0];"
    f"[1:v]scale=1280:720,setsar=1,fps=30,format=yuv420p,settb=AVTB[bg];"
    f"[v0][bg]xfade=transition=fade:duration={X_FADE}:offset={OFFSET},format=yuv420p[vout]"
)

cmd = [
    ffmpeg, '-y', '-i', SRC,
    '-loop', '1', '-t', '1.8', '-i', SPAWN,
    '-filter_complex', fc,
    '-map', '[vout]',
    '-an',
    '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.0',
    '-crf', '18', '-preset', 'slow',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    '-t', str(TOTAL),
    OUT,
]
print('Running ffmpeg ->', OUT)
subprocess.run(cmd, check=True)
print('DONE', os.path.getsize(OUT))
