// Serves the site's files, adding "Range" support for videos so visitors can
// skip forward/back and drag the progress bar in the intro video.
// Every other file goes straight to Cloudflare's static assets (see wrangler.jsonc).
// Visitor log: pages send small events to /api/e (visit, print, save, right-click ...).
// Each one is stored in KV (no raw IP kept) and, for resume visits and print/save attempts,
// pushed to Maria's phone through ntfy. /api/stats?k=<STATS_KEY> shows the report.
const EVENT_TYPES = new Set(["visit", "print", "save", "rclick", "copy", "drag", "printscreen", "devtools"]);
const NOISY = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|slurp|headless|lighthouse|monitor/i;
const TTL = 60 * 60 * 24 * 180;
const PUSH_TYPES = { print: "Print attempt", save: "Save attempt", printscreen: "PrintScreen pressed" };
// Client pages that also push a phone alert on every visit, not only the resumes (Maria, 2027-01-02: Kiddie Angels logo options)
const VISIT_ALERTS = [["/kiddie-angels-logos/", "Kiddie Angels logo page opened"]];

// Blocked visitors (Maria, 2026-11-25): nobody in the Philippines may open any page (home, portfolio,
// booking, every resume, now and future), except Maria's own browsers and her home WiFi. Her browsers carry the owner
// cookie, set once by opening /me?k=<owner key>. Only the SHA-256 of that key is kept here (the repo is
// public); the key itself is in her private notes. The visitor ids are the PH recruiter group from 18 Nov
// (hashed IP + browser, as shown in the visitor log), blocked even if they come back from another country.
const BLOCKED_COUNTRIES = new Set(["PH"]);
const BLOCKED_VISITORS = new Set(["3c7ad93bc2", "8e78d9c780", "95bdcb8bd5", "f9121a4bb1", "9005d0b1d6"]);
// Open to everyone, PH included (Maria, 2026-12-31: Daniel is in the Philippines): ONLY the Cloud 9 content page
// with its photos and videos, plus the LinkedIn pictures it shows. Every other page stays blocked in PH.
const OPEN_PATHS = ["/cloud9-content/", "/cloud9-linkedin/img/"];
const isOpenPath = (p) => p === "/cloud9-content" || (!/%2f|%5c|%2e|\\/i.test(p) && OPEN_PATHS.some((o) => p.startsWith(o)));
const OWNER_HASH = "df08bcb1ecb152accfbd892e149e72d74700ce074e51e24654af78c37fddc524";
const OWNER_COOKIE = "__mo";
const cookieValue = (request, name) => {
  const m = new RegExp("(?:^|;\\s*)" + name + "=([^;]*)").exec(request.headers.get("cookie") || "");
  return m ? m[1] : "";
};
const isOwnerKey = async (key) => !!key && (await sha(key)) === OWNER_HASH;
// Maria's home WiFi (Maria, 2026-11-26): any device on it gets through without the cookie.
// Kept as SHA-256 of "<public IP>|<STATS_KEY secret>" so her home IP is not readable in this public repo.
// If her WiFi's public IP changes (router restart), make the new hash the same way and replace it here.
const OWNER_IP_HASHES = new Set(["5b3fccee19a1ddcb6af712f4970d2256129293ed98c7d05f4e130a9199a8647c", "fedc328e7bad963b314e36a804c77a46392b378f0eaf198bfb9df283ad22e151", "622fbea19cacc6b775032435248b4c300673012ed81f0716d33373b485ca28cc"]);
const isOwnerIp = async (ip, env) => !!ip && !!env.STATS_KEY && OWNER_IP_HASHES.has(await sha(ip + "|" + env.STATS_KEY));
// Maria's password (Maria, 2026-12-03): the blocked page has a small password box, so she can let any
// browser in by typing it instead of opening the unlock link. Kept as SHA-256 of "pw|<password>|<STATS_KEY>"
// (the secret makes the hash useless to anyone reading this public repo). The password is in her private notes.
const OWNER_PW_HASH = "cff39ce9cc04cbca2cabd0813aa9f07783e5681c50e57af731c9b983dfa07afd";
const isOwnerPassword = async (pw, env) => !!pw && !!env.STATS_KEY && (await sha("pw|" + pw + "|" + env.STATS_KEY)) === OWNER_PW_HASH;
// Cookie value given after the password: a token only the worker can make (needs the STATS_KEY secret)
const ownerToken = async (env) => (env.STATS_KEY ? await sha("owner-cookie|" + env.STATS_KEY) : "");
const isOwnerCookie = async (request, env) => {
  const c = cookieValue(request, OWNER_COOKIE);
  if (!c) return false;
  if (await isOwnerKey(c)) return true;
  const t = await ownerToken(env);
  return !!t && c === t;
};
const ownerCookieHeader = (value) => `${OWNER_COOKIE}=${value}; Max-Age=34560000; Path=/; Secure; HttpOnly; SameSite=Lax`;
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
// Only same-site paths, never "//other.site"
const safeNext = (n) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") && !n.includes("\\") ? n : "/");
// Locked resumes (Maria, 2026-12-10): closed to everyone, anywhere. They show "Thank you for viewing"
// and open only with Maria's password (or in a browser that already has her owner cookie).
const LOCKED_JOBS = new Set(["amb-va"]);
const isLockedPath = (path) => {
  const u = new URL("https://site.invalid" + path); // joined as text so "//cv/..." stays a path
  let p = u.pathname;
  try { p = decodeURIComponent(p); } catch {}
  p = p.replace(/\/+/g, "/").toLowerCase();
  const m = /^\/cv(?:\/([^/]*))?/.exec(p);
  if (!m) return false;
  return LOCKED_JOBS.has(m[1] || "") || u.searchParams.getAll("job").some((j) => LOCKED_JOBS.has(j.toLowerCase()));
};
const blockedPage = (next, wrong, title = "Thank you for visiting", heading = "Thank you for visiting my website!", note = "") => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${title}</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F4FCFC;font-family:system-ui,sans-serif;color:#173042;text-align:center;padding:24px"><div><h1 style="color:#0B6E7F;font-size:1.5rem;margin:0 0 10px">${heading}</h1>${note ? `<p style="margin:0;color:#5B7482">${note}</p>` : ""}<form method="post" action="/me" style="margin:40px auto 0;display:flex;gap:6px;justify-content:center;opacity:.75"><input type="hidden" name="next" value="${esc(next)}"><input type="password" name="pw" placeholder="Password" autocomplete="current-password" required style="width:150px;padding:7px 10px;border:1px solid #C9DDE0;border-radius:8px;font:inherit;font-size:.9rem;background:#fff;color:#173042"><button type="submit" style="padding:7px 12px;border:0;border-radius:8px;background:#0B6E7F;color:#fff;font:inherit;font-size:.9rem;cursor:pointer">Enter</button></form>${wrong ? '<p style="margin:10px 0 0;color:#A04B4B;font-size:.85rem">Wrong password, please try again.</p>' : ""}</div></body></html>`;
const blockedHtml = (html) => new Response(html, {
  status: 403,
  headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
});
const lockedPage = (next, wrong) => blockedPage(next, wrong, "Thank you for viewing", "Thank you for viewing", "");
// Arorah's marketing plan (Maria, 2027-01-02): the page, its photos and its videos open only with its own password.
// Kept as SHA-256 of "arorah-plan|<password>|<STATS_KEY>". Capital letters and spaces around the password don't matter.
// Maria's own cookie does not skip it, so she sees the same page as Arorah. Only the link preview files stay open.
const PLAN_PATH = "/arorah-marketing-plan";
const PLAN_COOKIE = "__plan";
const PLAN_PW_HASH = "e4a29dbcafd6616d77d501f2ff9c4d01034a94ac72266641fe5b0f7fd1b29332";
const PLAN_OPEN_FILES = new Set(["og.jpg", "icon.png", "logo-aubergine.png"].map((f) => PLAN_PATH + "/img/" + f));
const isPlanPath = (pathname) => {
  let p = pathname;
  try { p = decodeURIComponent(p); } catch {}
  p = p.replace(/[\\/]+/g, "/").toLowerCase();
  return p === PLAN_PATH || p.startsWith(PLAN_PATH + "/");
};
const isPlanPassword = async (pw, env) => !!pw && !!env.STATS_KEY && (await sha("arorah-plan|" + pw.trim().toLowerCase() + "|" + env.STATS_KEY)) === PLAN_PW_HASH;
// Changing the password also changes this token, so everyone is asked again
const planToken = async (env) => (env.STATS_KEY ? await sha("plan-cookie|" + PLAN_PW_HASH + "|" + env.STATS_KEY) : "");
const planPage = (wrong) => `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#F7F3EC"><title>Marketing Plan | Love &amp; Sound Therapies</title><meta property="og:title" content="Marketing Plan, January and February 2027"><meta property="og:description" content="For Arorah, from Maria."><meta property="og:site_name" content="Love &amp; Sound Therapies"><meta property="og:image" content="https://themariaoffice.com${PLAN_PATH}/img/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:type" content="website"><meta property="og:url" content="https://themariaoffice.com${PLAN_PATH}/"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="${PLAN_PATH}/img/icon.png"><link href="https://fonts.googleapis.com/css2?family=Noto+Serif+Display:wdth,wght@62.5,400&family=Poppins:wght@400;500&display=swap" rel="stylesheet"><style>
*{box-sizing:border-box;margin:0}body{min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:32px 22px;background:#F7F3EC;color:#20182B;font:400 20px/1.5 Poppins,system-ui,sans-serif;text-align:center}main{width:min(420px,100%)}img{width:120px;height:auto;margin:0 auto 24px;display:block}h1{font:400 64px/1 'Noto Serif Display',Georgia,serif;font-stretch:62.5%;letter-spacing:-.01em;margin-bottom:28px}label{display:block;margin-bottom:12px}input[name=pw]{width:100%;min-height:60px;padding:12px 16px;border:1px solid #594369;background:#fff;color:#20182B;font:inherit;font-size:22px;text-align:center}button{width:100%;min-height:60px;margin-top:14px;border:0;background:#C6A4DF;color:#20182B;font:inherit;font-weight:500;cursor:pointer}:focus-visible{outline:3px solid #594369;outline-offset:3px}.show{display:flex;gap:10px;align-items:center;justify-content:center;margin:18px 0 0;font-size:18px;min-height:44px}.show input{width:22px;height:22px;accent-color:#594369}.wrong{margin-bottom:16px;color:#594369;font-weight:500}</style></head><body><main><img src="${PLAN_PATH}/img/logo-aubergine.png" alt="Love &amp; Sound Therapies"><h1>Marketing Plan</h1>${wrong ? '<p class="wrong" role="alert">That password is not right. Please try again.</p>' : ""}<form method="post" action="${PLAN_PATH}/"><label for="pw">Please type the password</label><input id="pw" type="password" name="pw" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required><label class="show"><input type="checkbox" onclick="document.getElementById('pw').type=this.checked?'text':'password'">Show password</label><button type="submit">Open</button></form></main></body></html>`;
// 200 (not 401) so WhatsApp and Messenger still show the link preview
const planHtml = (wrong) => new Response(planPage(wrong), {
  headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
});
// Returns the password page (or the answer to a typed password), or null when the visitor may see the plan
async function planGate(request, env, pathname) {
  if (!isPlanPath(pathname) || PLAN_OPEN_FILES.has(pathname)) return null;
  if (request.method === "POST") {
    let pw = "";
    try { pw = String((await request.formData()).get("pw") || ""); } catch {}
    if (await isPlanPassword(pw, env)) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: PLAN_PATH + "/", "cache-control": "no-store",
          "Set-Cookie": `${PLAN_COOKIE}=${await planToken(env)}; Max-Age=15552000; Path=${PLAN_PATH}; Secure; HttpOnly; SameSite=Lax`,
        },
      });
    }
    await new Promise((r) => setTimeout(r, 1500)); // slows down guessing
    return planHtml(true);
  }
  const t = await planToken(env);
  if (t && cookieValue(request, PLAN_COOKIE) === t) return null;
  return (request.headers.get("accept") || "").includes("text/html") || /\/$|\.html$|plan$/i.test(pathname)
    ? planHtml(false)
    : new Response(null, { status: 403, headers: { "cache-control": "no-store" } });
}
// Kiddie Angels logo options (Maria, 2027-01-02): the page and its pictures open only with their own password.
// Kept as SHA-256 of "kiddie-logos|<password>|<STATS_KEY>". Capital letters and spaces don't matter.
// Maria's own cookie does not skip it, so she sees what Judy and Annie see. Only the link preview picture stays open.
const LOGOS_PATH = "/kiddie-angels-logos";
const LOGOS_COOKIE = "__kalogos";
const LOGOS_PW_HASH = "d484732003cd760e6b1dff6897d06d6dd0d6f8152d50b756622d75be93fc6144";
const isLogosPath = (pathname) => {
  let p = pathname;
  try { p = decodeURIComponent(p); } catch {}
  p = p.replace(/[\\/]+/g, "/").toLowerCase();
  return p === LOGOS_PATH || p.startsWith(LOGOS_PATH + "/");
};
const isLogosPassword = async (pw, env) => !!pw && !!env.STATS_KEY && (await sha("kiddie-logos|" + pw.replace(/\s+/g, "").toLowerCase() + "|" + env.STATS_KEY)) === LOGOS_PW_HASH;
// Changing the password also changes this token, so everyone is asked again
const logosToken = async (env) => (env.STATS_KEY ? await sha("kiddie-logos-cookie|" + LOGOS_PW_HASH + "|" + env.STATS_KEY) : "");
const logosPage = (wrong) => `<!doctype html><html lang="en-US"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#DAF4F4"><title>Kiddie Angels Logo Options | The Maria Office</title><meta property="og:title" content="Kiddie Angels Logo Options"><meta property="og:description" content="For Judy and Annie. Designed by The Maria Office."><meta property="og:site_name" content="The Maria Office"><meta property="og:image" content="https://themariaoffice.com/kiddie-angels-logos/img/og2.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:type" content="website"><meta property="og:url" content="https://themariaoffice.com/kiddie-angels-logos/"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/images/logo.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet"><style>
:root{--primary:#0B6E7F;--dark:#08515E;--deep:#052F38;--sec:#19B4B4;--bg:#F4FCFC;--soft:#DAF4F4;--text:#173042;--muted:#557080;--line:rgba(11,110,127,.14);--shadow:0 14px 40px rgba(17,76,89,.09);--hover:0 24px 60px rgba(17,76,89,.16);--ease:cubic-bezier(.2,.7,.2,1)}
*{box-sizing:border-box;margin:0;padding:0}html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}body{color:var(--text);background:var(--bg);font:400 17px/1.7 Poppins,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
img{display:block}[hidden]{display:none!important}ul{list-style:none}button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left}:focus-visible{outline:3px solid var(--sec);outline-offset:3px}
.c{width:min(100% - 48px,1240px);margin:auto}@media(max-width:540px){.c{width:calc(100% - 32px)}}
.eb{display:flex;align-items:center;gap:9px;color:var(--primary);font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
h1{font-weight:800;letter-spacing:-.05em;line-height:1}h2{font-weight:700;letter-spacing:-.03em;line-height:1.15}h1 em,h2 em{font-style:normal;color:var(--primary)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:12px;min-height:56px;padding:14px 26px;border-radius:14px;background:var(--primary);color:#fff;font-weight:600;box-shadow:0 8px 26px rgba(25,180,180,.5);transition:.3s var(--ease)}.btn:hover{background:var(--dark);transform:translateY(-2px)}.btn svg{width:22px}
.hd{background:var(--soft);border-bottom:1px solid rgba(11,110,127,.1)}.hd .c{display:flex;align-items:center;justify-content:space-between;height:72px}.br{display:flex;align-items:center;gap:12px;font-weight:700;letter-spacing:-.02em}.br img{width:46px}.hd small{font-size:15px;font-weight:500;color:var(--primary)}
.glow{position:relative;overflow:hidden;background:radial-gradient(circle at 12% 8%,rgba(25,180,180,.21),transparent 31%),radial-gradient(circle at 88% 38%,rgba(11,110,127,.14),transparent 30%),linear-gradient(135deg,#f7ffff,#e8f9f9)}.glow::after{content:"";position:absolute;width:460px;height:460px;right:-160px;bottom:-280px;border-radius:50%;border:80px solid rgba(25,180,180,.08);pointer-events:none}.glow>*{position:relative;z-index:1}
form label.l{display:block;font-weight:600;margin-bottom:8px}form input[name=pw]{width:100%;min-height:58px;padding:12px 18px;border:1.5px solid #B9D9DD;border-radius:14px;background:#fff;color:var(--text);font:inherit;font-size:18px}form .btn{width:100%;margin-top:14px}.sh{display:flex;align-items:center;gap:10px;min-height:44px;margin-top:10px;font-size:15px;color:var(--muted)}.sh input{width:20px;height:20px;accent-color:var(--primary)}
.ft{padding:34px 0 42px;text-align:center;font-size:15px;color:var(--muted)}.ft b{color:var(--primary);font-weight:700}
.end{background:var(--soft);padding:76px 0 82px;text-align:center}.end h2{font-size:clamp(28px,3.6vw,46px)}.end p{margin:16px auto 0;max-width:620px}
@media(max-width:600px){.hd small{display:none}}@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
.gate{min-height:100vh;min-height:100svh;display:grid;grid-template-rows:auto 1fr}.gate .glow{display:grid;place-items:center;padding:40px 16px 56px}.card{width:min(560px,100%);background:#fff;border:1px solid var(--line);border-radius:26px;box-shadow:var(--hover);padding:clamp(28px,4vw,50px)}.card .eb{justify-content:center}.card h1{font-size:clamp(36px,4.4vw,54px);font-weight:700;letter-spacing:-.04em;line-height:1.08;text-align:center;margin:14px 0 14px}.card .pv{text-align:center;color:var(--muted);font-size:18px;line-height:1.5;margin:0 auto 28px;max-width:22em;text-wrap:balance}.dots{display:flex;justify-content:center;gap:16px;margin-bottom:24px}.dots i{width:12px;height:12px;border-radius:50%}.wrong{background:#FFF1F0;color:#A3302A;border-radius:12px;padding:12px 16px;margin-bottom:18px;font-weight:500;text-align:center}@media(max-width:600px){.gate .glow{place-items:start center;padding-top:30px}}</style></head><body><div class="gate"><header class="hd"><div class="c"><span class="br"><img src="/images/logo.png" alt="" draggable="false">The Maria Office</span><small>Prepared for Judy and Annie</small></div></header><main class="glow"><div class="card"><div class="dots"><i style="background:#FF5148"></i><i style="background:#FFC21F"></i><i style="background:#2CC26D"></i><i style="background:#2EB2F5"></i><i style="background:#8250F0"></i></div><div class="eb">For Judy and Annie</div><h1>Kiddie Angels <em>Logo Options</em></h1><p class="pv">This is a private page, made only for the two of you.</p>${wrong ? '<p class="wrong" role="alert">That password is not right. Please try again.</p>' : ""}<form method="post"><label class="l" for="pw">Please type your password</label><input id="pw" name="pw" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required><button class="btn" type="submit">View the logos <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><label class="sh"><input type="checkbox" onclick="document.getElementById('pw').type=this.checked?'text':'password'">Show password</label></form></div></main></div></body></html>`;
// 200 (not 401) so WhatsApp and Messenger still show the link preview
const logosHtml = (wrong) => new Response(logosPage(wrong), {
  headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
});
// Returns the password page (or the answer to a typed password), or null when the visitor may see the logos
async function logosGate(request, env, pathname) {
  if (!isLogosPath(pathname) || pathname === LOGOS_PATH + "/img/og2.jpg" || pathname === LOGOS_PATH + "/img/og.jpg") return null;
  if (request.method === "POST") {
    let pw = "";
    try { pw = String((await request.formData()).get("pw") || ""); } catch {}
    if (await isLogosPassword(pw, env)) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: LOGOS_PATH + "/" + (new URL(request.url).searchParams.get("me") === "1" ? "?me=1" : ""), "cache-control": "no-store",
          "Set-Cookie": `${LOGOS_COOKIE}=${await logosToken(env)}; Max-Age=15552000; Path=${LOGOS_PATH}; Secure; HttpOnly; SameSite=Lax`,
        },
      });
    }
    await new Promise((r) => setTimeout(r, 1500)); // slows down guessing
    return logosHtml(true);
  }
  const t = await logosToken(env);
  if (t && cookieValue(request, LOGOS_COOKIE) === t) return null;
  return (request.headers.get("accept") || "").includes("text/html") || /\/$|\.html$|logos$/i.test(pathname)
    ? logosHtml(false)
    : new Response(null, { status: 403, headers: { "cache-control": "no-store" } });
}
const withMe = (path) =>path + (path.includes("?") ? "&" : "?") + "me=1";

const sha = async (text) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
};
const countryName = (cc) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(cc) || cc; } catch { return cc; } };
const pageLabel = (p) => { const m = /^\/cv\/([^/]+)\//.exec(p); return m ? "resume " + m[1] : p; };

async function recordEvent(request, env, ctx) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const ua = request.headers.get("user-agent") || "";
  if (NOISY.test(ua)) return new Response(null, { status: 204 });
  let b;
  try { b = await request.json(); } catch { return new Response(null, { status: 400 }); }
  const t = String(b.t || "");
  const path = String(b.p || "").slice(0, 120);
  if (!EVENT_TYPES.has(t) || !path.startsWith("/")) return new Response(null, { status: 400 });

  const cf = request.cf || {};
  const ip = request.headers.get("cf-connecting-ip") || "";
  const vid = (await sha(ip + "|" + ua + "|" + (env.STATS_KEY || ""))).slice(0, 10);
  let ref = "";
  try { ref = new URL(request.headers.get("referer") || "").hostname; } catch {}
  const own = new URL(request.url).hostname;
  if (ref === own) ref = "";
  const ev = {
    ts: Date.now(), t, p: path, c: cf.country || "?", city: cf.city || "", reg: cf.region || "",
    dev: /mobile|android|iphone|ipad/i.test(ua) ? "mobile" : "desktop", ref, v: vid,
  };
  // newest first when listed: the key counts down from a big number
  const key = "e:" + String(9999999999999 - ev.ts).padStart(13, "0") + ":" + vid + t + Math.random().toString(36).slice(2, 6);
  await env.EVENTS.put(key, "1", { metadata: ev, expirationTtl: TTL });

  const title = t === "visit" ? (path.startsWith("/cv/") ? "Resume visit" : VISIT_ALERTS.find(([p]) => path.startsWith(p))?.[1] || null) : PUSH_TYPES[t];
  if (title && env.NTFY_TOPIC) {
    const dedupe = "n:" + vid + t + path;
    if (!(await env.EVENTS.get(dedupe))) {
      await env.EVENTS.put(dedupe, "1", { expirationTtl: 1800 });
      const where = [ev.city, countryName(ev.c)].filter(Boolean).join(", ");
      const msg = pageLabel(path) + "\n" + where + " - " + ev.dev + (ref ? " - from " + ref : "");
      ctx.waitUntil(fetch("https://ntfy.sh/" + encodeURIComponent(env.NTFY_TOPIC), {
        method: "POST", headers: { Title: title, Tags: t === "visit" ? "eyes" : "warning" }, body: msg,
      }).catch(() => {}));
    }
  }
  return new Response(null, { status: 204 });
}

async function statsPage(request, env) {
  const url = new URL(request.url);
  if (!env.STATS_KEY || url.searchParams.get("k") !== env.STATS_KEY) return new Response("Not found", { status: 404 });
  const events = [];
  let cursor;
  for (let i = 0; i < 5; i++) {
    const r = await env.EVENTS.list({ prefix: "e:", limit: 1000, cursor });
    r.keys.forEach((k) => k.metadata && events.push(k.metadata));
    if (r.list_complete) break;
    cursor = r.cursor;
  }
  const data = JSON.stringify(events).replace(/</g, "\\u003c");
  return new Response(REPORT_HTML.replace("__DATA__", data), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}

const REPORT_HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Visitor report</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;padding:20px;background:#f4fcfc;color:#173042}h1{margin:0 0 4px}h2{margin:28px 0 8px;font-size:17px}table{border-collapse:collapse;width:100%;background:#fff;border-radius:12px;overflow:hidden}th,td{padding:8px 12px;border-bottom:1px solid #e1eeee;text-align:left}th{background:#e4f6f6;font-size:12px;letter-spacing:.06em;text-transform:uppercase}.w{max-width:980px;margin:0 auto}.warn{color:#b3361b;font-weight:600}.tabs button{margin:0 6px 6px 0;padding:6px 14px;border:1px solid #bcdede;background:#fff;border-radius:999px;cursor:pointer}.tabs .on{background:#0b6e7f;color:#fff}</style></head><body><div class="w">
<h1>Visitor report</h1><div id="sub" style="color:#5b7482"></div>
<div class="tabs" id="tabs"></div>
<h2>By page</h2><div id="pages"></div><h2>By country</h2><div id="countries"></div><h2>Latest activity</h2><div id="latest"></div></div>
<script>
var E=__DATA__,range="all",names=new Intl.DisplayNames(["en"],{type:"region"});
var cn=function(c){try{return names.of(c)}catch(e){return c}};
var label=function(p){var m=/^\\/cv\\/([^/]+)\\//.exec(p);return m?"resume: "+m[1]:p};
function fmt(ts){return new Date(ts).toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}
function table(h,rows){return "<table><tr>"+h.map(function(x){return "<th>"+x+"</th>"}).join("")+"</tr>"+rows.map(function(r){return "<tr>"+r.map(function(x){return "<td>"+x+"</td>"}).join("")+"</tr>"}).join("")+"</table>"}
function draw(){
  var cut=range==="all"?0:Date.now()-range*864e5, L=E.filter(function(e){return e.ts>=cut});
  document.getElementById("sub").textContent=L.length+" events, "+new Set(L.map(function(e){return e.v})).size+" different visitors (no IPs stored)";
  var pg={},ct={};
  L.forEach(function(e){var a=pg[e.p]=pg[e.p]||{v:new Set(),n:0,pr:0,bl:0};
    if(e.t==="visit"){a.n++;a.v.add(e.v);var c=ct[e.c]=ct[e.c]||{v:new Set(),n:0};c.n++;c.v.add(e.v)}
    else if(e.t==="print"||e.t==="save"||e.t==="printscreen")a.pr++;else a.bl++});
  document.getElementById("pages").innerHTML=table(["Page","Visits","Visitors","Print / save","Other blocked"],Object.keys(pg).sort(function(a,b){return pg[b].n-pg[a].n}).map(function(p){var a=pg[p];return [label(p),a.n,a.v.size,a.pr?'<span class="warn">'+a.pr+"</span>":0,a.bl]}));
  document.getElementById("countries").innerHTML=table(["Country","Visits","Visitors"],Object.keys(ct).sort(function(a,b){return ct[b].n-ct[a].n}).map(function(c){return [cn(c),ct[c].n,ct[c].v.size]}));
  document.getElementById("latest").innerHTML=table(["When","What","Page","Where","Device"],L.slice(0,100).map(function(e){return [fmt(e.ts),e.t==="visit"?"visit":'<span class="warn">'+e.t+"</span>",label(e.p),[e.city,cn(e.c)].filter(Boolean).join(", ")+(e.ref?" (from "+e.ref+")":""),e.dev]}));
}
var T=document.getElementById("tabs");[["Today",1],["7 days",7],["30 days",30],["All",0]].forEach(function(x){var b=document.createElement("button");b.textContent=x[0];b.onclick=function(){range=x[1]||"all";[].forEach.call(T.children,function(c){c.className=""});b.className="on";draw()};if(!x[1])b.className="on";T.appendChild(b)});
draw();
</script></body></html>`;

// Returns a "not available" page for blocked visitors, or null for everyone else.
// Page loads (not images/scripts) are logged as "blocked" so they show in the visitor report.
async function blockedResponse(request, env, ctx, pathname) {
  const cf = request.cf || {};
  const ua = request.headers.get("user-agent") || "";
  const ip = request.headers.get("cf-connecting-ip") || "";
  const vid = (await sha(ip + "|" + ua + "|" + (env.STATS_KEY || ""))).slice(0, 10);
  if (!BLOCKED_VISITORS.has(vid) && !BLOCKED_COUNTRIES.has(cf.country)) return null;
  if (!BLOCKED_VISITORS.has(vid) && isOpenPath(pathname)) return null;
  if (await isOwnerCookie(request, env)) return null;
  if (!BLOCKED_VISITORS.has(vid) && (await isOwnerIp(ip, env))) return null;
  const isPage = (request.headers.get("accept") || "").includes("text/html");
  if (isPage && env.EVENTS) {
    const ev = {
      ts: Date.now(), t: "blocked", p: pathname.slice(0, 120), c: cf.country || "?", city: cf.city || "", reg: cf.region || "",
      dev: /mobile|android|iphone|ipad/i.test(ua) ? "mobile" : "desktop", ref: "", v: vid,
    };
    const key = "e:" + String(9999999999999 - ev.ts).padStart(13, "0") + ":" + vid + "blocked" + Math.random().toString(36).slice(2, 6);
    ctx.waitUntil(env.EVENTS.put(key, "1", { metadata: ev, expirationTtl: TTL }));
  }
  if (!isPage) return new Response(null, { status: 403 });
  const u = new URL(request.url);
  return blockedHtml(blockedPage(u.pathname + u.search, false));
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/stats") return statsPage(request, env);
    // Maria's unlock link: marks this browser as hers (about 13 months), then opens the home page
    // with ?me=1 so protect.js also stops logging her visits
    if (pathname === "/me" && request.method === "GET") {
      const key = new URL(request.url).searchParams.get("k") || "";
      if (await isOwnerKey(key)) {
        return new Response(null, {
          status: 302,
          headers: { Location: "/?me=1", "Set-Cookie": ownerCookieHeader(key), "cache-control": "no-store" },
        });
      }
    }
    // Password box on the blocked page: right password marks this browser as hers and opens the page she wanted
    if (pathname === "/me" && request.method === "POST") {
      let pw = "", next = "/";
      try {
        const form = await request.formData();
        pw = String(form.get("pw") || "");
        next = safeNext(String(form.get("next") || "/"));
      } catch {}
      if (await isOwnerPassword(pw, env)) {
        return new Response(null, {
          status: 303,
          headers: { Location: withMe(next), "Set-Cookie": ownerCookieHeader(await ownerToken(env)), "cache-control": "no-store" },
        });
      }
      await new Promise((r) => setTimeout(r, 1500)); // slows down guessing
      return blockedHtml((isLockedPath(next) ? lockedPage : blockedPage)(next, true));
    }
    const blocked = await blockedResponse(request, env, ctx, pathname);
    if (blocked) return blocked;
    const { search } = new URL(request.url);
    if (isLockedPath(pathname + search) && !(await isOwnerCookie(request, env))) {
      return blockedHtml(lockedPage(pathname + search, false));
    }
    const plan = await planGate(request, env, pathname);
    if (plan) return plan;
    const logos = await logosGate(request, env, pathname);
    if (logos) return logos;
    if (pathname === "/api/e") return recordEvent(request, env, ctx);
    // Home page: hidden from Google, but keep link previews (_headers can't change the header on "/")
    if (pathname === "/") {
      const page = await env.ASSETS.fetch(request);
      const h = new Headers(page.headers);
      h.set("X-Robots-Tag", "noindex, nofollow");
      return new Response(page.body, { status: page.status, statusText: page.statusText, headers: h });
    }
    // Every other file (pages, images, scripts) goes straight to the static assets;
    // only the videos need the Range handling below
    if (!pathname.endsWith(".mp4")) return env.ASSETS.fetch(request);
    const range = request.headers.get("Range");
    // Ask for the whole file; the static assets service ignores Range headers
    const asset = await env.ASSETS.fetch(new Request(request.url, { method: "GET" }));

    const headers = new Headers(asset.headers);
    headers.set("Accept-Ranges", "bytes");

    if (asset.status !== 200) return new Response(asset.body, { status: asset.status, headers });
    if (request.method === "HEAD") return new Response(null, { status: 200, headers });

    const match = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match || (match[1] === "" && match[2] === "")) return new Response(asset.body, { status: 200, headers });

    const body = await asset.arrayBuffer();
    const size = body.byteLength;
    let start, end;
    if (match[1] === "") {
      // "bytes=-500" means the last 500 bytes
      start = Math.max(0, size - Number(match[2]));
      end = size - 1;
    } else {
      start = Number(match[1]);
      end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
    }

    if (start >= size || start > end) {
      headers.set("Content-Range", `bytes */${size}`);
      headers.delete("Content-Length");
      return new Response(null, { status: 416, headers });
    }

    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(body.slice(start, end + 1), { status: 206, headers });
  },
};
