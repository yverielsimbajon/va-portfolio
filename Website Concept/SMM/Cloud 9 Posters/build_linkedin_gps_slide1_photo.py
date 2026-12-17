# Cloud 9 LinkedIn Fri 18 Dec GPS carousel, slide 1 v2 (Maria 2026-12-17): "just text on photo" - full-bleed phone photo,
# no navy block, no footer bar. Words straight on the photo (soft shadow only), small white logo.
import sys
from build_linkedin import page, A, render
SUN = "#FDC840"
SH = "text-shadow:0 2px 18px rgba(0,0,0,.55)"
for k, pos in (("a", "30% center"), ("b", "34% center")):
    page(f"gps-car-1-photo-{k}.html", f"""
<div class="ph" style="left:0;top:0;width:1080px;height:1350px;background-image:url({A}gps-technobulka-8824105-clean.jpg);background-size:cover;background-position:{pos}"></div>
<div class="count" style="color:#fff;{SH};{'top:auto;bottom:84px' if k=='a' else ''}">1 / 2</div>
<div class="txt" style="{'top:62px' if k=='a' else 'bottom:64px'};color:#fff"><h1 style="font-size:{80 if k=='a' else 86}px;white-space:nowrap;{SH}">You can watch us <em style="color:{SUN}">arrive.</em></h1>
<p class="p" style="margin-top:14px;font-size:{28 if k=='a' else 32}px;font-weight:600;color:#fff;{SH}">Live GPS tracking is built into every Cloud 9 visit.</p></div>
<img src="{A}logo-white.png" style="position:absolute;{'left:90px;bottom:70px' if k=='a' else 'left:90px;top:96px'};height:50px">""", "navy")
if __name__ == "__main__":
    render(["gps-car-1-photo-a.html", "gps-car-1-photo-b.html"])
