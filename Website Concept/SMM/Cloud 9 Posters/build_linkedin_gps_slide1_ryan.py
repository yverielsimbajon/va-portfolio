# Cloud 9 LinkedIn Fri 18 Dec GPS carousel, slide 1 v3 (Maria 2026-12-18): same layout as the "Meet Ryan" post
# (navy left half with the words, photo right half, white logo bottom-left). No small label (rule from 17 Dec).
import sys
from build_linkedin import page, A, render
SUN = "#FDC840"
def slide(name, photo, size, pos):
    page(name, f"""
<div class="ph" style="left:540px;top:0;width:540px;height:1350px;background-image:url({A}{photo});background-size:{size};background-position:{pos}"></div>
<div style="position:absolute;left:0;top:0;width:540px;height:1350px;background:var(--navy)"></div>
<div class="count" style="color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.5)">1 / 2</div>
<div style="position:absolute;left:90px;width:400px;top:400px">
  <h1 style="font-size:84px;color:#fff">You can watch us <em style="color:{SUN}">arrive.</em></h1>
  <div style="font-size:30px;font-weight:600;color:#8FB0FF;margin-top:22px">Live GPS tracking</div>
  <p class="p" style="font-size:28px">Built into every Cloud 9 visit.</p>
</div>
<div style="position:absolute;left:90px;bottom:80px"><img src="{A}logo-white.png" style="height:44px"></div>
""", "navy")
slide("gps-ryan-a.html", "gps-technobulka-8824105-clean.jpg", "auto 1350px", "36% center")
slide("gps-ryan-b.html", "gps-technobulka-8824105-clean.jpg", "auto 1700px", "33% 30%")
slide("gps-ryan-c.html", "gps-yash-14629408.jpg", "1200px auto", "50% 75%")
if __name__ == "__main__":
    render(sys.argv[1:] or ["gps-ryan-a.html", "gps-ryan-b.html", "gps-ryan-c.html"])
