# Cloud 9 LinkedIn post, Fri 11 Dec 2026: client review (Tanya Ooi, real Google review shown on
# cloud9windowcleaning.com.au home page "See what your neighbors are saying", checked 2026-12-03).
# Same corporate kit as build_linkedin.py. 5 layouts A-E for Maria to pick. Output linkedin-sample/post5-review-*.html
import os
from build_linkedin import page, foot, GOOGLE, STAR, A, render

QUOTE = ("Killian from Cloud 9 was punctual, professional, and did a great job on my two-story house windows, "
         "including the granny flat and several skylights.")
NAME = "Tanya O."
IMG = "balcony-pole.jpg"

QM = '<div style="font-family:Georgia,serif;font-size:150px;line-height:.8;height:80px;color:{c}">&ldquo;</div>'


def who(dark=False):
    sub = "#AFC0DE" if dark else "#5A6B85"
    return (f'<div style="display:flex;align-items:center;gap:20px;margin-top:40px">'
            f'<div style="width:64px;height:64px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #D6DEEC">{GOOGLE}</div>'
            f'<div><div style="font-size:28px;font-weight:700">{NAME}</div>'
            f'<div style="display:flex;align-items:center;gap:10px;margin-top:4px"><div style="display:flex;gap:2px">{STAR.replace("34","26")*5}</div>'
            f'<span style="font-size:22px;font-weight:600;color:{sub}">Google review</span></div></div></div>')


# A. photo top, navy bottom (like the milestone post)
page("post5-review-A.html", f"""
<div class="ph" style="left:0;top:0;width:1080px;height:560px;background-image:url({A}{IMG});background-position:center 30%"></div>
<div class="txt" style="top:620px">
  {QM.format(c="#8FB0FF")}
  <div class="quote" style="font-size:40px;color:#fff">{QUOTE}</div>
  {who(True)}
</div>
{foot(True)}
""", "navy")

# B. white, label + quote, photo panel bottom
page("post5-review-B.html", f"""
<div class="label">Client review</div>
<div class="txt" style="top:170px">
  {QM.format(c="#2F6BFF")}
  <div class="quote" style="font-size:42px">{QUOTE}</div>
  {who()}
</div>
<div class="ph" style="left:90px;right:90px;top:800px;height:380px;border-radius:6px;background-image:url({A}{IMG});background-position:center 25%"></div>
{foot()}
""")

# C. half: navy left with quote, photo right (like the Meet the team layout)
page("post5-review-C.html", f"""
<div class="ph" style="left:560px;top:0;width:520px;height:1350px;background-image:url({A}{IMG});background-position:62% center"></div>
<div style="position:absolute;left:0;top:0;width:560px;height:1350px;background:var(--navy)"></div>
<div class="label" style="color:#8FB0FF">Client review</div>
<div style="position:absolute;left:90px;width:410px;top:300px;color:#fff">
  {QM.format(c="#8FB0FF")}
  <div class="quote" style="font-size:36px">{QUOTE}</div>
  {who(True)}
</div>
<div style="position:absolute;left:90px;bottom:80px"><img src="{A}logo-white.png" style="height:44px"></div>
""", "navy")

# D. full photo, soft navy fade at the bottom, words straight on it (no card)
page("post5-review-D.html", f"""
<div class="ph" style="left:0;top:0;width:1080px;height:1350px;background-image:url({A}{IMG});background-position:center 20%"></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:820px;background:linear-gradient(to bottom,rgba(15,37,71,0),rgba(15,37,71,.88) 42%,#0F2547)"></div>
<div class="label" style="color:#fff;top:90px;text-shadow:0 1px 8px rgba(0,0,0,.35)">Client review</div>
<div class="txt" style="top:700px;color:#fff">
  {QM.format(c="#8FB0FF")}
  <div class="quote" style="font-size:40px">{QUOTE}</div>
  {who(True)}
</div>
{foot(True)}
""", "navy")

# E. text only, white, big quote, small photo-free (typography is the design)
page("post5-review-E.html", f"""
<div class="label">Client review</div>
<div class="txt" style="top:260px">
  {QM.format(c="#2F6BFF")}
  <div class="quote" style="font-size:52px;line-height:1.3">Punctual, professional, and did a <span style="color:#2F6BFF">great job.</span></div>
  <p class="p" style="font-size:30px;margin-top:40px">&ldquo;{QUOTE}&rdquo;</p>
  {who()}
</div>
{foot()}
""")

if __name__ == "__main__":
    render(["post5-review-C2.html"])


# ---- Maria 2026-12-03: picked C, but generic Cloud 9 reviews (not one person). Real Cloud 9 photo c9-arched-door-pole.jpg (website photos, never used).
# Themes all come from real Google reviews on the website home page (on time/punctual, polite/respectful, careful, thorough).
def line(t):
    return f'<div style="border-left:4px solid #8FB0FF;padding-left:24px;margin-top:28px;font-size:28px;font-weight:600;white-space:nowrap">{t}</div>'

page("post5-review-C2.html", f"""
<div class="ph" style="left:480px;top:0;width:600px;height:1350px;background-image:url({A}c9-arched-door-window-crop.jpg);background-position:center"></div>
<div style="position:absolute;left:0;top:0;width:480px;height:1350px;background:var(--navy)"></div>
<div class="label" style="color:#8FB0FF;left:70px">Client reviews</div>
<div style="position:absolute;left:70px;width:370px;top:330px;color:#fff">
  <h1 style="font-size:58px;letter-spacing:-1.4px">What Sydney homeowners <em>say.</em></h1>
  <div style="margin-top:44px">{line("On time")}{line("Polite and respectful")}{line("Careful with the home")}{line("Thorough, every window")}</div>
  <div style="display:flex;align-items:center;gap:14px;margin-top:56px">
    <div style="width:60px;height:60px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center">{GOOGLE}</div>
    <div><div style="display:flex;gap:2px">{STAR.replace("34","26")*5}</div>
    <div style="font-size:22px;font-weight:600;color:#AFC0DE;margin-top:4px">5.0 stars on Google</div></div>
  </div>
</div>
<div style="position:absolute;left:70px;bottom:80px"><img src="{A}logo-white.png" style="height:44px"></div>
""", "navy")
