# Week 5 reviews carousel, last slide (CTA) with a window photo (Maria 2026-12-06: "window background jud").
# Same CTA as build_reviews_w5.py slide-5, only the bottom photo changes. Makes one html per photo option.
import subprocess, time, os, sys
sys.argv = [sys.argv[0]]
src = open("build_reviews_w5.py", encoding="utf-8").read()
head = src.split("GB = (")[0].split("for n, (name")[0]
exec(head)
exec("GB = (" + src.split("GB = (")[1].split("cta = (")[0])
D = "carousel-reviews-w5"
OPTS = {"win-a": ("lux-glass-wall.jpg", "center 25%"), "win-b": ("lux-glass-doors-garden.jpg", "center 40%")}
for k, (img, pos) in OPTS.items():
    cta = (photo(img, cls="", style="left:0;right:0;bottom:0;height:640px;width:1080px", pos=pos) +
       '<div style="position:absolute;left:0;right:0;top:0;height:710px;background:#2F6BFF"></div>' +
       '<img src="{A}logo-white.png" style="position:absolute;left:50%;transform:translateX(-50%);top:84px;height:70px">' +
       '<div class="frame2"></div><div class="cv2"><h1>Your windows could be next</h1>'
       '<div class="s">Book your clean with the Cloud 9 team.</div>' + GB +
       '<div style="margin-top:40px;color:#0F2547;font-size:44px;font-weight:700;letter-spacing:-.5px">0485 013 333</div>'
       '<div style="margin-top:8px;color:#2F6BFF;font-size:30px;font-weight:600">cloud9windowcleaning.com.au</div></div>')
    write(D + "/slide-cta-%s.html" % k, page("royal", cta, depth=1, extra=EX))
edge = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if not os.path.exists(edge): edge = r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"
stamp = time.strftime("%Y-%m-%d-%H%M%S")
OUT = os.path.join(HERE, D, "renders"); os.makedirs(OUT, exist_ok=True)
for k in OPTS:
    s = os.path.join(HERE, D, "slide-cta-%s.html" % k)
    o = os.path.join(OUT, "slide-cta-%s-%s.png" % (k, stamp))
    subprocess.run([edge, "--headless", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=8000", "--window-size=1080,1350",
                    "--screenshot=" + o, "file:///" + s.replace("\\", "/")], capture_output=True)
    print(o)
