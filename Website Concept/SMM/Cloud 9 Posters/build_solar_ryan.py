# Solar roof carousel (Maria 2026-12-06): 3 slides from her photo of Ryan on a solar roof (thumbs up, pole on the panels).
# Slide 1 = the photo only (logo + SWIPE). Slide 2 = text on the photo (no box, soft navy fade, words low over the panels,
# never on his face). Slide 3 = CTA (royal top + photo panel, Google badge, phone + site).
# Facts: Solar Panel Cleaning = website Services; pure water + soft brush = Cloud 9's own posts. No output % claims.
import os, subprocess, time
from c9_carousel import *
D = "carousel-solar-ryan"
IMG = "c9-solar-roof-thumbs.jpg"
GBADGE = ('<div style="display:inline-flex;align-items:center;gap:14px;margin:34px auto 0;padding:12px 28px;background:#fff;border-radius:40px">'
          + GOOGLE + '<span style="color:#FDC840;font-size:32px;letter-spacing:3px">&#9733;&#9733;&#9733;&#9733;&#9733;</span>'
          '<span style="color:#0F2547;font-size:27px;font-weight:700">1,000+ 5-star reviews</span></div>')

# 1 - photo only. Portrait crop keeps Ryan (right) + the panels.
write(D + "/slide-1.html", page("photo", photo(IMG, pos="88% center") + logoshade() + logo() + SW, depth=1))

# 2 - words straight on the photo, low over the dark panels; soft navy fade only.
T2 = (h1("Solar panels need a clean <a>too.</a>", "sm") +
      P("Dust, leaves and bird droppings build up on the glass. We wash them with a soft brush and pure water."))
write(D + "/slide-2.html", page("dark", photo(IMG, pos="15% center") + logoshade() + softN(820) + logo() +
      block(T2, bottom=170) + '<div class="arrow" style="background:#fff">' + ARROW_B + '</div>', depth=1))

# 3 - CTA: royal top, photo panel bottom.
T3 = ('<div style="text-align:center">' + h1("Let the sun <a>shine through.</a>", "sm") +
      '<div class="p" style="margin:22px auto 0;text-align:center">Book your solar panel clean today.</div>' + GBADGE +
      '<div class="p" style="margin:26px auto 0;text-align:center"><b>0485 013 333</b> &middot; cloud9windowcleaning.com.au</div></div>')
write(D + "/slide-3.html", page("royal", logo("mid") + block(T3, top=190) +
      photo(IMG, cls="panel", style="height:560px;background-size:auto 1200px", pos="0% 100%"), depth=1))

edge = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if not os.path.exists(edge): edge = r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"
stamp = time.strftime("%Y-%m-%d-%H%M%S")
from PIL import Image
outs = []
for n in (1, 2, 3):
    p = os.path.join(HERE, D, "slide-%d.html" % n)
    if n > 1:
        s = open(p, encoding="utf-8").read().replace('<body class="dark">', '<body class="dark sun">').replace('<body class="royal">', '<body class="royal sun">')
        open(p, "w", encoding="utf-8").write(s)
    o = os.path.join(HERE, D, "slide-%d-%s.png" % (n, stamp))
    subprocess.run([edge, "--headless", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=8000", "--window-size=1080,1350",
                    "--screenshot=" + o, "file:///" + p.replace("\\", "/")], capture_output=True); outs.append(o)
sh = Image.new("RGB", (3 * 440, 560), "white")
for i, o in enumerate(outs): sh.paste(Image.open(o).convert("RGB").resize((432, 540)), (i * 440, 10))
f = os.path.join(HERE, D, "filmstrip-%s.jpg" % stamp); sh.save(f, quality=88); print(f)
