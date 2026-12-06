/* Suvreno SiteBuilder v2 — سازندهٔ سایت با قالب آماده + بلوک‌های آزاد + تم + طراحی آزاد.
   مدل فقط «طرح محتوا» (JSON) می‌نویسد؛ HTML را همین فایل می‌سازد (بدون اسکریپت، بدون منبع خارجی).
   هم در مرورگر (window.SvSite) و هم در Node/Worker (module.exports) کار می‌کند. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SvSite = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- سقف‌ها ---------- */
  var LIM = { brand: 40, tagline: 90, title: 80, text: 420, short: 160, name: 60, price: 30, items: 12, features: 8, faq: 8, tests: 4, stats: 4, rows: 8, points: 6, maxHtml: 60000, patchOps: 14, blocks: 8, bitems: 8, plans: 4, cols: 6, trows: 10, gal: 8, custom: 40000 };

  /* ---------- قالب‌ها ---------- */
  var TEMPLATES = {
    cafe:      { fa: "کافه / رستوران", look: "soft",    color: "#8b5e3c", order: ["hero","about","list","features","gallery","testimonials","hours","contact"], listTitle: "منوی ما",       cta: "مشاهده منو",     ctaTo: "list",     icons: ["☕","🍰","🌿","🎶","🪑","✨"] },
    shop:      { fa: "فروشگاه",        look: "modern",  color: "#e05a47", order: ["hero","features","list","about","testimonials","faq","contact"],          listTitle: "محصولات",       cta: "دیدن محصولات",   ctaTo: "list",     icons: ["🚚","💳","🎁","🔄","⭐","🛍️"] },
    clinic:    { fa: "مطب / خدمات",    look: "modern",  color: "#1f8a9e", order: ["hero","about","list","features","stats","testimonials","hours","faq","contact"], listTitle: "خدمات",   cta: "دریافت نوبت",    ctaTo: "contact",  icons: ["🩺","🦷","💊","🕒","🧼","✅"] },
    portfolio: { fa: "رزومه / نمونه‌کار", look: "elegant", color: "#c9a14a", order: ["hero","about","features","list","stats","testimonials","contact"],       listTitle: "نمونه‌کارها",   cta: "تماس با من",     ctaTo: "contact",  icons: ["💻","🎨","📈","🧠","🚀","🛠️"], dark: true, aboutTitle: "درباره من", contactTitle: "تماس با من" },
    business:  { fa: "کسب‌وکار / شرکت", look: "bold",    color: "#2457c5", order: ["hero","about","features","list","stats","testimonials","faq","contact"],  listTitle: "خدمات ما",      cta: "تماس با ما",     ctaTo: "contact",  icons: ["🏢","🤝","📊","🛡️","⚙️","🎯"] },
    landing:   { fa: "معرفی محصول / اپ", look: "modern",  color: "#6c4be0", order: ["hero","features","stats","list","testimonials","faq","contact"],         listTitle: "پلن‌ها و قیمت", cta: "شروع کنید",      ctaTo: "list",     icons: ["⚡","🔒","📱","🎯","💡","🌍"] },
    invite:    { fa: "دعوت‌نامه / مراسم", look: "elegant", color: "#b4506e", order: ["hero","event","about","list","contact"],                                   listTitle: "برنامهٔ مراسم", cta: "محل برگزاری",    ctaTo: "event",    icons: ["🎉","💐","🕯️","🍽️","🎶","📍"], dark: true, aboutTitle: "دربارهٔ مراسم", contactTitle: "برای هماهنگی" }
  };
  var LOOKS = { soft: 1, modern: 1, elegant: 1, bold: 1 };

  /* ---------- ابزارهای کوچک ---------- */
  function str(v, n) {
    if (typeof v === "number") v = String(v);
    if (typeof v !== "string") return "";
    v = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200E\u200F\u202A-\u202E]/g, "").replace(/\s+/g, " ").trim();
    return v.length > n ? v.slice(0, n - 1).trim() + "…" : v;
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function arr(v, n) { return Array.isArray(v) ? v.slice(0, n) : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function digits(s) { // ارقام فارسی/عربی → لاتین
    return String(s || "").replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; });
  }
  function hexOk(c) { return typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c) ? c.toLowerCase() : ""; }
  function hsl(hex) {
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function has(o, k) { return typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k); }
  function fa(n) { return String(n).replace(/[0-9]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".charAt(+d); }); }
  function emo(v, fb) { var ic = str(v, 4); return ic && !/[A-Za-z0-9<>&"']/.test(ic) ? ic : fb; }
  function strs(v, n, m) { return arr(v, n).map(function (x) { return str(x, m); }).filter(Boolean); }
  function hs(h, s, l) { return "hsl(" + h + "," + Math.max(0, Math.min(100, s)) + "%," + Math.max(0, Math.min(100, l)) + "%)"; }

  /* ---------- بلوک‌های آزاد (برای چیزهایی که قالب ندارد) ---------- */
  var KEYS = { hero: 1, about: 1, features: 1, list: 1, gallery: 1, stats: 1, testimonials: 1, faq: 1, hours: 1, event: 1, contact: 1 };
  var BT = { text: 1, cards: 1, steps: 1, timeline: 1, pricing: 1, split: 1, quote: 1, gallery: 1, cta: 1, table: 1 };
  function normBlock(x) {
    x = obj(x);
    if (!has(BT, x.type)) return null;
    var t = x.type, b = { type: t, at: has(KEYS, x.at) ? x.at : "", title: str(x.title, LIM.name), sub: str(x.sub, LIM.short), text: str(x.text, LIM.text * 2) }, ok = false;
    if (t === "cards") {
      b.items = arr(x.items, LIM.bitems).map(function (y) { y = obj(y); return { icon: emo(y.icon, "✨"), title: str(y.title, LIM.name), text: str(y.text, LIM.short) }; }).filter(function (y) { return y.title; });
      ok = b.items.length > 0;
    } else if (t === "steps") {
      b.items = arr(x.items, LIM.bitems).map(function (y) { y = obj(y); return { title: str(y.title, LIM.name), text: str(y.text, LIM.short) }; }).filter(function (y) { return y.title; });
      ok = b.items.length > 0;
    } else if (t === "timeline") {
      b.items = arr(x.items, LIM.bitems).map(function (y) { y = obj(y); return { when: str(y.when, 30), title: str(y.title, LIM.name), text: str(y.text, LIM.short) }; }).filter(function (y) { return y.title; });
      ok = b.items.length > 0;
    } else if (t === "pricing") {
      b.plans = arr(x.plans, LIM.plans).map(function (y) { y = obj(y); return { name: str(y.name, LIM.name), price: str(y.price, LIM.price), period: str(y.period, 20), points: strs(y.points, LIM.points, LIM.short), featured: y.featured === true }; }).filter(function (y) { return y.name; });
      ok = b.plans.length > 0;
    } else if (t === "split") {
      b.points = strs(x.points, LIM.points, LIM.short); b.emoji = emo(x.emoji, "✨"); b.side = x.side === "end" ? "end" : "start";
      ok = !!(b.title || b.text);
    } else if (t === "quote") {
      b.name = str(x.name, 40); ok = !!b.text;
    } else if (t === "gallery") {
      b.items = arr(x.items, LIM.gal).map(function (y) { y = obj(y); return { emoji: emo(y.emoji, "🖼️"), caption: str(y.caption, 40) }; });
      ok = b.items.length > 0;
    } else if (t === "cta") {
      b.button = str(x.button, 24); b.to = has({ contact: 1, list: 1, top: 1 }, x.to) ? x.to : "contact"; ok = !!b.title;
    } else if (t === "table") {
      b.cols = strs(x.cols, LIM.cols, 30);
      b.rows = arr(x.rows, LIM.trows).map(function (r) { return arr(r, b.cols.length).map(function (c) { return str(c, 40); }); }).filter(function (r) { return r.some(Boolean); });
      ok = b.cols.length > 0 && b.rows.length > 0;
    } else if (t === "text") { ok = !!(b.title || b.text); }
    return ok ? b : null;
  }

  /* ---------- پاک‌سازی و تکمیل طرح ---------- */
  function normalize(raw) {
    var p = obj(raw), T, tpl = has(TEMPLATES, p.template) ? p.template : "business";
    T = TEMPLATES[tpl];
    var c = {};
    c.template = tpl;
    c.look = has(LOOKS, p.look) ? p.look : T.look;
    c.color = hexOk(p.color) || T.color;
    c.dark = typeof p.dark === "boolean" ? p.dark : !!T.dark;
    c.brand = str(p.brand, LIM.brand) || "وب‌سایت من";
    c.tagline = str(p.tagline, LIM.tagline);
    c.credit = p.credit === false ? false : true;

    var h = obj(p.hero);
    c.hero = { title: str(h.title, LIM.title) || c.brand, subtitle: str(h.subtitle, LIM.text), cta: str(h.cta, 24) || T.cta, cta2: str(h.cta2, 24), emoji: emo(h.emoji, "") };

    var a = obj(p.about);
    c.about = { title: str(a.title, LIM.name) || T.aboutTitle || "دربارهٔ ما", text: str(a.text, LIM.text * 2), points: arr(a.points, LIM.points).map(function (x) { return str(x, LIM.short); }).filter(Boolean) };

    var f = obj(p.features);
    c.features = { title: str(f.title, LIM.name) || "چرا ما؟", items: arr(f.items, LIM.features).map(function (x, i) {
      x = obj(x);
      var ic = str(x.icon, 4);
      return { icon: ic && !/[A-Za-z0-9<>]/.test(ic) ? ic : T.icons[i % T.icons.length], title: str(x.title, LIM.name), text: str(x.text, LIM.short) };
    }).filter(function (x) { return x.title; }) };

    var l = obj(p.list);
    c.list = { title: str(l.title, LIM.name) || T.listTitle, sub: str(l.sub, LIM.short), items: arr(l.items, LIM.items).map(function (x) {
      x = obj(x);
      return { name: str(x.name, LIM.name), desc: str(x.desc, LIM.short), price: str(x.price, LIM.price), badge: str(x.badge, 16) };
    }).filter(function (x) { return x.name; }) };

    c.stats = arr(p.stats, LIM.stats).map(function (x) { x = obj(x); return { v: str(x.v, 14), l: str(x.l, 30) }; }).filter(function (x) { return x.v && x.l; });
    c.testimonials = { title: "نظر مشتریان", items: arr(p.testimonials, LIM.tests).map(function (x) { x = obj(x); return { name: str(x.name, 40), role: str(x.role, 40), text: str(x.text, LIM.short * 2) }; }).filter(function (x) { return x.name && x.text; }) };
    c.faq = arr(p.faq, LIM.faq).map(function (x) { x = obj(x); return { q: str(x.q, LIM.short), a: str(x.a, LIM.text) }; }).filter(function (x) { return x.q && x.a; });

    var hr = obj(p.hours);
    c.hours = { title: str(hr.title, LIM.name) || "ساعات کاری", rows: arr(hr.rows, LIM.rows).map(function (x) { x = obj(x); return { d: str(x.d, 30), t: str(x.t, 40) }; }).filter(function (x) { return x.d && x.t; }) };

    var ev = obj(p.event);
    c.event = { date: str(ev.date, 40), time: str(ev.time, 30), place: str(ev.place, LIM.short), note: str(ev.note, LIM.short) };

    var ct = obj(p.contact), ph = digits(ct.phone).replace(/[^0-9+]/g, "").slice(0, 16), wa = digits(ct.whatsapp).replace(/[^0-9]/g, "").slice(0, 15);
    var em = str(ct.email, 80), tg = str(ct.telegram, 40).replace(/^@/, "").replace(/^https?:\/\/t\.me\//i, "");
    c.contact = {
      phone: ph.length >= 5 ? ph : "", whatsapp: wa.length >= 8 ? wa : "",
      email: /^[^\s@<>"']+@[^\s@<>"']+\.[A-Za-z]{2,}$/.test(em) ? em : "",
      telegram: /^[A-Za-z0-9_]{4,32}$/.test(tg) ? tg : "", address: str(ct.address, LIM.short)
    };
    var g = obj(p.gallery);
    c.gallery = { title: str(g.title, LIM.name) || "گالری", items: arr(g.items, LIM.gal).map(function (x) { x = obj(x); return { emoji: emo(x.emoji, "🖼️"), caption: str(x.caption, 40) }; }) };

    var th = obj(p.theme);
    c.theme = {
      font: has({ sans: 1, serif: 1, mixed: 1 }, th.font) ? th.font : "sans",
      radius: typeof th.radius === "number" && isFinite(th.radius) ? Math.max(0, Math.min(32, Math.round(th.radius))) : null,
      hero: has({ gradient: 1, plain: 1, split: 1 }, th.hero) ? th.hero : "gradient",
      accent: hexOk(th.accent),
      space: has({ compact: 1, normal: 1, airy: 1 }, th.space) ? th.space : "normal"
    };
    var seen = {};
    c.order = arr(p.order, 14).filter(function (k) { if (!has(KEYS, k) || k === "hero" || seen[k]) return false; seen[k] = 1; return true; });
    c.hide = arr(p.hide, 12).filter(function (k) { return has(KEYS, k) && k !== "hero"; });
    c.blocks = arr(p.blocks, LIM.blocks).map(normBlock).filter(Boolean);
    c.footer = str(p.footer, LIM.short);
    return c;
  }

  /* ---------- CSS ---------- */
  function css(c) { return cssBase(c) + cssV2(c); }
  function cssBase(c) {
    var k = hsl(c.color), d = c.dark;
    var v = d ? {
      bg: hs(k.h, 22, 8), sf: hs(k.h, 18, 13), sf2: hs(k.h, 18, 17), ink: "#f4efe8", mut: hs(k.h, 10, 70), ln: hs(k.h, 18, 24),
      p: hs(k.h, Math.max(k.s, 45), Math.max(k.l, 58)), pd: hs(k.h, Math.max(k.s, 45), 45), pl: hs(k.h, 20, 15), onp: "#161210"
    } : {
      bg: "#ffffff", sf: hs(k.h, 40, 97), sf2: hs(k.h, 35, 94), ink: hs(k.h, 25, 14), mut: hs(k.h, 10, 38), ln: hs(k.h, 25, 88),
      p: c.color, pd: hs(k.h, k.s, Math.max(k.l - 14, 14)), pl: hs(k.h, Math.min(k.s, 70), 95), onp: k.l > 68 ? "#1b1b1b" : "#ffffff"
    };
    var radius = { soft: 22, modern: 12, elegant: 4, bold: 2 }[c.look];
    return ":root{--bg:" + v.bg + ";--sf:" + v.sf + ";--sf2:" + v.sf2 + ";--ink:" + v.ink + ";--mut:" + v.mut + ";--ln:" + v.ln + ";--p:" + v.p + ";--pd:" + v.pd + ";--pl:" + v.pl + ";--onp:" + v.onp + ";--r:" + radius + "px;color-scheme:" + (d ? "dark" : "light") + "}" +
"*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth}" +
"body{font-family:Vazirmatn,'Vazir','IRANSans',Tahoma,'Segoe UI','Noto Sans Arabic','Noto Naskh Arabic',system-ui,sans-serif;background:var(--bg);color:var(--ink);line-height:1.9;font-size:16px;-webkit-text-size-adjust:100%}" +
"a{color:inherit;text-decoration:none}img,svg{max-width:100%}" +
".wrap{width:100%;max-width:1040px;margin:0 auto;padding:0 20px}" +
"nav{position:sticky;top:0;z-index:20;background:var(--bg);border-bottom:1px solid var(--ln);backdrop-filter:blur(8px)}" +
"nav .wrap{display:flex;align-items:center;gap:16px;height:58px}" +
".logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:17px;white-space:nowrap}" +
".logo i{display:grid;place-items:center;width:34px;height:34px;border-radius:calc(var(--r)*.6);background:var(--p);color:var(--onp);font-style:normal;font-weight:800}" +
".links{display:flex;gap:4px;overflow-x:auto;margin-inline-start:auto;scrollbar-width:none}.links::-webkit-scrollbar{display:none}" +
".links a{padding:6px 12px;border-radius:99px;font-size:14px;color:var(--mut);white-space:nowrap}.links a:hover{background:var(--sf2);color:var(--ink)}" +
".hero{position:relative;overflow:hidden;padding:64px 0 72px;background:linear-gradient(150deg,var(--p),var(--pd));color:var(--onp);text-align:center}" +
".hero:before,.hero:after{content:'';position:absolute;border-radius:50%;background:rgba(255,255,255,.1)}" +
".hero:before{width:340px;height:340px;top:-120px;inset-inline-start:-90px}.hero:after{width:220px;height:220px;bottom:-90px;inset-inline-end:-50px}" +
".hero .wrap{position:relative;z-index:1;animation:up .7s ease both}" +
".hero h1{font-size:clamp(28px,6.4vw,50px);line-height:1.5;font-weight:900;margin-bottom:14px}" +
".hero p{max-width:620px;margin:0 auto 26px;font-size:clamp(15px,2.6vw,18px);opacity:.92}" +
".btns{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}" +
".btn{display:inline-block;padding:13px 28px;border-radius:var(--r);font-weight:700;font-size:16px;background:var(--onp);color:var(--pd);box-shadow:0 8px 22px rgba(0,0,0,.18);transition:transform .2s}" +
".btn:hover{transform:translateY(-2px)}.btn.o{background:transparent;color:inherit;box-shadow:none;border:2px solid currentColor}" +
"section{padding:60px 0}section:nth-of-type(even){background:var(--sf)}" +
"h2{font-size:clamp(22px,4.4vw,32px);font-weight:900;margin-bottom:8px;text-align:center}" +
".sub{text-align:center;color:var(--mut);margin-bottom:34px;max-width:560px;margin-inline:auto}h2+.grid,h2+.about,h2+.menu,h2+.faq,h2+.rows,h2+.stats{margin-top:30px}" +
".about{max-width:720px;margin-inline:auto;text-align:center;font-size:17px;color:var(--mut)}" +
".pts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:22px}.pts span{padding:7px 16px;border-radius:99px;background:var(--pl);border:1px solid var(--ln);font-size:14px;color:var(--ink)}" +
".grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px}" +
".card{background:var(--bg);border:1px solid var(--ln);border-radius:var(--r);padding:26px 22px;transition:transform .25s,box-shadow .25s}.card:hover{transform:translateY(-4px);box-shadow:0 14px 30px rgba(0,0,0,.08)}" +
"section:nth-of-type(even) .card{background:var(--bg)}" +
".ic{display:grid;place-items:center;width:52px;height:52px;border-radius:calc(var(--r)*.8);background:var(--pl);font-size:26px;margin-bottom:14px}" +
".card h3{font-size:18px;margin-bottom:6px}.card p{color:var(--mut);font-size:15px}" +
".menu{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}" +
".it{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;background:var(--bg);border:1px solid var(--ln);border-radius:var(--r);padding:18px 20px}" +
".it b{display:block;font-size:17px}.it small{display:block;color:var(--mut);font-size:14px;margin-top:2px}" +
".pr{white-space:nowrap;font-weight:800;color:var(--pd);background:var(--pl);padding:4px 12px;border-radius:99px;font-size:14px}" +
".bd{display:inline-block;background:var(--p);color:var(--onp);font-size:11px;padding:1px 9px;border-radius:99px;margin-inline-start:8px;vertical-align:middle}" +
".stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:18px;text-align:center}.stats b{display:block;font-size:clamp(28px,6vw,42px);color:var(--p);font-weight:900;line-height:1.3}.stats span{color:var(--mut);font-size:14px}" +
".q{font-size:15px;color:var(--ink)}.who{margin-top:14px;font-weight:700;font-size:14px}.who small{display:block;color:var(--mut);font-weight:400}.qm{font-size:36px;color:var(--p);line-height:1;margin-bottom:6px;font-family:Georgia,serif}" +
".faq{max-width:720px;margin-inline:auto;display:grid;gap:10px}" +
"details{background:var(--bg);border:1px solid var(--ln);border-radius:var(--r);padding:14px 20px}summary{cursor:pointer;font-weight:700;list-style:none;display:flex;justify-content:space-between;gap:12px}summary::-webkit-details-marker{display:none}summary:after{content:'+';color:var(--p);font-size:22px;line-height:1}details[open] summary:after{content:'−'}details p{margin-top:10px;color:var(--mut);font-size:15px}" +
".rows{max-width:460px;margin-inline:auto;background:var(--bg);border:1px solid var(--ln);border-radius:var(--r);overflow:hidden}.rows div{display:flex;justify-content:space-between;gap:12px;padding:13px 20px;border-bottom:1px solid var(--ln)}.rows div:last-child{border:0}.rows span{color:var(--mut)}" +
".ev{max-width:560px;margin-inline:auto;text-align:center;background:var(--bg);border:1px solid var(--ln);border-radius:var(--r);padding:32px 24px}.ev div{padding:10px 0;font-size:18px}.ev div+div{border-top:1px dashed var(--ln)}.ev small{display:block;color:var(--mut);font-size:13px}" +
".ct{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}.ct a,.ct div{display:flex;align-items:center;gap:8px;background:var(--bg);border:1px solid var(--ln);border-radius:var(--r);padding:13px 20px;font-weight:600}.ct a:hover{border-color:var(--p);color:var(--pd)}" +
"footer{padding:30px 0;text-align:center;color:var(--mut);font-size:14px;border-top:1px solid var(--ln)}footer a{color:var(--pd);font-weight:700}" +
".elegant h1,.elegant h2{letter-spacing:.01em}.elegant .hero{background:radial-gradient(circle at 50% 0,var(--pd),var(--bg) 78%);color:var(--ink)}.elegant .hero:before,.elegant .hero:after{background:transparent;border:1px solid var(--ln)}.elegant .btn{background:var(--p);color:var(--onp)}.elegant .btn.o{background:transparent;color:var(--ink)}" +
".bold h1,.bold h2{font-weight:900}.bold .hero{text-align:start;padding:76px 0 84px}.bold .hero p,.bold .btns{margin-inline:0;justify-content:flex-start}.bold .card,.bold .it{border-width:2px}.bold h2{text-align:start}.bold .sub{text-align:start;margin-inline:0}" +
".modern .hero{background:linear-gradient(120deg,var(--pd),var(--p))}" +
"@keyframes up{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}" +
"@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}" +
"@media(max-width:560px){section{padding:44px 0}.hero{padding:48px 0 56px}.menu{grid-template-columns:1fr}.bold .hero{text-align:center}.bold .hero p,.bold .btns{margin-inline:auto;justify-content:center}.logo span{max-width:46vw;overflow:hidden;text-overflow:ellipsis}}";
  }


  /* ---------- CSS نسخهٔ ۲: تم + بلوک‌ها ---------- */
  var SERIF = "Amiri,'Noto Naskh Arabic','Droid Arabic Naskh','Times New Roman',serif";
  function cssV2(c) {
    var t = c.theme, k = hsl(c.color), o = "";
    var acc = t.accent, ak = acc ? hsl(acc) : null;
    o += ":root{--ac:" + (acc || "var(--p)") + ";--onac:" + (acc ? (ak.l > 68 ? "#1b1b1b" : "#ffffff") : "var(--onp)") + (t.radius !== null ? ";--r:" + t.radius + "px" : "") + "}";
    if (t.font === "serif") o += "body{font-family:" + SERIF + ";font-size:17px}";
    if (t.font === "mixed") o += "h1,h2,h3,.logo{font-family:" + SERIF + "}";
    if (t.space === "compact") o += "section{padding:40px 0}.hero{padding:48px 0 54px}@media(max-width:560px){section{padding:32px 0}}";
    if (t.space === "airy") o += "section{padding:88px 0}.hero{padding:84px 0 92px}@media(max-width:560px){section{padding:56px 0}.hero{padding:60px 0 68px}}";
    o += ".stats b,.qm{color:var(--ac)}summary:after{color:var(--ac)}";
    o += ".steps,.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px}" +
      ".step{background:var(--bg);border:1px solid var(--ln);border-radius:var(--r);padding:24px 22px}.step .n{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--ac);color:var(--onac);font-weight:800;margin-bottom:12px}.step h3{font-size:18px;margin-bottom:6px}.step p{color:var(--mut);font-size:15px}" +
      ".tl{max-width:640px;margin:0 auto;padding-inline-start:28px;border-inline-start:2px solid var(--ln)}.tl .e{position:relative;padding-bottom:26px}.tl .e:last-child{padding-bottom:0}.tl .e:before{content:'';position:absolute;inset-inline-start:-36px;top:7px;width:14px;height:14px;border-radius:50%;background:var(--ac);border:3px solid var(--pl)}.tl small{color:var(--ac);font-weight:700;font-size:13px}.tl h3{font-size:18px}.tl p{color:var(--mut);font-size:15px}" +
      ".plan{position:relative;background:var(--bg);border:1px solid var(--ln);border-radius:var(--r);padding:28px 22px;display:flex;flex-direction:column;gap:12px;text-align:center}.plan.f{border:2px solid var(--ac);box-shadow:0 14px 30px rgba(0,0,0,.1)}.plan h3{font-size:19px}.plan .amt b{display:block;font-size:30px;font-weight:900;color:var(--ac);line-height:1.4}.plan .amt small{color:var(--mut)}.plan ul{list-style:none;text-align:start;display:grid;gap:8px;color:var(--mut);font-size:15px}.plan li:before{content:'✓';color:var(--ac);font-weight:800;margin-inline-end:8px}.plan .btn{background:var(--p);color:var(--onp);box-shadow:none;text-align:center;margin-top:auto}.plan .bd{position:absolute;top:-11px;left:0;right:0;margin:0 auto;width:max-content}" +
      ".bk{display:grid;grid-template-columns:1.1fr .9fr;gap:36px;align-items:center}.bk h2{text-align:start}.bk p{color:var(--mut);font-size:17px}.bk .pts{justify-content:flex-start}.bk .art{aspect-ratio:1;max-height:300px;width:100%;border-radius:calc(var(--r)*1.4);background:linear-gradient(150deg,var(--p),var(--pd));color:var(--onp);display:grid;place-items:center;font-size:88px}.bk.rev .art{order:-1}" +
      ".bq{max-width:680px;margin:0 auto;text-align:center}.bq p{font-size:clamp(19px,3.6vw,26px);line-height:1.9;font-weight:700}.bq p:before{content:'“';display:block;font-size:54px;line-height:1;color:var(--ac);font-family:Georgia,serif}.bq cite{display:block;margin-top:14px;color:var(--mut);font-style:normal;font-size:15px}" +
      "section.cta,section.cta:nth-of-type(even){background:linear-gradient(150deg,var(--p),var(--pd));color:var(--onp);text-align:center}.cta h2{margin-bottom:10px}.cta p{max-width:560px;margin:0 auto 22px;opacity:.92}" +
      ".tw{overflow-x:auto;border:1px solid var(--ln);border-radius:var(--r);background:var(--bg)}.tw table{width:100%;border-collapse:collapse;min-width:420px}.tw th,.tw td{padding:12px 16px;text-align:start;border-bottom:1px solid var(--ln);font-size:15px}.tw th{background:var(--pl);font-weight:800}.tw tr:last-child td{border:0}" +
      ".gal{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px}.g{border-radius:var(--r);aspect-ratio:4/3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:12px;text-align:center;color:var(--ink);font-size:14px;font-weight:700}.g span{font-size:42px;line-height:1}";
    for (var i = 0; i < 8; i++) {
      var hh = (k.h + i * 37) % 360;
      o += ".g" + i + "{background:linear-gradient(145deg," + (c.dark ? hs(hh, 40, 26) + "," + hs(hh + 30, 45, 18) : hs(hh, 60, 86) + "," + hs(hh + 30, 65, 76)) + ")}";
    }
    o += ".h-plain{background:var(--sf)!important;color:var(--ink)!important;border-bottom:1px solid var(--ln)}.h-plain:before,.h-plain:after{display:none}.h-plain .btn{background:var(--p);color:var(--onp);box-shadow:none}.h-plain .btn.o{background:transparent;color:var(--ink)}" +
      ".h-split .hsplit{display:grid;grid-template-columns:1.25fr .75fr;gap:32px;align-items:center;text-align:start}.h-split p,.h-split .btns{margin-inline:0;justify-content:flex-start}.h-split .hart{font-size:110px;text-align:center;line-height:1;filter:drop-shadow(0 12px 24px rgba(0,0,0,.25))}" +
      "@media(max-width:700px){.bk{grid-template-columns:1fr}.bk .art{max-height:190px;font-size:64px}.bk.rev .art{order:0}.h-split .hsplit{grid-template-columns:1fr;text-align:center}.h-split p,.h-split .btns{margin-inline:auto;justify-content:center}.h-split .hart{font-size:72px;order:-1}}";
    return o;
  }

  /* ---------- ساخت بخش‌ها ---------- */
  var IDS = { about: "about", features: "features", list: "list", gallery: "gallery", stats: "stats", testimonials: "reviews", faq: "faq", hours: "hours", event: "event", contact: "contact" };

  function build(c) {
    var T = TEMPLATES[c.template], secs = [], nav = [], S = {};

    S.hero = function () {
      var to = "#" + (T.ctaTo === "event" ? "event" : T.ctaTo);
      var present = (T.ctaTo === "list" && c.list.items.length) || (T.ctaTo === "contact" && hasContact(c)) || (T.ctaTo === "event" && hasEvent(c));
      var b = present ? '<a class="btn" href="' + to + '">' + esc(c.hero.cta) + "</a>" : "";
      if (c.hero.cta2 && hasContact(c) && T.ctaTo !== "contact") b += '<a class="btn o" href="#contact">' + esc(c.hero.cta2) + "</a>";
      var inner = "<h1>" + esc(c.hero.title) + "</h1>" + (c.hero.subtitle ? "<p>" + esc(c.hero.subtitle) + "</p>" : "") + (b ? '<div class="btns">' + b + "</div>" : "");
      if (c.theme.hero === "split") inner = '<div class="hsplit"><div>' + inner + '</div><div class="hart" aria-hidden="true">' + esc(c.hero.emoji || T.icons[0]) + "</div></div>";
      return '<header class="hero h-' + c.theme.hero + '"><div class="wrap">' + inner + "</div></header>";
    };
    S.about = function () {
      if (!c.about.text) return "";
      return sec("about", c.about.title, "", '<div class="about"><p>' + esc(c.about.text) + "</p>" + (c.about.points.length ? '<div class="pts">' + c.about.points.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>" : "") + "</div>");
    };
    S.features = function () {
      var it = c.features.items; if (!it.length) return "";
      return sec("features", c.features.title, "", '<div class="grid">' + it.map(function (x) { return '<div class="card"><div class="ic">' + esc(x.icon) + "</div><h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div>"; }).join("") + "</div>");
    };
    S.list = function () {
      var it = c.list.items; if (!it.length) return "";
      return sec("list", c.list.title, c.list.sub, '<div class="menu">' + it.map(function (x) { return '<div class="it"><div><b>' + esc(x.name) + (x.badge ? '<span class="bd">' + esc(x.badge) + "</span>" : "") + "</b>" + (x.desc ? "<small>" + esc(x.desc) + "</small>" : "") + "</div>" + (x.price ? '<span class="pr">' + esc(x.price) + "</span>" : "") + "</div>"; }).join("") + "</div>");
    };
    S.stats = function () {
      if (!c.stats.length) return "";
      return sec("stats", "", "", '<div class="stats">' + c.stats.map(function (x) { return "<div><b>" + esc(x.v) + "</b><span>" + esc(x.l) + "</span></div>"; }).join("") + "</div>", true);
    };
    S.testimonials = function () {
      var it = c.testimonials.items; if (!it.length) return "";
      return sec("reviews", c.testimonials.title, "", '<div class="grid">' + it.map(function (x) { return '<div class="card"><div class="qm">“</div><p class="q">' + esc(x.text) + '</p><div class="who">' + esc(x.name) + (x.role ? "<small>" + esc(x.role) + "</small>" : "") + "</div></div>"; }).join("") + "</div>");
    };
    S.faq = function () {
      if (!c.faq.length) return "";
      return sec("faq", "سؤالات متداول", "", '<div class="faq">' + c.faq.map(function (x) { return "<details><summary>" + esc(x.q) + "</summary><p>" + esc(x.a) + "</p></details>"; }).join("") + "</div>");
    };
    S.hours = function () {
      if (!c.hours.rows.length) return "";
      return sec("hours", c.hours.title, "", '<div class="rows">' + c.hours.rows.map(function (x) { return "<div><b>" + esc(x.d) + "</b><span>" + esc(x.t) + "</span></div>"; }).join("") + "</div>");
    };
    S.event = function () {
      if (!hasEvent(c)) return "";
      var e = c.event, r = [["📅", "تاریخ", e.date], ["🕒", "ساعت", e.time], ["📍", "مکان", e.place]].filter(function (x) { return x[2]; });
      return sec("event", "زمان و مکان", e.note, '<div class="ev">' + r.map(function (x) { return "<div>" + x[0] + " <small>" + x[1] + "</small>" + esc(x[2]) + "</div>"; }).join("") + "</div>");
    };
    S.contact = function () {
      if (!hasContact(c)) return "";
      var k = c.contact, l = [];
      if (k.phone) l.push('<a href="tel:' + esc(k.phone) + '">📞 <span dir="ltr">' + esc(k.phone) + "</span></a>");
      if (k.whatsapp) l.push('<a href="https://wa.me/' + esc(k.whatsapp) + '" rel="noopener">💬 واتساپ</a>');
      if (k.telegram) l.push('<a href="https://t.me/' + esc(k.telegram) + '" rel="noopener">✈️ تلگرام</a>');
      if (k.email) l.push('<a href="mailto:' + esc(k.email) + '">✉️ <span dir="ltr">' + esc(k.email) + "</span></a>");
      if (k.address) l.push("<div>📍 " + esc(k.address) + "</div>");
      return sec("contact", T.contactTitle || "تماس با ما", "", '<div class="ct">' + l.join("") + "</div>");
    };
    S.gallery = function () {
      var it = c.gallery.items; if (!it.length) return "";
      return sec("gallery", c.gallery.title, "", '<div class="gal">' + it.map(function (x, i) { return '<figure class="g g' + (i % 8) + '"><span>' + esc(x.emoji) + "</span>" + (x.caption ? "<figcaption>" + esc(x.caption) + "</figcaption>" : "") + "</figure>"; }).join("") + "</div>");
    };

    /* بلوک‌های آزاد */
    var B = {};
    B.text = function (b, id) { return sec(id, b.title, b.sub, '<div class="about">' + (b.text ? "<p>" + esc(b.text) + "</p>" : "") + "</div>"); };
    B.cards = function (b, id) { return sec(id, b.title, b.sub, '<div class="grid">' + b.items.map(function (x) { return '<div class="card"><div class="ic">' + esc(x.icon) + "</div><h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div>"; }).join("") + "</div>"); };
    B.steps = function (b, id) { return sec(id, b.title, b.sub, '<div class="steps">' + b.items.map(function (x, i) { return '<div class="step"><b class="n">' + fa(i + 1) + "</b><h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div>"; }).join("") + "</div>"); };
    B.timeline = function (b, id) { return sec(id, b.title, b.sub, '<div class="tl">' + b.items.map(function (x) { return '<div class="e">' + (x.when ? "<small>" + esc(x.when) + "</small>" : "") + "<h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div>"; }).join("") + "</div>"); };
    B.pricing = function (b, id) {
      var btn = hasContact(c) ? '<a class="btn" href="#contact">انتخاب این پلن</a>' : "";
      return sec(id, b.title, b.sub, '<div class="plans">' + b.plans.map(function (x) {
        return '<div class="plan' + (x.featured ? " f" : "") + '">' + (x.featured ? '<span class="bd">پیشنهادی</span>' : "") + "<h3>" + esc(x.name) + "</h3>" + (x.price ? '<div class="amt"><b>' + esc(x.price) + "</b>" + (x.period ? "<small>" + esc(x.period) + "</small>" : "") + "</div>" : "") +
          (x.points.length ? "<ul>" + x.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>" : "") + btn + "</div>";
      }).join("") + "</div>");
    };
    B.split = function (b, id) {
      return sec(id, "", "", '<div class="bk' + (b.side === "end" ? " rev" : "") + '"><div>' + (b.title ? "<h2>" + esc(b.title) + "</h2>" : "") + (b.text ? "<p>" + esc(b.text) + "</p>" : "") +
        (b.points.length ? '<div class="pts">' + b.points.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>" : "") + '</div><div class="art" aria-hidden="true">' + esc(b.emoji) + "</div></div>", true);
    };
    B.quote = function (b, id) { return sec(id, "", "", '<blockquote class="bq"><p>' + esc(b.text) + "</p>" + (b.name ? "<cite>" + esc(b.name) + "</cite>" : "") + "</blockquote>", true); };
    B.gallery = function (b, id) { return sec(id, b.title, b.sub, '<div class="gal">' + b.items.map(function (x, i) { return '<figure class="g g' + (i % 8) + '"><span>' + esc(x.emoji) + "</span>" + (x.caption ? "<figcaption>" + esc(x.caption) + "</figcaption>" : "") + "</figure>"; }).join("") + "</div>"); };
    B.cta = function (b, id) {
      var to = b.to === "list" ? (c.list.items.length ? "#list" : "") : b.to === "top" ? "#" : (hasContact(c) ? "#contact" : "");
      return sec(id, "", "", "<h2>" + esc(b.title) + "</h2>" + (b.text ? "<p>" + esc(b.text) + "</p>" : "") + (to && b.button ? '<a class="btn" href="' + to + '">' + esc(b.button) + "</a>" : ""), true, "cta");
    };
    B.table = function (b, id) {
      return sec(id, b.title, b.sub, '<div class="tw"><table><thead><tr>' + b.cols.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        b.rows.map(function (r) { return "<tr>" + b.cols.map(function (_, i) { return "<td>" + esc(r[i] || "") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>");
    };

    function sec(id, title, sub, body, bare, cls) {
      nav.push([id, title]);
      return '<section id="' + id + '"' + (cls ? ' class="' + cls + '"' : "") + '><div class="wrap">' + (title && !bare ? "<h2>" + esc(title) + "</h2>" : "") + (sub ? '<p class="sub">' + esc(sub) + "</p>" : "") + body + "</div></section>";
    }
    var base = (c.order.length ? ["hero"].concat(c.order) : T.order.slice()).filter(function (k, i, a) { return (k === "hero" || c.hide.indexOf(k) < 0) && a.indexOf(k) === i; });
    var placed = Object.create(null), loose = [];
    c.blocks.forEach(function (b, i) { if (b.at && base.indexOf(b.at) >= 0) (placed[b.at] = placed[b.at] || []).push(i); else loose.push(i); });
    function blk(i) { var b = c.blocks[i], f = B[b.type], h = f ? f(b, "b" + (i + 1)) : ""; if (h) secs.push(h); }
    base.forEach(function (k) {
      if (k === "contact") { loose.forEach(function (i) { blk(i); }); loose = []; }
      var f = S[k]; if (f) { var h = f(); if (h) secs.push(h); }
      (placed[k] || []).forEach(function (i) { blk(i); });
    });
    loose.forEach(function (i) { blk(i); });
    return { secs: secs, nav: nav.filter(function (n) { return n[1]; }) };
  }
  function hasContact(c) { var k = c.contact; return !!(k.phone || k.whatsapp || k.email || k.telegram || k.address); }
  function hasEvent(c) { return !!(c.event.date || c.event.time || c.event.place); }

  /* ---------- خروجی نهایی ---------- */
  function render(raw) {
    var c = normalize(raw), b = build(c), hero = b.secs[0] && b.secs[0].indexOf("<header") === 0 ? b.secs.shift() : "";
    var links = b.nav.slice(0, 8).map(function (n) { return '<a href="#' + n[0] + '">' + esc(n[1].length > 16 ? n[1].slice(0, 15) + "…" : n[1]) + "</a>"; }).join("");
    var credit = c.credit ? ' · ساخته‌شده با <a href="https://suvreno.ir" rel="noopener">سوورنو</a>' : "";
    var html = '<!DOCTYPE html>\n<html lang="fa" dir="rtl">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="theme-color" content="' + esc(c.color) + '">\n' +
      (c.tagline ? '<meta name="description" content="' + esc(c.tagline) + '">\n' : "") +
      "<title>" + esc(c.brand + (c.tagline ? " | " + c.tagline : "")) + "</title>\n<style>" + css(c) + '</style>\n</head>\n<body class="' + c.look + '">\n' +
      '<nav><div class="wrap"><a class="logo" href="#"><i>' + esc(Array.from(c.brand)[0] || "س") + "</i><span>" + esc(c.brand) + '</span></a><div class="links">' + links + "</div></div></nav>\n" +
      hero + "\n<main>" + b.secs.join("\n") + "</main>\n" +
      "<footer><div class=\"wrap\">" + (c.footer ? esc(c.footer) + "<br>" : "") + "© " + esc(c.brand) + credit + "</div></footer>\n</body>\n</html>";
    if (html.length > LIM.maxHtml) throw new Error("SITE_TOO_BIG");
    return html;
  }

  /* ---------- اصلاح با جمله: مدل فقط فهرست تغییر می‌دهد ---------- */
  var TOP = { theme: 1, blocks: 1, order: 1, hide: 1, gallery: 1, template: 1, look: 1, color: 1, dark: 1, brand: 1, tagline: 1, credit: 1, hero: 1, about: 1, features: 1, list: 1, stats: 1, testimonials: 1, faq: 1, hours: 1, event: 1, contact: 1, footer: 1 };
  function applyPatch(plan, ops) {
    var p = JSON.parse(JSON.stringify(normalize(plan))), n = 0;
    arr(ops, LIM.patchOps).forEach(function (o) {
      o = obj(o);
      var path = typeof o.path === "string" ? o.path.split(".") : [];
      if (!path.length || path.length > 5 || !TOP[path[0]] || path.some(function (s) { return s === "__proto__" || s === "constructor" || s === "prototype" || !/^[A-Za-z0-9_]+$/.test(s); })) return;
      var cur = p, i;
      for (i = 0; i < path.length - 1; i++) { cur = cur[path[i]]; if (cur === null || typeof cur !== "object") return; }
      var last = path[path.length - 1];
      if (o.op === "set") { cur[last] = o.value; n++; }
      else if (o.op === "add" && Array.isArray(cur[last])) { cur[last].push(o.value); n++; }
      else if (o.op === "remove") { if (Array.isArray(cur)) { if (/^\d+$/.test(last) && +last < cur.length) { cur.splice(+last, 1); n++; } } else if (last in cur) { cur[last] = Array.isArray(cur[last]) ? [] : ""; n++; } }
    });
    return { plan: normalize(p), applied: n };
  }

  /* ---------- پرامپت مدل (سمت Worker) ---------- */
  var SCHEMA = '{"template":"cafe|shop|clinic|portfolio|business|landing|invite","look":"soft|modern|elegant|bold","color":"#rrggbb","dark":false,' +
    '"theme":{"font":"sans|serif|mixed","radius":0-32,"hero":"gradient|plain|split","accent":"#rrggbb","space":"compact|normal|airy"},' +
    '"brand":"","tagline":"","hero":{"title":"","subtitle":"","cta":"","cta2":"","emoji":""},"about":{"title":"","text":"","points":[""]},' +
    '"features":{"title":"","items":[{"icon":"emoji","title":"","text":""}]},"list":{"title":"","sub":"","items":[{"name":"","desc":"","price":"","badge":""}]},' +
    '"gallery":{"title":"","items":[{"emoji":"","caption":""}]},"stats":[{"v":"","l":""}],"testimonials":[{"name":"","role":"","text":""}],"faq":[{"q":"","a":""}],' +
    '"hours":{"title":"","rows":[{"d":"","t":""}]},"event":{"date":"","time":"","place":"","note":""},"contact":{"phone":"","whatsapp":"","telegram":"","email":"","address":""},' +
    '"order":["about","features","list","..."],"hide":["faq"],' +
    '"blocks":[{"type":"text|cards|steps|timeline|pricing|split|quote|gallery|cta|table","at":"after which section (optional)","title":"","sub":"","text":"",' +
    '"items":[{"icon":"","title":"","text":"","when":"","emoji":"","caption":""}],"plans":[{"name":"","price":"","period":"","points":[""],"featured":false}],' +
    '"points":[""],"emoji":"","side":"start|end","name":"","button":"","to":"contact|list|top","cols":[""],"rows":[[""]]}],"footer":""}';
  var SYSTEM_BUILD = "You design content for a Persian website. Output ONLY one JSON object, no markdown, no explanation. Schema (omit what is not needed; arrays hold 3-8 items):\n" + SCHEMA +
    "\nRules: write natural, vivid, specific Persian copy for THIS business (not generic). Pick the best template, a look that fits the mood, and a color that fits the brand (dark=true only for elegant/luxury/night moods). Hero title short and strong; subtitle 1-2 sentences. Give realistic sample items with prices in Toman (e.g. \"۱۲۰٬۰۰۰ تومان\"). Testimonials are samples. " +
    "If the request does not fit a template well, still choose the closest one, then use \"blocks\" for what is missing (pricing plans, steps, timeline, comparison table, split text+emoji, quote, call-to-action, emoji gallery), and \"order\"/\"hide\" to rearrange or drop sections; use \"theme\" to give the site its own character (font serif for traditional/literary, hero split for product/personal, space airy for luxury). Use at most 4-5 blocks, each with real content. " +
    "NEVER invent phone numbers, emails, addresses or social handles: fill contact fields ONLY if the user wrote them; otherwise leave them out. No HTML, no links, no English unless the brand is English.";
  var SYSTEM_PATCH = "You edit a Persian website plan. Input: the current plan JSON and the user's change request. Output ONLY a JSON array of at most 14 operations: {\"op\":\"set\",\"path\":\"hero.title\",\"value\":\"...\"} | {\"op\":\"add\",\"path\":\"list.items\",\"value\":{...}} | {\"op\":\"remove\",\"path\":\"list.items.2\"}. " +
    "Paths use dots and array indexes (max 5 levels), e.g. theme.font, theme.accent, color, blocks.0.title, blocks (add a whole block object), order, hide. Change only what the user asked. Persian copy. Never invent contact details the user did not give.";

  /* ---------- طراحی آزاد (فقط Reason/Max): HTML تولیدی مدل، پاک‌سازی‌شده و داخل CSP ---------- */
  var SYSTEM_CUSTOM = "You are a senior web designer. Build a complete, beautiful, mobile-first Persian (RTL) one-page website for the user's request. Output ONLY an HTML fragment: one <style> block followed by the page content (header/sections/footer). No <html>/<head>/<body> tags, no markdown, no explanation.\n" +
    "Hard rules: NO JavaScript, NO external resources of any kind (no images by URL, no web fonts, no CDN, no iframes, no forms posting anywhere). Use system fonts (font-family: Vazirmatn, Tahoma, 'Noto Sans Arabic', system-ui, sans-serif), CSS gradients, emoji and small inline SVG for visuals. Total under 30000 characters.\n" +
    "Design: clear visual hierarchy, strong hero, generous spacing, a coherent palette with good contrast (also readable on phones), max-width container ~1040px, responsive CSS grid/flex with auto-fit/minmax, 8-16px rounded cards, subtle shadows, sticky simple navigation with anchor links, sections with ids. Vivid, specific Persian copy for THIS business; sample prices in Toman. NEVER invent phone numbers, emails, addresses or social handles unless the user wrote them (use a neutral 'تماس بگیرید' section instead).";

  var CT = {}; ("div span p a h1 h2 h3 h4 h5 h6 ul ol li img section header footer nav main article aside figure figcaption blockquote cite table thead tbody tfoot tr th td caption br hr strong em b i u s small mark details summary svg g path circle rect line polyline polygon ellipse defs lineargradient radialgradient stop").split(" ").forEach(function (t) { CT[t] = 1; });
  var VOID = { br: 1, hr: 1, img: 1, path: 1, circle: 1, rect: 1, line: 1, polyline: 1, polygon: 1, ellipse: 1, stop: 1 };
  var AT = {}; ("class id dir lang title alt width height colspan rowspan open role style href src viewbox d fill stroke stroke-width stroke-linecap stroke-linejoin cx cy r rx ry x y x1 y1 x2 y2 points transform opacity fill-opacity stroke-opacity offset stop-color stop-opacity gradientunits gradienttransform preserveaspectratio fill-rule clip-rule").split(" ").forEach(function (t) { AT[t] = 1; });
  var ATC = { viewbox: "viewBox", gradientunits: "gradientUnits", gradienttransform: "gradientTransform", preserveaspectratio: "preserveAspectRatio" };

  function decodeEnt(v) {
    return String(v).replace(/&#x([0-9a-f]+);?/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16) || 32); })
      .replace(/&#(\d+);?/g, function (_, d) { return String.fromCharCode(+d || 32); })
      .replace(/&(colon|tab|newline|lpar|rpar);?/gi, function (_, n) { return { colon: ":", tab: " ", newline: " ", lpar: "(", rpar: ")" }[n.toLowerCase()]; })
      .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&apos;/gi, "'");
  }
  function sanCss(css) {
    css = String(css || "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/<\s*\/?\s*style/gi, "");
    css = css.replace(/@import[^;{]*;?/gi, "").replace(/@charset[^;]*;?/gi, "").replace(/@namespace[^;]*;?/gi, "")
      .replace(/url\(\s*(['"]?)([\s\S]*?)\1\s*\)/gi, function (m, q, u) { return /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/i.test(u.trim()) ? m : "none"; })
      .replace(/expression\s*\(/gi, "x(").replace(/javascript\s*:/gi, "").replace(/-moz-binding|behavior\s*:/gi, "x-removed:");
    return css;
  }
  function safeHref(v) {
    var d = decodeEnt(v).replace(/[\u0000-\u0020\u007F-\u009F\u200B-\u200F\u2028\u2029\uFEFF]/g, "");
    if (/^#[A-Za-z0-9_-]{0,40}$/.test(d) || /^(https?:\/\/|mailto:|tel:)[^\s<>"']+$/i.test(d)) return d.length < 500 ? d : "";
    return "";
  }
  function sanitizeCustom(raw) {
    var html = String(raw || "").slice(0, LIM.custom * 2), css = [];
    html = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");
    html = html.replace(/<\s*style\b[^>]*>([\s\S]*?)<\s*\/\s*style\s*>/gi, function (_, c) { css.push(sanCss(c)); return ""; });
    var bm = /<\s*body\b[^>]*>([\s\S]*?)(?:<\s*\/\s*body\s*>|$)/i.exec(html);
    if (bm) html = bm[1]; else html = html.replace(/<!doctype[^>]*>/gi, "").replace(/<\s*head\b[\s\S]*?<\s*\/\s*head\s*>/gi, "");
    html = html.replace(/<\s*(script|iframe|frame|frameset|object|embed|noscript|template|textarea|select|option|title|style|svg\s*:script|foreignobject)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
      .replace(/<\s*(script|iframe|frame|frameset|object|embed|noscript|template|textarea|style|foreignobject)\b[^>]*>/gi, "");
    var TAG = /<(\/?)([A-Za-z][A-Za-z0-9:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, out = "", last = 0, m, stack = [];
    function txt(t) { return t.replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
    while ((m = TAG.exec(html))) {
      out += txt(html.slice(last, m.index)); last = TAG.lastIndex;
      var close = m[1] === "/", name = m[2].toLowerCase();
      if (!has(CT, name)) continue;
      if (close) {
        var ix = stack.lastIndexOf(name);
        if (ix < 0 || VOID[name]) continue;
        while (stack.length > ix) out += "</" + stack.pop() + ">";
        continue;
      }
      var attrs = "", AR = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g, am, hasHref = false;
      while ((am = AR.exec(m[3]))) {
        var an = am[1].toLowerCase(), av = am[2] !== undefined ? am[2] : am[3] !== undefined ? am[3] : am[4] !== undefined ? am[4] : "";
        if (!(has(AT, an) || /^aria-[a-z-]+$/.test(an))) continue;
        if (an === "href") { if (name !== "a") continue; av = safeHref(av); if (!av) continue; hasHref = true; }
        else if (an === "src") { if (name !== "img") continue; av = decodeEnt(av).replace(/\s+/g, ""); if (!/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/i.test(av)) continue; }
        else if (an === "style") av = sanCss(decodeEnt(av));
        else if (an === "id") { av = decodeEnt(av); if (!/^[A-Za-z0-9_-]{1,40}$/.test(av)) continue; }
        else if (an === "class") { av = decodeEnt(av); if (!/^[A-Za-z0-9_ -]{1,120}$/.test(av)) continue; }
        else { av = decodeEnt(av).slice(0, 300); if (/javascript\s*:|data\s*:|url\s*\(/i.test(av)) continue; }
        attrs += " " + (ATC[an] || an) + '="' + esc(av) + '"';
      }
      if (name === "a") attrs += ' rel="noopener noreferrer"' + (hasHref ? "" : "");
      out += "<" + name + attrs + (VOID[name] ? "/>" : ">");
      if (!VOID[name]) stack.push(name);
    }
    out += txt(html.slice(last));
    while (stack.length) out += "</" + stack.pop() + ">";
    return { css: css.join("\n").slice(0, 30000), body: out };
  }
  var CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
  function renderCustom(raw, o) {
    o = obj(o);
    var s = sanitizeCustom(raw), brand = str(o.brand, LIM.brand) || "وب‌سایت من", color = hexOk(o.color) || "#2457c5";
    if (!s.body.replace(/<[^>]*>/g, "").replace(/\s+/g, "")) throw new Error("CUSTOM_EMPTY");
    var credit = o.credit === false ? "" : '<div class="sv-credit">ساخته‌شده با <a href="https://suvreno.ir" rel="noopener noreferrer">سوورنو</a></div>';
    var html = '<!DOCTYPE html>\n<html lang="fa" dir="rtl">\n<head>\n<meta charset="UTF-8">\n<meta http-equiv="Content-Security-Policy" content="' + CSP + '">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="theme-color" content="' + esc(color) + '">\n<title>' + esc(brand) + "</title>\n<style>" +
      "*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}body{margin:0;font-family:Vazirmatn,'Vazir','IRANSans',Tahoma,'Segoe UI','Noto Sans Arabic',system-ui,sans-serif;line-height:1.9;overflow-x:hidden}img,svg{max-width:100%}a{color:inherit}" +
      ".sv-credit{padding:14px;text-align:center;font-size:13px;opacity:.7}" + (o.kit === false ? "" : kitCss()) + s.css + "</style>\n</head>\n<body>\n" + s.body + "\n" + credit + "\n</body>\n</html>";
    if (html.length > LIM.maxHtml) throw new Error("SITE_TOO_BIG");
    return html;
  }
  function parseCustomHtml(text) {
    if (typeof text !== "string") return null;
    var t = text.replace(/```[A-Za-z]*[ \t]*\n?/g, "").trim();
    return t.length > 200 && /</.test(t) ? t : null;
  }


  /* ---------- کیت طراحی: کلاس‌های آمادهٔ CSS برای «طراحی آزاد» (مدل‌های کوچک مثل Nova فقط چیدمان می‌نویسند) ---------- */
  var KIT = null;
  function kitCss() { return KIT || (KIT = css(normalize({ template: "business" }))); }

  var SYSTEM_CUSTOM_KIT = "You are a senior web designer building a complete Persian (RTL) one-page website for the user's request. Output ONLY an HTML fragment: optionally one short <style> block, then the page markup. No <html>/<head>/<body>, no markdown, no explanation.\n" +
    "A design kit is ALREADY loaded, so use its classes instead of writing CSS from scratch. Skeleton:\n" +
    '<nav><div class="wrap"><a class="logo" href="#"><i>ک</i><span>BRAND</span></a><div class="links"><a href="#s1">..</a></div></div></nav>\n' +
    '<header class="hero"><div class="wrap"><h1>..</h1><p>..</p><div class="btns"><a class="btn" href="#s1">..</a><a class="btn o" href="#s2">..</a></div></div></header>\n' +
    '<main><section id="s1"><div class="wrap"><h2>..</h2><p class="sub">..</p> CONTENT </div></section> ... </main>\n<footer><div class="wrap">..</div></footer>\n' +
    "CONTENT building blocks: <div class=\"grid\"><div class=\"card\"><div class=\"ic\">😀</div><h3>..</h3><p>..</p></div></div> | <div class=\"menu\"><div class=\"it\"><div><b>name<span class=\"bd\">badge</span></b><small>desc</small></div><span class=\"pr\">price</span></div></div> | <div class=\"stats\"><div><b>۳۰۰+</b><span>label</span></div></div> | <div class=\"steps\"><div class=\"step\"><b class=\"n\">۱</b><h3>..</h3><p>..</p></div></div> | <div class=\"plans\"><div class=\"plan f\"><h3>..</h3><div class=\"amt\"><b>price</b><small>period</small></div><ul><li>..</li></ul><a class=\"btn\" href=\"#c\">..</a></div></div> | <div class=\"tl\"><div class=\"e\"><small>when</small><h3>..</h3><p>..</p></div></div> | <div class=\"bk\"><div><h2>..</h2><p>..</p><div class=\"pts\"><span>..</span></div></div><div class=\"art\">🌿</div></div> | <blockquote class=\"bq\"><p>..</p><cite>..</cite></blockquote> | <div class=\"gal\"><figure class=\"g g0\"><span>🍰</span><figcaption>..</figcaption></figure></div> (g0..g7 = colors) | <div class=\"faq\"><details><summary>q</summary><p>a</p></details></div> | <div class=\"rows\"><div><b>day</b><span>time</span></div></div> | <div class=\"ct\"><a href=\"tel:..\">..</a></div> | <div class=\"tw\"><table>..</table></div> | <section class=\"cta\" id=\"c\"><div class=\"wrap\"><h2>..</h2><p>..</p><a class=\"btn\" href=\"#s1\">..</a></div></section>\n" +
    "Make it YOURS: in your <style> override the variables on :root to match the brand. Set them TOGETHER so contrast stays right: --p (main color), --pd (darker shade of it), --pl (very light tint), --onp (text on --p: #fff or #1b1b1b), --ac/--onac (accent and its text), --bg/--sf/--sf2 (page/section/alt backgrounds), --ink (text), --mut (muted text), --ln (borders), --r (corner radius in px). For a dark site set dark values for --bg,--sf,--sf2,--ink,--mut,--ln. You may add a few extra CSS rules or inline SVG for a unique look beyond the kit (decorative shapes, special hero, different layout), but keep the kit classes for the basics.\n" +
    "Hard rules: NO JavaScript, NO external resources (no image URLs, web fonts, CDN, iframes, forms). Visuals only via CSS gradients, emoji and inline SVG. Mobile-first. Under 30000 characters. Every section needs real, specific Persian copy for THIS business (not filler); sample prices in Toman. NEVER invent phone numbers, emails, addresses or social handles unless the user wrote them.";

  /* ---------- راهنمای طراحی برای همهٔ مدل‌ها (Nova بیشترین سود را می‌برد) ---------- */
  var DESIGN_GUIDE = "DESIGN BRIEF (follow it):\n" +
    "1) Decide business type, audience and mood first. 2) Color by mood (examples): cafe/bakery warm brown #8b5e3c or terracotta #c2410c; clinic/health teal #1f8a9e or blue #2563eb; law/finance/consulting navy #1e3a5f with gold accent #c9a14a (look elegant, font serif); gym/sport dark=true look bold accent orange #f97316; beauty/salon rose or plum #b4506e (elegant); kids/education warm yellow #f59e0b or violet #6c4be0 (soft); tech/app violet #6c4be0 or blue #2457c5 (modern); organic/nature green #2f7d5b; luxury black+gold dark=true elegant; wedding/ceremony rose+gold elegant dark=true.\n" +
    "3) theme: font serif for traditional/literary/legal, mixed for editorial/magazine; hero split when there is a product/person/symbol emoji to show; space airy for luxury, compact for info-heavy.\n" +
    "4) Structure: after choosing the closest template, add 2-4 blocks that fit THIS business (clinic: steps for how an appointment works + pricing; gym: pricing + timeline of weekly schedule; restaurant: gallery of dishes; lawyer: steps + faq; course: timeline syllabus + pricing + cta; app: pricing + comparison table + split). Use order/hide to drop sections that make no sense.\n" +
    "5) Copy: concrete and sensory, no filler ('خوش آمدید به وب‌سایت ما', 'بهترین'), hero title max 8 words as a promise, subtitle = benefit in 1-2 sentences, feature titles 2-4 words with one-sentence text, 5-8 list items with realistic Toman prices (Persian digits, ٬ separator). Correct Persian half-spaces (می‌خواهید، خانه‌ی→خانهٔ).\n" +
    "6) Never put fake contact details; leave contact empty unless the user wrote them.";
  var EXAMPLE = '{"template":"business","look":"elegant","color":"#1e3a5f","dark":false,"theme":{"font":"serif","hero":"split","accent":"#c9a14a","space":"airy"},"brand":"دفتر وکالت عدالت‌یار","tagline":"مشاورهٔ حقوقی روشن و قابل‌اعتماد",' +
    '"hero":{"title":"حقتان را آگاهانه پیگیری کنید","subtitle":"مشاورهٔ خانواده، ملکی و قراردادها؛ با شفافیت در هزینه و زمان.","cta":"درخواست مشاوره","emoji":"⚖️"},' +
    '"about":{"title":"درباره دفتر","text":"ما هر پرونده را با یک پرسش شروع می‌کنیم: بهترین مسیر قانونی برای شما کدام است؟ پاسخ را به زبان ساده و پیش از هر اقدامی می‌شنوید.","points":["شفافیت در هزینه","گزارش پیشرفت منظم"]},' +
    '"features":{"title":"چرا عدالت‌یار؟","items":[{"icon":"🧭","title":"مسیر روشن","text":"قبل از شروع، مراحل و زمان‌بندی را می‌دانید."},{"icon":"🔒","title":"محرمانگی کامل","text":"اطلاعات پرونده فقط نزد شماست."},{"icon":"📞","title":"پاسخ‌گویی سریع","text":"پیام‌هایتان در همان روز پاسخ می‌گیرد."}]},' +
    '"blocks":[{"type":"steps","at":"features","title":"مسیر پیگیری پرونده","items":[{"title":"جلسهٔ مشاوره","text":"شرح ماجرا و بررسی مدارک."},{"title":"تعیین راهبرد","text":"گزینه‌ها و هزینه‌ها روی میز."},{"title":"پیگیری و گزارش","text":"هر مرحله به اطلاع شما می‌رسد."}]},' +
    '{"type":"cta","title":"اولین گام را همین امروز بردارید","text":"یک گفتگوی کوتاه، تصویر روشن‌تری از مسیر پیش‌رو می‌دهد.","button":"درخواست مشاوره","to":"contact"}],' +
    '"faq":[{"q":"جلسهٔ اول چقدر طول می‌کشد؟","a":"معمولاً بین ۳۰ تا ۴۵ دقیقه."},{"q":"چه مدارکی بیاورم؟","a":"هر سند مرتبط که دارید؛ در جلسه تکمیلش می‌کنیم."}],"contact":{},"hide":["list","testimonials","stats"]}';

  function systemFor(tier, mode) {
    tier = tier === "reason" || tier === "max" ? tier : "nova";
    if (mode === "patch") return SYSTEM_PATCH + "\nAfter the change, keep the site coherent (colors, tone).";
    if (mode === "custom") return SYSTEM_CUSTOM_KIT + (tier === "nova" ? "\nStay close to the kit classes; keep your own CSS short (under 40 lines)." : "\nGo beyond the kit where it makes the design more distinctive.");
    var t = SYSTEM_BUILD + "\n" + DESIGN_GUIDE;
    if (tier === "nova") t += "\nExample of a GOOD output for a different request (copy its quality and structure, not its content):\n" + EXAMPLE + "\nBefore answering, check: valid JSON only; hero title short; 3+ features; 4+ list items (if the template has a list); 2-4 fitting blocks; no invented contacts.";
    return t;
  }
  function userPrompt(request) { return "User's request (the ONLY source of contact details, names and facts):\n" + String(request || "").slice(0, 1500); }

  /* شماره/ایمیل/آدرسی که در درخواست کاربر نبوده، حذف می‌شود (جلوگیری از اطلاعات جعلی) */
  function enforceContact(plan, request) {
    var p = normalize(plan), r = digits(String(request || "")), rl = r.toLowerCase(), rd = r.replace(/[^0-9]/g, ""), k = p.contact;
    function numOk(v) { var d = String(v || "").replace(/[^0-9]/g, ""); if (d.length < 7) return false; return rd.indexOf(d.slice(-Math.min(9, d.length))) >= 0; }
    if (k.phone && !numOk(k.phone)) k.phone = "";
    if (k.whatsapp && !numOk(k.whatsapp)) k.whatsapp = "";
    if (k.email && rl.indexOf(k.email.toLowerCase()) < 0) k.email = "";
    if (k.telegram && rl.indexOf(k.telegram.toLowerCase()) < 0) k.telegram = "";
    if (k.address) {
      var tk = k.address.split(/\s+/).filter(function (w) { return w.length >= 2; }), hit = tk.filter(function (w) { return rl.indexOf(w.toLowerCase()) >= 0; }).length;
      if (!tk.length || hit / tk.length < 0.6) k.address = "";
    }
    return p;
  }

  /* ارزیابی کیفیت طرح؛ اگر امتیاز پایین بود Worker یک دور بهبود (refine) می‌زند (برای Nova ارزان است) */
  function lint(plan) {
    var c = normalize(plan), T = TEMPLATES[c.template], ord = (c.order.length ? ["hero"].concat(c.order) : T.order).filter(function (k) { return c.hide.indexOf(k) < 0; }), iss = [], sc = 100;
    function bad(path, msg, pts) { iss.push({ path: path, msg: msg }); sc -= pts; }
    var all = JSON.stringify(c), generic = /lorem|خوش\s*آمدید\s*به\s*(وب|سایت)|وب‌سایت من|متن\s*نمونه|نمونه\s*متن/i;
    if (c.brand === "وب‌سایت من") bad("brand", "brand name is missing or generic", 15);
    if (c.hero.title.length < 8 || c.hero.title === c.brand) bad("hero.title", "hero title must be a short strong promise, not only the brand name", 8);
    if (c.hero.subtitle.length < 25) bad("hero.subtitle", "hero subtitle must be 1-2 concrete sentences", 10);
    if (ord.indexOf("about") >= 0 && c.about.text.length < 60) bad("about.text", "about text too short: write 2-3 specific sentences", 8);
    if (ord.indexOf("features") >= 0 && c.features.items.length < 3) bad("features.items", "add at least 3 features with title and one-sentence text", 10);
    if (ord.indexOf("list") >= 0 && c.list.items.length < 4) bad("list.items", "add at least 4 items with desc and realistic Toman price", 12);
    if ((c.template === "cafe" || c.template === "shop") && c.list.items.length && c.list.items.filter(function (x) { return x.price; }).length < c.list.items.length / 2) bad("list.items", "most items need a price in Toman", 8);
    if (ord.indexOf("testimonials") >= 0 && !c.testimonials.items.length) bad("testimonials", "add 2-3 sample testimonials", 4);
    if (ord.indexOf("faq") >= 0 && !c.faq.length) bad("faq", "add 3 useful FAQ entries", 5);
    if (!c.blocks.length) bad("blocks", "add 2-3 blocks that fit this business (steps, pricing, timeline, gallery, cta ...)", 6);
    if (generic.test(all)) bad("hero.subtitle", "remove filler/generic phrases; be specific to this business", 10);
    var nm = c.list.items.map(function (x) { return x.name; });
    if (nm.some(function (x, i) { return nm.indexOf(x) !== i; })) bad("list.items", "duplicate item names", 5);
    return { score: Math.max(0, sc), issues: iss, ok: sc >= 75 };
  }
  var SYSTEM_REFINE = "You improve a Persian website plan. Input: the plan JSON and a list of weaknesses (path + problem). Output ONLY a JSON array of at most 14 operations: {\"op\":\"set\",\"path\":\"hero.subtitle\",\"value\":\"...\"} | {\"op\":\"add\",\"path\":\"list.items\",\"value\":{...}} | {\"op\":\"add\",\"path\":\"blocks\",\"value\":{\"type\":\"steps\",...}}. " +
    "Fix every weakness with specific, vivid Persian content for THIS business. Do not touch contact details and never invent any.";
  function refineUser(plan, issues) { return "Plan:\n" + JSON.stringify(normalize(plan)) + "\nWeaknesses:\n" + issues.map(function (x) { return "- " + x.path + ": " + x.msg; }).join("\n"); }

  /* خروجی مدل را (حتی با ```json یا متن اضافه) به شیء تبدیل می‌کند؛ خطا ⇒ null */
  function parseModelJson(text, wantArray) {
    if (typeof text !== "string") return null;
    var s = text.replace(/```json|```/gi, ""), o = wantArray ? "[" : "{", cl = wantArray ? "]" : "}";
    var a = s.indexOf(o), b = s.lastIndexOf(cl);
    if (a < 0 || b <= a) return null;
    try { var v = JSON.parse(s.slice(a, b + 1)); return (wantArray ? Array.isArray(v) : v && typeof v === "object" && !Array.isArray(v)) ? v : null; } catch (e) { return null; }
  }

  return { normalize: normalize, render: render, applyPatch: applyPatch, parseModelJson: parseModelJson, renderCustom: renderCustom, sanitizeCustom: sanitizeCustom, parseCustomHtml: parseCustomHtml, TEMPLATES: TEMPLATES, KEYS: KEYS, BLOCK_TYPES: BT, SYSTEM_BUILD: SYSTEM_BUILD, SYSTEM_PATCH: SYSTEM_PATCH, SYSTEM_CUSTOM: SYSTEM_CUSTOM, SYSTEM_CUSTOM_KIT: SYSTEM_CUSTOM_KIT, SYSTEM_REFINE: SYSTEM_REFINE, DESIGN_GUIDE: DESIGN_GUIDE, systemFor: systemFor, userPrompt: userPrompt, refineUser: refineUser, enforceContact: enforceContact, lint: lint, LIM: LIM };
});
