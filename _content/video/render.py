"""Renders one chunk of an animated scene page to MP4.
Usage: python3 render.py START END NAME /abs/path/scene.html OUTDIR
Set VB_SCALE=1.33333333 for a 1440x1800 file.
The page must define render(t) (seconds) and size itself to 1080x1350. Fonts: point @font-face at local @fontsource files (Google Fonts is blocked)."""
import sys,subprocess,os
from playwright.sync_api import sync_playwright
a,b,name=float(sys.argv[1]),float(sys.argv[2]),sys.argv[3]
fps=30; f0=int(round(a*fps)); f1=int(round(b*fps))
tmp=sys.argv[5]+"/%s.tmp.mp4"%name
ff=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","image2pipe","-framerate","30","-c:v","mjpeg","-i","-","-c:v","libx264","-preset","veryfast","-crf","18","-pix_fmt","yuv420p","-r","30",tmp],stdin=subprocess.PIPE)
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    p=br.new_page(viewport={"width":1080,"height":1350},device_scale_factor=float(os.environ.get("VB_SCALE","1"))); p.goto("file://"+sys.argv[4]+""); p.wait_for_timeout(1200)
    for fr in range(f0,f1):
        p.evaluate("t=>render(t)",fr/fps)
        ff.stdin.write(p.screenshot(type="jpeg",quality=92))
ff.stdin.close(); rc=ff.wait()
if rc==0: os.rename(tmp,sys.argv[5]+"/%s.mp4"%name)
print(name,rc)
