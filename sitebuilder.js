/* Suvreno SiteBuilder v3 — سازندهٔ سایت با قالب آماده + بلوک‌های آزاد + تم + طراحی آزاد.
   مدل فقط «طرح محتوا» (JSON) می‌نویسد؛ HTML را همین فایل می‌سازد (بدون اسکریپت، بدون منبع خارجی).
   هم در مرورگر (window.SvSite) و هم در Node/Worker (module.exports) کار می‌کند. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SvSite = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------- سقف‌ها ---------- */
  var LIM = { brand: 40, tagline: 90, title: 80, text: 420, short: 160, name: 60, price: 30, items: 12, features: 8, faq: 8, tests: 4, stats: 4, rows: 8, points: 6, maxHtml: 130000, maxHtmlPro: 160000, patchOps: 14, blocks: 8, bitems: 8, plans: 4, cols: 6, trows: 10, gal: 8, custom: 40000, customPro: 60000, script: 9000 };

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

  /* ---------- جهت‌های هنری (۸ سبکِ کامل: رنگ، فونت، پس‌زمینهٔ زنده، چیدمان هیرو) ---------- */
  var STYLES = {
    aurora:    { fa: "شفق: تیره، شیشه‌ای و درخشان (فناوری، اپ، استارتاپ، خدمات مدرن)", dark: 1, color: "#7c5cff", bg: "aurora",    hero: "split",  shape: "icosa",  fonts: "vaz",         hf: "sans",  r: 20, s2: 52, s3: -46, bgS: 48, bgL: 6 },
    noir:      { fa: "مشکی و طلایی لوکس (جواهر، هتل، وکیل، مشاوره، رستوران مجلل)",         dark: 1, color: "#c9a14a", bg: "bokeh",     hero: "center", shape: "sphere", fonts: "vaz,ami,ami7", hf: "serif", r: 6,  s2: 14, s3: -10, bgS: 12, bgL: 6 },
    warm:      { fa: "گرم و صمیمی (کافه، شیرینی، خیاطی و مزون، گل، صنایع دست‌ساز)",         dark: 0, color: "#c2652a", bg: "bokeh",     hero: "split",  shape: "sphere", fonts: "vaz,lal",     hf: "lal",   r: 26, s2: 24, s3: -22, wave: 1 },
    fresh:     { fa: "روشن و تازه (مطب، سلامت، زیبایی، آموزش، کودک، فروشگاه)",              dark: 0, color: "#12a38a", bg: "aurora",    hero: "split",  shape: "sphere", fonts: "vaz",         hf: "sans",  r: 28, s2: 40, s3: -35, wave: 1 },
    pop:       { fa: "رنگی و شاد با قاب‌های ضخیم (مد، جشن، سرگرمی، خلاق، فروشگاه جوان‌پسند)", dark: 0, color: "#ff5a36", bg: "bokeh",     hero: "split",  shape: "cube",   fonts: "vaz,lal",     hf: "lal",   r: 14, s2: 46, s3: -60, wave: 1 },
    editorial: { fa: "مجله‌ای و مینیمال با تیترهای بزرگ (نمونه‌کار، معماری، عکاسی، نشر)",   dark: 0, color: "#c2410c", bg: "none",      hero: "poster", shape: "cube",   fonts: "vaz,ami,ami7", hf: "serif", r: 0,  s2: 0,  s3: 0,   bgS: 28, bgL: 96 },
    cyber:     { fa: "فضایی و سه‌بعدی نئونی (گیم، باشگاه، هوش مصنوعی، فناوری پیشرفته)",     dark: 1, color: "#22d3ee", bg: "shape",     hero: "stage",  shape: "torus",  fonts: "vaz",         hf: "sans",  r: 8,  s2: 75, s3: -70, bgS: 58, bgL: 5 },
    royal:     { fa: "ایرانی-سنتی با طلا و نقش هندسی (سفره‌خانه، فرش، گردشگری، عروسی و مراسم)", dark: 1, color: "#d4af37", bg: "particles", hero: "center", shape: "knot",   fonts: "vaz,ami,ami7", hf: "serif", r: 12, s2: 16, s3: -14, bgS: 52, bgL: 9 }
  };
  var BGS = { aurora: 1, particles: 1, shape: 1, waves: 1, bokeh: 1, grid: 1, none: 1 };
  var SHAPES = { icosa: 1, cube: 1, torus: 1, sphere: 1, knot: 1 };
  var HEROV = { split: 1, center: 1, poster: 1, stage: 1 };
  var HEROMAP = { gradient: "center", plain: "poster", split: "split", center: "center", poster: "poster", stage: "stage" };
  /* اگر مدل سبک را ننوشت یا نامعتبر نوشت، از روی متنِ کسب‌وکار حدس زده می‌شود */
  var AUTO = [
    ["royal", /سنتی|فرش|گلیم|سفره ?خانه|چایخانه|قهوه ?خانه|صنایع ?دستی|عروسی|عقد|مراسم|دعوت|گردشگری|اقامتگاه|ایرانی|پارسی|خوشنویسی|زعفران/],
    ["cyber", /گیم|بازی ?(?:های)? ?(?:آنلاین|ویدیو)|باشگاه|بدنسازی|کراس ?فیت|هوش ?مصنوعی|ربات|رباتیک|بلاک ?چین|متاورس|سه ?بعدی|فضا/],
    ["noir", /طلا|جواهر|زیورآلات|لوکس|هتل|وکیل|حقوقی|دادگستری|مشاوره ?(?:مالی|املاک)|املاک|ساعت|عتیقه|عطر|ویلا|گالری ?هنری|بوتیک ?لوکس/],
    ["editorial", /عکاس|معمار|طراح ?داخلی|پورتفولیو|نمونه ?کار|رزومه|مجله|وبلاگ|نشر|کتاب|نویسنده|استودیو|فیلمساز/],
    ["warm", /کافه|قهوه|شیرینی|قنادی|کیک|نان|نانوایی|رستوران|غذا|دمنوش|چای|گل ?فروشی|گل|خیاط|مزون|لباس|بوتیک|سفال|کارگاه|خانگی/],
    ["fresh", /کودک|مهد|مدرسه|آموزش|دوره|کلاس|دانشگاه|کلینیک|دندان|پزشک|مطب|درمان|سلامت|دارو|زیبایی|آرایشگاه|سالن|اسپا|ماساژ|ورزش ?درمانی|فروشگاه|محصولات/],
    ["pop", /جشن|تولد|کادو|اسباب ?بازی|استریت|رنگارنگ|فستیوال|سرگرمی|استیکر|خلاق|شاد/],
    ["aurora", /اپ|اپلیکیشن|نرم ?افزار|استارتاپ|فناوری|تکنولوژی|پلتفرم|سامانه|آنلاین|دیجیتال|برنامه ?نویس|شرکت/]
  ];
  function autoStyle(txt, tpl) {
    for (var i = 0; i < AUTO.length; i++) if (AUTO[i][1].test(txt)) return AUTO[i][0];
    return ({ cafe: "warm", shop: "fresh", clinic: "fresh", portfolio: "editorial", business: "aurora", landing: "aurora", invite: "royal" })[tpl] || "aurora";
  }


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
  function normBlock(x, pro) {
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
      b.points = strs(x.points, LIM.points, LIM.short); b.emoji = emo(x.emoji, "✨"); b.side = x.side === "end" ? "end" : "start"; b.photo = photoOk(x.photo, pro);
      ok = !!(b.title || b.text);
    } else if (t === "quote") {
      b.name = str(x.name, 40); ok = !!b.text;
    } else if (t === "gallery") {
      b.items = arr(x.items, LIM.gal).map(function (y) { y = obj(y); return { emoji: emo(y.emoji, "🖼️"), caption: str(y.caption, 40), photo: photoOk(y.photo, pro) }; });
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
  /* عکس برای همهٔ سطح‌ها آزاد است. «ai: ...» جای‌نگهدارِ موقت است که Worker قبل از تحویل با عکسِ ساخته‌شده عوضش می‌کند. */
  function photoOk(v) { v = str(v, 300); return AM_PHOTO_URL.test(v) || AM_IMG_ASK.test(v) ? v : ""; }
  function normalize(raw, pro) {
    var p = obj(raw), T, tpl = has(TEMPLATES, p.template) ? p.template : "business";
    T = TEMPLATES[tpl];
    var c = {};
    c.template = tpl;
    var h0 = obj(p.hero), a0 = obj(p.about);
    c.style = has(STYLES, p.style) ? p.style : autoStyle([p.brand, p.tagline, h0.title, h0.subtitle, a0.text, a0.title].join(" "), tpl);
    var S0 = STYLES[c.style];
    c.look = has(LOOKS, p.look) ? p.look : T.look;
    c.color = hexOk(p.color) || S0.color;
    c.dark = typeof p.dark === "boolean" ? p.dark : !!S0.dark;
    c.brand = str(p.brand, LIM.brand) || "وب‌سایت من";
    c.tagline = str(p.tagline, LIM.tagline);
    c.credit = p.credit === false ? false : true;

    var h = obj(p.hero);
    c.hero = { title: str(h.title, LIM.title) || c.brand, subtitle: str(h.subtitle, LIM.text), cta: str(h.cta, 24) || T.cta, cta2: str(h.cta2, 24), emoji: emo(h.emoji, ""), photo: photoOk(h.photo, pro) };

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
      return { name: str(x.name, LIM.name), desc: str(x.desc, LIM.short), price: str(x.price, LIM.price), badge: str(x.badge, 16), icon: emo(x.icon, "") };
    }).filter(function (x) { return x.name; }) };

    c.marquee = strs(p.marquee, 8, 28);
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
    c.gallery = { title: str(g.title, LIM.name) || "گالری", items: arr(g.items, LIM.gal).map(function (x) { x = obj(x); return { emoji: emo(x.emoji, "🖼️"), caption: str(x.caption, 40), photo: photoOk(x.photo, pro) }; }) };

    var th = obj(p.theme);
    var h2 = has(HEROV, th.hero) ? th.hero : has(HEROMAP, th.hero) ? HEROMAP[th.hero] : "";
    c.theme = {
      font: has({ sans: 1, serif: 1, mixed: 1 }, th.font) ? th.font : "sans",
      radius: typeof th.radius === "number" && isFinite(th.radius) ? Math.max(0, Math.min(32, Math.round(th.radius))) : null,
      hero: h2, hero2: h2 || S0.hero,
      accent: hexOk(th.accent),
      space: has({ compact: 1, normal: 1, airy: 1 }, th.space) ? th.space : "normal",
      bg: has(BGS, th.bg) ? th.bg : "", shape: has(SHAPES, th.shape) ? th.shape : ""
    };
    var seen = {};
    c.order = arr(p.order, 14).filter(function (k) { if (!has(KEYS, k) || k === "hero" || seen[k]) return false; seen[k] = 1; return true; });
    c.hide = arr(p.hide, 12).filter(function (k) { return has(KEYS, k) && k !== "hero"; });
    c.blocks = arr(p.blocks, LIM.blocks).map(function (x) { return normBlock(x, pro); }).filter(Boolean);
    c.footer = str(p.footer, LIM.short);
    var vv = Math.floor(Number(p.v)); if (vv > 0 && vv < 1e6) c.v = vv;
    return c;
  }

  /* ---------- CSS نسخهٔ ۳: ساختارِ ثابت (STYLE_CSS) + متغیرهای رنگ/فونتِ هر سبک ---------- */
  var STYLE_CSS = ":root{--g1:var(--p);--g2:var(--pd);--g3:var(--p);--pa:rgba(110,110,200,.22);--pb:rgba(110,110,200,.45);--card:var(--bg);--cardb:var(--ln);--glass:var(--bg);--navbg:var(--bg);--ringc:var(--ln);--sh:0 14px 30px rgba(0,0,0,.08);--bd:1px;--btnr:calc(var(--r)*1.2);--bf:Vazirmatn,Vazir,IRANSans,Tahoma,\"Segoe UI\",\"Noto Sans Arabic\",\"Noto Naskh Arabic\",system-ui,sans-serif;--hf:var(--bf);--hw:800}@supports (color:color-mix(in srgb,red,blue)){:root{--pa:color-mix(in srgb,var(--p) 22%,transparent);--pb:color-mix(in srgb,var(--p) 45%,transparent)}}*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%;scroll-padding-top:76px}body{font-family:var(--bf);background:var(--bg);color:var(--ink);line-height:1.95;font-size:16px;overflow-x:hidden;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}h1,h2,h3,.logo{font-family:var(--hf);font-weight:var(--hw);line-height:1.5}a{color:inherit;text-decoration:none}img,svg,canvas{max-width:100%}.wrap{width:100%;max-width:1120px;margin:0 auto;padding:0 22px}::selection{background:var(--p);color:var(--onp)}.prog{position:fixed;top:0;inset-inline:0;height:3px;z-index:99;background:linear-gradient(90deg,var(--g1),var(--g2),var(--g3));transform:scaleX(0);transform-origin:100% 50%;pointer-events:none}nav{position:sticky;top:0;z-index:60;background:var(--navbg);border-bottom:1px solid var(--ln);backdrop-filter:saturate(1.5) blur(16px);-webkit-backdrop-filter:saturate(1.5) blur(16px);transition:box-shadow .3s}nav.sc{box-shadow:0 14px 34px -16px rgba(0,0,0,.45)}nav .wrap{display:flex;align-items:center;gap:14px;height:66px;position:relative}.logo{display:flex;align-items:center;gap:10px;font-size:19px;white-space:nowrap}.logo i{display:grid;place-items:center;width:40px;height:40px;border-radius:calc(var(--r)*.75);background:linear-gradient(135deg,var(--g1),var(--g2));color:var(--onp);font-style:normal;font-weight:900;box-shadow:0 8px 20px -6px var(--pb)}.links{display:flex;gap:2px;margin-inline-start:auto;overflow-x:auto;scrollbar-width:none;align-items:center}.links::-webkit-scrollbar{display:none}.links a{padding:7px 14px;border-radius:99px;font-size:14px;color:var(--mut);white-space:nowrap;transition:background .2s,color .2s}.links a:hover,.links a.on{background:var(--pl);color:var(--ink)}.ncta{padding:9px 20px;border-radius:99px;font-size:14px;font-weight:800;background:linear-gradient(135deg,var(--g1),var(--g2));color:var(--onp);white-space:nowrap;box-shadow:0 8px 20px -8px var(--pb);transition:transform .2s}.ncta:hover{transform:translateY(-2px)}.mn,.burger{display:none}.hero{position:relative;overflow:hidden;isolation:isolate;padding:clamp(70px,11vw,132px) 0 clamp(84px,12vw,150px);background:var(--hb,linear-gradient(150deg,var(--p),var(--pd)));color:var(--hc,var(--onp));text-align:center}body:not(.t3) .hero:before,body:not(.t3) .hero:after{content:\"\";position:absolute;border-radius:50%;background:rgba(255,255,255,.1);z-index:-1}body:not(.t3) .hero:before{width:340px;height:340px;top:-120px;inset-inline-start:-90px}body:not(.t3) .hero:after{width:220px;height:220px;bottom:-90px;inset-inline-end:-50px}.fx{position:absolute;inset:0;z-index:-1;overflow:hidden}.fx canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.hero .wrap{position:relative;z-index:1}.hw{display:grid;gap:44px;align-items:center}.hero h1{font-size:clamp(34px,7vw,70px);line-height:1.38;font-weight:var(--hw);margin-bottom:20px;text-wrap:balance}.hero p{max-width:640px;margin:0 auto 32px;font-size:clamp(16px,2.6vw,20px);color:var(--hm,inherit);opacity:.95}.gt{background:linear-gradient(100deg,var(--g1),var(--g2) 55%,var(--g3));-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;padding:0 .04em}.eyebrow{display:inline-flex;align-items:center;gap:9px;padding:7px 16px;border-radius:99px;font-size:13px;font-weight:700;background:var(--glass);border:1px solid var(--ln);color:var(--hc,var(--ink));backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);margin-bottom:22px}.eyebrow:before{content:\"\";width:8px;height:8px;border-radius:50%;background:var(--ac);box-shadow:0 0 0 4px var(--pa);animation:pulse 2.4s ease-in-out infinite}.btns{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}.btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:14px 30px;border-radius:var(--btnr);font-weight:800;font-size:16px;background:linear-gradient(135deg,var(--g1),var(--g2));color:var(--onp);box-shadow:0 14px 30px -12px var(--pb),inset 0 1px 0 rgba(255,255,255,.28);transition:transform .25s,box-shadow .25s;overflow:hidden;cursor:pointer}.btn:after{content:\"\";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.35) 50%,transparent 70%);transform:translateX(120%);transition:transform .6s}.btn:hover{transform:translateY(-3px);box-shadow:0 20px 38px -12px var(--pb),inset 0 1px 0 rgba(255,255,255,.28)}.btn:hover:after{transform:translateX(-120%)}.btn.o{background:transparent;color:inherit;box-shadow:none;border:1.5px solid currentColor}.btn.o:after{display:none}body:not(.t3) .hero .btn{background:var(--onp);color:var(--pd);box-shadow:0 8px 22px rgba(0,0,0,.18)}body:not(.t3) .hero .btn.o{background:transparent;color:inherit;box-shadow:none}.h-split .hw{grid-template-columns:1.12fr .88fr;text-align:start}.h-split .hero p,.h-split p{margin-inline:0}.h-split .btns{justify-content:flex-start}.h-poster .hw{text-align:start;grid-template-columns:1.4fr .6fr}.h-poster h1{font-size:clamp(40px,9vw,104px);line-height:1.2}.h-poster p{margin-inline:0}.h-poster .btns{justify-content:flex-start}.h-stage{min-height:min(88vh,760px);display:grid;align-items:center}.h-stage h1{font-size:clamp(38px,8vw,88px)}.h-center .hv,.h-stage .hv{display:none}.hv{position:relative;min-height:320px;display:grid;place-items:center;perspective:1100px}.orb{position:relative;width:min(74vw,340px);aspect-ratio:1;transform-style:preserve-3d;animation:orbf 9s ease-in-out infinite}.o-core{position:absolute;inset:17%;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 30% 26%,rgba(255,255,255,.6),transparent 36%),radial-gradient(circle at 72% 82%,var(--g2),transparent 62%),linear-gradient(145deg,var(--g1),var(--pd));box-shadow:0 46px 80px -24px var(--pb),inset 0 -22px 44px rgba(0,0,0,.28),inset 0 10px 30px rgba(255,255,255,.28);transform:translateZ(46px)}.o-em{font-size:clamp(66px,14vw,124px);line-height:1;filter:drop-shadow(0 16px 18px rgba(0,0,0,.38));animation:bob 5s ease-in-out infinite}.o-ring{position:absolute;inset:0;border-radius:50%;border:1.5px solid var(--ringc);transform-style:preserve-3d;pointer-events:none}.o-ring.r1{animation:sp1 15s linear infinite}.o-ring.r2{inset:-9%;animation:sp2 21s linear infinite}.o-ring.r3{inset:7%;border-style:dashed;animation:sp3 27s linear infinite}.chip{position:absolute;z-index:3;padding:8px 15px;border-radius:99px;background:var(--glass);border:1px solid var(--ln);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font-size:13px;font-weight:800;white-space:nowrap;box-shadow:0 14px 28px -10px rgba(0,0,0,.45);animation:fl 6s ease-in-out infinite;color:var(--hc,var(--ink))}.chip.c1{top:6%;inset-inline-start:-6%}.chip.c2{bottom:18%;inset-inline-end:-10%;animation-delay:-2s}.chip.c3{bottom:-2%;inset-inline-start:4%;animation-delay:-4s}.scr{position:absolute;bottom:22px;inset-inline:0;margin:auto;width:26px;height:42px;border-radius:14px;border:2px solid var(--ln);opacity:.7}.scr:after{content:\"\";position:absolute;top:8px;inset-inline:0;margin:auto;width:4px;height:8px;border-radius:2px;background:var(--hc,var(--ink));animation:scr 1.8s ease-in-out infinite}.wv{display:block;width:100%;height:clamp(30px,5vw,70px);margin-top:-1px}.marq{overflow:hidden;border-block:1px solid var(--ln);background:var(--sf);padding:15px 0;white-space:nowrap;direction:ltr}.mt{display:inline-flex;animation:mq 38s linear infinite;will-change:transform}.mt span{display:inline-flex;align-items:center;gap:28px;padding-inline-end:28px;font-weight:800;font-size:clamp(16px,2.6vw,22px);color:var(--mut);font-family:var(--hf);direction:rtl}.mt span:after{content:\"\\2726\";color:var(--ac);font-size:.8em}main{display:block}section{padding:clamp(64px,9vw,116px) 0;position:relative}section:nth-of-type(even){background:var(--sf)}.sh{text-align:center;max-width:700px;margin:0 auto clamp(34px,5vw,58px)}.ey{display:inline-block;padding:5px 15px;border-radius:99px;font-size:12.5px;font-weight:800;color:var(--ac);background:var(--pl);border:1px solid var(--ln);margin-bottom:14px;letter-spacing:.02em}h2{font-size:clamp(26px,4.8vw,46px);font-weight:var(--hw);margin-bottom:12px;text-align:center;text-wrap:balance}.sh h2{margin-bottom:10px}.sub{text-align:center;color:var(--mut);margin:0 auto 34px;max-width:580px;font-size:clamp(15px,2.2vw,18px)}.sh .sub{margin-bottom:0}h2+.grid,h2+.about,h2+.menu,h2+.faq,h2+.rows,h2+.stats{margin-top:30px}.about{max-width:760px;margin-inline:auto;text-align:center;font-size:clamp(16px,2.3vw,19px);color:var(--mut)}.pts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:26px}.pts span{padding:8px 18px;border-radius:99px;background:var(--pl);border:1px solid var(--ln);font-size:14px;font-weight:700;color:var(--ink);display:inline-flex;align-items:center;gap:8px}.pts span:before{content:\"\\2713\";color:var(--ac);font-weight:900}.ab{display:grid;grid-template-columns:1.1fr .9fr;gap:clamp(28px,5vw,60px);align-items:center}.ab .about{text-align:start;margin:0;max-width:none}.ab .pts{justify-content:flex-start}.abv{position:relative;aspect-ratio:1;max-height:380px;width:100%;border-radius:calc(var(--r)*1.8);background:linear-gradient(150deg,var(--g1),var(--g2));display:grid;place-items:center;font-size:clamp(80px,14vw,140px);color:var(--onp);overflow:hidden;box-shadow:0 40px 70px -30px var(--pb)}.abv:before{content:\"\";position:absolute;inset:0;background:radial-gradient(circle at 28% 22%,rgba(255,255,255,.4),transparent 45%),repeating-radial-gradient(circle at 80% 90%,transparent 0 22px,rgba(255,255,255,.07) 22px 24px)}.abv span{position:relative;filter:drop-shadow(0 16px 18px rgba(0,0,0,.35));animation:bob 6s ease-in-out infinite}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}.bento{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;grid-auto-flow:dense}.bento .s2{grid-column:span 2}.bento .s3{grid-column:span 3}.card{position:relative;background:var(--card);border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1.2);padding:30px 26px;overflow:hidden;transition:border-color .3s,box-shadow .3s,transform .2s ease-out;box-shadow:var(--sh);transform-style:preserve-3d}.card:before{content:\"\";position:absolute;inset:0;background:radial-gradient(420px circle at var(--mx,50%) var(--my,0%),var(--pa),transparent 46%);opacity:0;transition:opacity .35s;pointer-events:none}.card:hover{border-color:var(--p);box-shadow:0 28px 54px -26px var(--pb)}.card:hover:before{opacity:1}.card>*{position:relative}.ic{display:grid;place-items:center;width:60px;height:60px;border-radius:calc(var(--r)*.95);background:linear-gradient(135deg,var(--pl),transparent);border:1px solid var(--ln);font-size:29px;margin-bottom:18px;box-shadow:inset 0 1px 0 rgba(255,255,255,.2)}.card h3{font-size:19px;margin-bottom:8px}.card p{color:var(--mut);font-size:15px}.bento .s2 .ic,.bento .s3 .ic{width:68px;height:68px;font-size:34px}.bento .s3{display:flex;gap:22px;align-items:center}.bento .s3 .ic{margin:0;flex:none}.menu{display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:16px}.it{position:relative;display:flex;gap:16px;align-items:center;justify-content:space-between;background:var(--card);border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1.1);padding:18px 20px;box-shadow:var(--sh);transition:border-color .3s,transform .25s,box-shadow .3s}.it:hover{border-color:var(--p);transform:translateY(-3px);box-shadow:0 24px 44px -24px var(--pb)}.it>div:not(.ii){flex:1;min-width:0}.ii{flex:none;display:grid;place-items:center;width:56px;height:56px;border-radius:calc(var(--r)*.9);background:linear-gradient(135deg,var(--g1),var(--g2));font-size:27px;color:var(--onp);box-shadow:0 10px 20px -8px var(--pb)}.it b{display:block;font-size:17px;font-family:var(--hf)}.it small{display:block;color:var(--mut);font-size:14px;margin-top:2px;line-height:1.7}.pr{white-space:nowrap;font-weight:900;color:var(--ink);background:var(--pl);border:1px solid var(--ln);padding:6px 14px;border-radius:99px;font-size:14px}.bd{display:inline-block;background:linear-gradient(135deg,var(--g1),var(--g2));color:var(--onp);font-size:11px;font-weight:800;padding:2px 10px;border-radius:99px;margin-inline-start:8px;vertical-align:middle}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px;text-align:center}.stats>div{padding:30px 16px;border-radius:calc(var(--r)*1.2);background:var(--card);border:var(--bd) solid var(--cardb);box-shadow:var(--sh)}.stats b{display:block;font-size:clamp(34px,6.4vw,58px);font-weight:900;line-height:1.3;background:linear-gradient(120deg,var(--g1),var(--g2));-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;font-family:var(--hf)}.stats span{color:var(--mut);font-size:14px;font-weight:700}.q{font-size:15.5px;color:var(--ink);line-height:2}.qm{font-size:54px;color:var(--ac);line-height:.8;margin-bottom:10px;font-family:Georgia,serif;opacity:.9}.stars{color:#f5b301;letter-spacing:2px;font-size:14px;margin-bottom:8px}.who{margin-top:18px;font-weight:800;font-size:14px;display:flex;align-items:center;gap:12px}.who small{display:block;color:var(--mut);font-weight:400}.av{flex:none;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,var(--g1),var(--g2));color:var(--onp);font-style:normal;font-weight:900}.faq{max-width:780px;margin-inline:auto;display:grid;gap:12px}details{background:var(--card);border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1);padding:6px 22px;transition:border-color .3s,box-shadow .3s}details[open]{border-color:var(--p);box-shadow:0 20px 40px -26px var(--pb)}summary{cursor:pointer;font-weight:800;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0}summary::-webkit-details-marker{display:none}summary:after{content:\"+\";display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%;background:var(--pl);color:var(--ac);font-size:20px;line-height:1;transition:transform .3s,background .3s}details[open] summary:after{transform:rotate(135deg);background:var(--p);color:var(--onp)}details p{padding:0 0 16px;color:var(--mut);font-size:15px}.rows{max-width:520px;margin-inline:auto;background:var(--card);border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1.2);overflow:hidden;box-shadow:var(--sh)}.rows div{display:flex;justify-content:space-between;gap:12px;padding:15px 24px;border-bottom:1px solid var(--ln)}.rows div:last-child{border:0}.rows span{color:var(--mut)}.ev{max-width:600px;margin-inline:auto;text-align:center;background:var(--card);border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1.4);padding:36px 26px;box-shadow:var(--sh)}.ev div{padding:12px 0;font-size:19px;font-weight:700}.ev div+div{border-top:1px dashed var(--ln)}.ev small{display:block;color:var(--mut);font-size:13px;font-weight:400}.ct{display:flex;flex-wrap:wrap;gap:14px;justify-content:center}.ct a,.ct div{display:flex;align-items:center;gap:10px;background:var(--card);border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1.1);padding:15px 24px;font-weight:700;box-shadow:var(--sh);transition:border-color .25s,transform .25s}.ct a:hover{border-color:var(--p);transform:translateY(-3px)}.steps,.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;counter-reset:st}.step{position:relative;background:var(--card);border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1.2);padding:28px 24px;box-shadow:var(--sh)}.step .n{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,var(--g1),var(--g2));color:var(--onp);font-weight:900;margin-bottom:14px;box-shadow:0 10px 20px -8px var(--pb);font-family:var(--hf)}.step h3{font-size:18px;margin-bottom:6px}.step p{color:var(--mut);font-size:15px}.tl{max-width:680px;margin:0 auto;padding-inline-start:30px;border-inline-start:2px solid var(--ln)}.tl .e{position:relative;padding-bottom:30px}.tl .e:last-child{padding-bottom:0}.tl .e:before{content:\"\";position:absolute;inset-inline-start:-39px;top:7px;width:16px;height:16px;border-radius:50%;background:var(--ac);border:3px solid var(--bg);box-shadow:0 0 0 4px var(--pa)}.tl small{color:var(--ac);font-weight:800;font-size:13px}.tl h3{font-size:18px}.tl p{color:var(--mut);font-size:15px}.plan{position:relative;background:var(--card);border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1.3);padding:32px 24px;display:flex;flex-direction:column;gap:14px;text-align:center;box-shadow:var(--sh);transition:transform .3s}.plan:hover{transform:translateY(-5px)}.plan.f{border:2px solid var(--p);box-shadow:0 30px 60px -28px var(--pb);background:linear-gradient(180deg,var(--pl),var(--card) 55%)}.plan h3{font-size:20px}.plan .amt b{display:block;font-size:34px;font-weight:900;line-height:1.4;font-family:var(--hf);background:linear-gradient(120deg,var(--g1),var(--g2));-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}.plan .amt small{color:var(--mut)}.plan ul{list-style:none;text-align:start;display:grid;gap:10px;color:var(--mut);font-size:15px}.plan li:before{content:\"\\2713\";color:var(--ac);font-weight:900;margin-inline-end:10px}.plan .btn{margin-top:auto}.plan .bd{position:absolute;top:-12px;inset-inline:0;margin:0 auto;width:max-content}.bk{display:grid;grid-template-columns:1.1fr .9fr;gap:clamp(28px,5vw,56px);align-items:center}.bk h2{text-align:start}.bk p{color:var(--mut);font-size:17px}.bk .pts{justify-content:flex-start}.bk .art{position:relative;aspect-ratio:1;max-height:340px;width:100%;border-radius:calc(var(--r)*1.6);background:linear-gradient(150deg,var(--g1),var(--g2));color:var(--onp);display:grid;place-items:center;font-size:clamp(70px,12vw,110px);overflow:hidden;box-shadow:0 36px 64px -30px var(--pb)}.bk .art:before{content:\"\";position:absolute;inset:0;background:radial-gradient(circle at 28% 22%,rgba(255,255,255,.4),transparent 45%)}.bk.rev .art{order:-1}.bq{max-width:760px;margin:0 auto;text-align:center}.bq p{font-size:clamp(20px,3.6vw,30px);line-height:1.9;font-weight:800;font-family:var(--hf)}.bq p:before{content:\"\\201C\";display:block;font-size:72px;line-height:.9;color:var(--ac);font-family:Georgia,serif}.bq cite{display:block;margin-top:16px;color:var(--mut);font-style:normal;font-size:15px}section.cta,section.cta:nth-of-type(even){background:linear-gradient(150deg,var(--g1),var(--g2));color:var(--onp);text-align:center;overflow:hidden;isolation:isolate}section.cta:before{content:\"\";position:absolute;inset:0;z-index:-1;background:radial-gradient(circle at 15% 20%,rgba(255,255,255,.28),transparent 40%),radial-gradient(circle at 90% 90%,rgba(0,0,0,.25),transparent 45%)}.cta h2{margin-bottom:12px}.cta p{max-width:600px;margin:0 auto 26px;opacity:.94}.cta .btn{background:var(--onp);color:var(--pd);box-shadow:0 14px 30px -12px rgba(0,0,0,.4)}.tw{overflow-x:auto;border:var(--bd) solid var(--cardb);border-radius:calc(var(--r)*1.2);background:var(--card);box-shadow:var(--sh)}.tw table{width:100%;border-collapse:collapse;min-width:440px}.tw th,.tw td{padding:14px 18px;text-align:start;border-bottom:1px solid var(--ln);font-size:15px}.tw th{background:var(--pl);font-weight:800}.tw tr:last-child td{border:0}.gal{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;grid-auto-flow:dense}.gal.mo{grid-template-columns:repeat(4,1fr);grid-auto-rows:clamp(130px,17vw,200px)}.gal.mo .g{aspect-ratio:auto}.gal.mo .g:nth-child(5n+1){grid-column:span 2;grid-row:span 2}.gal.mo .g:nth-child(5n+4){grid-column:span 2}.g{position:relative;border-radius:calc(var(--r)*1.2);aspect-ratio:4/3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:12px;text-align:center;color:var(--ink);font-size:14px;font-weight:800;overflow:hidden;transition:transform .35s;border:1px solid var(--ln)}.g:before{content:\"\";position:absolute;inset:0;background:radial-gradient(circle at 25% 20%,rgba(255,255,255,.35),transparent 50%),repeating-linear-gradient(135deg,transparent 0 14px,rgba(255,255,255,.05) 14px 15px)}.g span{position:relative;font-size:clamp(40px,7vw,72px);line-height:1;filter:drop-shadow(0 12px 12px rgba(0,0,0,.25));transition:transform .45s cubic-bezier(.2,.8,.2,1)}.g figcaption{position:relative}.g:hover{transform:scale(1.025)}.g:hover span{transform:scale(1.18) rotate(-6deg)}.ct.big a,.ct.big div{flex:1 1 230px;justify-content:center;padding:20px 24px;font-size:16px}footer{padding:54px 0 30px;border-top:1px solid var(--ln);color:var(--mut);font-size:14px;text-align:center;background:var(--sf)}footer a{color:var(--ink);font-weight:800}.fg{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:34px;text-align:start;margin-bottom:34px}.fg h4{color:var(--ink);font-size:15px;margin-bottom:12px;font-family:var(--hf)}.fg a,.fg span{display:block;padding:3px 0;color:var(--mut);font-weight:400}.fg a:hover{color:var(--ink)}.fg p{max-width:340px;line-height:1.9}.fl{border-top:1px solid var(--ln);padding-top:22px}.sv-credit{padding:16px;text-align:center;font-size:13px;opacity:.75}.js .rv{opacity:0;translate:0 26px;transition:opacity .8s ease,translate .8s cubic-bezier(.2,.75,.2,1);transition-delay:var(--d,0s)}.js .rv.in{opacity:1;translate:none}.tilt{will-change:transform}@keyframes orbf{0%,100%{transform:translateY(0) rotateX(6deg) rotateY(-8deg)}50%{transform:translateY(-16px) rotateX(-4deg) rotateY(10deg)}}@keyframes bob{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-12px) rotate(3deg)}}@keyframes sp1{from{transform:rotateX(72deg) rotateZ(0)}to{transform:rotateX(72deg) rotateZ(360deg)}}@keyframes sp2{from{transform:rotateY(74deg) rotateZ(0)}to{transform:rotateY(74deg) rotateZ(-360deg)}}@keyframes sp3{from{transform:rotateX(30deg) rotateY(30deg) rotateZ(0)}to{transform:rotateX(30deg) rotateY(30deg) rotateZ(360deg)}}@keyframes fl{0%,100%{transform:translateY(0) translateZ(90px)}50%{transform:translateY(-12px) translateZ(90px)}}@keyframes mq{to{transform:translateX(50%)}}@keyframes pulse{0%,100%{box-shadow:0 0 0 4px var(--pa)}50%{box-shadow:0 0 0 9px transparent}}@keyframes scr{0%{transform:translateY(0);opacity:1}100%{transform:translateY(14px);opacity:0}}.s-noir .card,.s-noir .it,.s-noir .step,.s-noir .plan,.s-noir .stats>div,.s-noir details,.s-noir .rows,.s-noir .ev,.s-noir .tw,.s-noir .ct a,.s-noir .ct div{box-shadow:none}.s-noir .btn,.s-noir .ncta{background:linear-gradient(135deg,var(--g1),var(--g2));letter-spacing:.01em}.s-noir h2{font-weight:700}.s-noir .ey{background:transparent;border-color:var(--p)}.s-noir .hero h1{font-weight:700}.s-noir .sh:after{content:\"\";display:block;width:70px;height:2px;margin:18px auto 0;background:linear-gradient(90deg,transparent,var(--p),transparent)}.s-pop .card,.s-pop .it,.s-pop .step,.s-pop .plan,.s-pop .stats>div,.s-pop details,.s-pop .rows,.s-pop .ev,.s-pop .tw,.s-pop .ct a,.s-pop .ct div,.s-pop .g{border:3px solid var(--ink);box-shadow:6px 6px 0 var(--ink)}.s-pop .card:hover,.s-pop .it:hover{box-shadow:9px 9px 0 var(--ink);transform:translate(-2px,-2px)}.s-pop .btn,.s-pop .ncta{border:3px solid var(--ink);box-shadow:5px 5px 0 var(--ink);background:var(--p);color:var(--onp)}.s-pop .btn:hover{box-shadow:8px 8px 0 var(--ink)}.s-pop .btn.o{background:transparent;color:var(--ink)}.s-pop .ey,.s-pop .pts span,.s-pop .pr{border:2px solid var(--ink)}.s-pop .logo i,.s-pop .ii,.s-pop .ic,.s-pop .av,.s-pop .step .n{border:3px solid var(--ink);box-shadow:3px 3px 0 var(--ink)}.s-pop .marq{background:var(--p);border-block:3px solid var(--ink)}.s-pop .mt span{color:var(--onp)}.s-pop .mt span:after{color:var(--ink)}.s-editorial .card,.s-editorial .it,.s-editorial .step,.s-editorial .plan,.s-editorial .stats>div,.s-editorial details,.s-editorial .rows,.s-editorial .ev,.s-editorial .tw,.s-editorial .ct a,.s-editorial .ct div{box-shadow:none;background:transparent;border-width:0;border-top:1px solid var(--ink);border-radius:0}.s-editorial .card:before{display:none}.s-editorial .card:hover,.s-editorial .it:hover{box-shadow:none;transform:none;border-color:var(--p)}.s-editorial h2{text-align:start;font-size:clamp(34px,6vw,64px)}.s-editorial .sh{text-align:start;margin-inline:0;max-width:none}.s-editorial .sub{text-align:start;margin-inline:0}.s-editorial .ey{background:transparent;border:0;padding:0;font-size:13px;letter-spacing:.2em}.s-editorial .ic,.s-editorial .ii{border-radius:0}.s-editorial .stats b{font-size:clamp(44px,9vw,96px);background:none;color:var(--ink);-webkit-text-fill-color:currentColor}.s-editorial .about{text-align:start;margin-inline:0}.s-editorial .pts{justify-content:flex-start}.s-editorial .btn,.s-editorial .ncta{background:var(--ink);color:var(--bg);box-shadow:none;border-radius:0}.s-editorial .btn.o{background:transparent;color:var(--ink)}.s-editorial .gt{background:none;color:var(--p);-webkit-text-fill-color:currentColor;font-style:italic}.s-royal .card,.s-royal .it,.s-royal .step,.s-royal .plan,.s-royal .stats>div,.s-royal details,.s-royal .rows,.s-royal .ev,.s-royal .tw,.s-royal .ct a,.s-royal .ct div{border-color:rgba(212,175,55,.35);box-shadow:inset 0 0 0 4px var(--bg),inset 0 0 0 5px rgba(212,175,55,.25)}.s-royal h2{font-weight:700}.s-royal .sh:after{content:\"\\2756\";display:block;color:var(--ac);font-size:22px;margin-top:10px}.s-royal .hero:after,.s-royal .cta:after{content:\"\";position:absolute;inset:0;z-index:-1;opacity:.5;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Cg fill='none' stroke='%23d4af37' stroke-opacity='.22' stroke-width='1'%3E%3Cpath d='M40 4l9 22 22-9-9 22 22 9-22 9 9 22-22-9-9 22-9-22-22 9 9-22-22-9 22-9-9-22 22 9z'/%3E%3Ccircle cx='40' cy='40' r='7'/%3E%3C/g%3E%3C/svg%3E\");background-size:80px 80px}.s-cyber .card,.s-cyber .it,.s-cyber .step,.s-cyber .plan,.s-cyber .stats>div,.s-cyber details{border-color:rgba(var(--pr),.35);background:linear-gradient(160deg,rgba(255,255,255,.05),rgba(255,255,255,.01))}.s-cyber .gt,.s-cyber .stats b{filter:drop-shadow(0 0 14px var(--pb))}.s-cyber .btn{clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)}.s-cyber .card:after{content:\"\";position:absolute;top:0;inset-inline:0;height:2px;background:linear-gradient(90deg,transparent,var(--p),transparent);opacity:.7}.s-warm .hero{border-radius:0 0 0 0}.s-warm .card,.s-warm .it{box-shadow:0 18px 40px -26px rgba(120,70,30,.4)}.s-warm .ey{background:var(--p);color:var(--onp);border:0}.s-fresh .card,.s-fresh .it,.s-fresh .step,.s-fresh .plan{box-shadow:0 22px 50px -30px var(--pb)}.s-aurora .card,.s-aurora .it,.s-aurora .step,.s-aurora .plan,.s-aurora .stats>div,.s-aurora details,.s-aurora .rows,.s-aurora .tw,.s-aurora .ct a,.s-aurora .ct div{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:none}@media(max-width:900px){.bento{grid-template-columns:repeat(2,1fr)}.bento .s3{grid-column:span 2}.fg{grid-template-columns:1fr 1fr}.fg>div:first-child{grid-column:span 2}.gal.mo{grid-template-columns:repeat(2,1fr)}.gal.mo .g:nth-child(5n+1){grid-column:span 2;grid-row:span 1}.gal.mo .g:nth-child(5n+4){grid-column:auto}}@media(max-width:820px){.mn~.burger{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;border:1px solid var(--ln);background:var(--pl);cursor:pointer;margin-inline-start:auto;order:3}.burger i,.burger i:before,.burger i:after{display:block;width:18px;height:2px;border-radius:2px;background:var(--ink);content:\"\";position:relative;transition:transform .3s,background .3s}.burger i:before{position:absolute;top:-6px}.burger i:after{position:absolute;top:6px}.mn:checked~.burger i{background:transparent}.mn:checked~.burger i:before{top:0;transform:rotate(45deg)}.mn:checked~.burger i:after{top:0;transform:rotate(-45deg)}.mn~.links{display:none;position:absolute;top:100%;inset-inline:0;flex-direction:column;align-items:stretch;gap:2px;background:var(--bg);border-bottom:1px solid var(--ln);padding:12px 18px 18px;margin:0;max-height:75vh;overflow:auto;box-shadow:0 30px 40px -20px rgba(0,0,0,.45)}.mn:checked~.links{display:flex}.mn~.links a{padding:12px 14px;font-size:15px}.mn~.ncta{display:none}.h-split .hw,.h-poster .hw{grid-template-columns:1fr;text-align:center}.h-split p,.h-poster p{margin-inline:auto}.h-split .btns,.h-poster .btns{justify-content:center}.h-split .hv{order:-1;min-height:260px}.h-poster .hv{display:none}.hv .orb{width:min(62vw,280px)}.ab,.bk{grid-template-columns:1fr}.abv{max-height:240px}.bk .art{max-height:220px}.bk.rev .art{order:0}.bk h2{text-align:center}.bk .pts,.ab .pts{justify-content:center}.ab .about{text-align:center}.s-editorial .sh{text-align:center}.s-editorial h2,.s-editorial .sub{text-align:center}}@media(max-width:560px){.bento{grid-template-columns:1fr}.bento .s2,.bento .s3{grid-column:auto}.bento .s3{display:block}.bento .s3 .ic{margin-bottom:18px}.menu{grid-template-columns:1fr}.c1{inset-inline-start:0}.c2{inset-inline-end:0}.fg{grid-template-columns:1fr}.fg>div:first-child{grid-column:auto}.logo span{max-width:46vw;overflow:hidden;text-overflow:ellipsis}.wrap{padding:0 18px}.it{padding:16px}.ii{width:50px;height:50px}.stats{grid-template-columns:1fr 1fr}.hero h1{font-size:clamp(32px,9.4vw,46px)}}@media(prefers-reduced-motion:reduce){*,:before,:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}.js .rv{opacity:1;translate:none}}@media print{.prog,.fx,nav,.scr{display:none!important}.js .rv{opacity:1;translate:none}}.hero>.wv{position:absolute;bottom:-1px;left:0;right:0;width:100%;z-index:0;pointer-events:none}.fg.n2{grid-template-columns:1.5fr 1fr}.fg.n1{grid-template-columns:1fr;text-align:center}.fg.n1 p{margin-inline:auto}.hero{--fxbg:var(--bg)}.hero.dk{--hc:#fff;--hm:rgba(255,255,255,.82);--fxbg:#0a0b14;--hb:radial-gradient(ellipse 80% 60% at 85% -10%,var(--pb),transparent 60%),#0a0b14;--glass:rgba(255,255,255,.1);--ln:rgba(255,255,255,.2);--ringc:rgba(255,255,255,.24)}.hero.lt{--hc:var(--ink);--hm:var(--mut);--fxbg:var(--bg);--hb:radial-gradient(ellipse 80% 60% at 85% -10%,var(--pa),transparent 60%),var(--bg)}.hero.dk .btn.o,.hero.lt .btn.o{color:inherit}.orb.ph{width:min(78vw,400px);aspect-ratio:4/5;animation:none}.hp{position:absolute;inset:0;border-radius:calc(var(--r)*2);overflow:hidden;background:linear-gradient(150deg,var(--g1),var(--g2));display:grid;place-items:center;box-shadow:0 40px 80px -30px var(--pb);transform:rotate(-2deg);animation:orbf 9s ease-in-out infinite}.hp:after{content:\"\";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);pointer-events:none;z-index:2}.hp .o-em{font-size:clamp(66px,14vw,110px)}.hp img,.g img,.bk .art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;z-index:1}.g img~figcaption{position:absolute;z-index:2;inset:auto 0 0 0;padding:26px 14px 12px;background:linear-gradient(0deg,rgba(0,0,0,.72),transparent);color:#fff}.g img~figcaption{text-align:center}.g:hover img{transform:scale(1.06)}.g img{transition:transform .6s cubic-bezier(.2,.8,.2,1)}.hero.dk .gt{background-image:linear-gradient(100deg,#fff,var(--ac) 60%,#fff)}";
  var RUNTIME = "(function(){\"use strict\";\nvar d=document,w=window,R=d.documentElement,rm=false;\ntry{rm=w.matchMedia(\"(prefers-reduced-motion:reduce)\").matches}catch(e){}\nR.classList.add(\"js\");\nfunction Q(s,p){return Array.prototype.slice.call((p||d).querySelectorAll(s))}\nfunction tr(f){try{f()}catch(e){}}\n/* ---- fonts (non-blocking, optional) ---- */\ntr(function(){\n var F={vaz:\"https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v32.0.0/Vazirmatn-font-face.css\",ami:\"https://cdn.jsdelivr.net/npm/@fontsource/amiri@5/arabic-400.css\",ami7:\"https://cdn.jsdelivr.net/npm/@fontsource/amiri@5/arabic-700.css\",lal:\"https://cdn.jsdelivr.net/npm/@fontsource/lalezar@5/arabic-400.css\"};\n var m=d.querySelector('meta[name=\"sv-fonts\"]');if(!m)return;\n m.content.split(\",\").forEach(function(k){if(F[k]){var l=d.createElement(\"link\");l.rel=\"stylesheet\";l.href=F[k];d.head.appendChild(l)}});\n});\n/* ---- reveal ---- */\nvar rv=Q(\".rv\");\nQ(\".stg\").forEach(function(s){Q(\".rv\",s).forEach(function(c,i){c.style.setProperty(\"--d\",(i*.09)+\"s\")})});\nfunction showAll(){rv.forEach(function(e){e.classList.add(\"in\")})}\ntr(function(){\n if(rm||!(\"IntersectionObserver\" in w)){showAll();return}\n var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add(\"in\");io.unobserve(e.target)}})},{threshold:.1,rootMargin:\"0px 0px -5% 0px\"});\n rv.forEach(function(e){io.observe(e)});\n setTimeout(showAll,6000);\n});\n/* ---- counters ---- */\nfunction cnt(el){tr(function(){\n var t=el.textContent,m=/[0-9۰-۹٠-٩][0-9۰-۹٠-٩,٬٫.]*/.exec(t);if(!m)return;\n var s=m[0],isFa=/[۰-۹]/.test(s),isAr=/[٠-٩]/.test(s),grp=/[,٬]/.test(s);\n var n=parseFloat(s.replace(/[۰-۹]/g,function(c){return c.charCodeAt(0)-1776}).replace(/[٠-٩]/g,function(c){return c.charCodeAt(0)-1632}).replace(/[,٬]/g,\"\").replace(\"٫\",\".\"));\n if(!isFinite(n)||n<=0||n>1e9)return;\n var dec=/[.٫]\\d/.test(s)?1:0,t0=null,dur=1500;\n function fmt(v){var x=dec?v.toFixed(1):String(Math.round(v));if(grp)x=x.replace(/\\B(?=(\\d{3})+(?!\\d))/g,isFa||isAr?\"٬\":\",\");if(isFa)x=x.replace(/\\d/g,function(c){return \"۰۱۲۳۴۵۶۷۸۹\".charAt(+c)});return x}\n function step(ts){if(!t0)t0=ts;var p=Math.min(1,(ts-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=t.replace(s,fmt(n*e));if(p<1)requestAnimationFrame(step);else el.textContent=t}\n el.textContent=t.replace(s,fmt(0));requestAnimationFrame(step);\n})}\ntr(function(){var cs=Q(\".cnt\");if(!cs.length)return;\n if(rm||!(\"IntersectionObserver\" in w))return;\n var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){io.unobserve(e.target);cnt(e.target)}})},{threshold:.4});cs.forEach(function(c){io.observe(c)})});\n/* ---- nav / progress / scrollspy ---- */\ntr(function(){\n var bar=Q(\".prog\")[0],nav=Q(\"nav\")[0],tk=false;\n function sc(){tk=false;var h=R.scrollHeight-w.innerHeight,y=w.pageYOffset||R.scrollTop||0;if(bar)bar.style.transform=\"scaleX(\"+(h>0?Math.min(1,y/h):0)+\")\";if(nav)nav.classList.toggle(\"sc\",y>20)}\n w.addEventListener(\"scroll\",function(){if(!tk){tk=true;requestAnimationFrame(sc)}},{passive:true});sc();\n var mn=d.getElementById(\"mn\");\n Q(\".links a\").forEach(function(a){a.addEventListener(\"click\",function(){if(mn)mn.checked=false})});\n if(\"IntersectionObserver\" in w){\n  var map={};Q(\".links a\").forEach(function(a){var h=a.getAttribute(\"href\");if(h&&h.charAt(0)===\"#\"&&h.length>1)map[h.slice(1)]=a});\n  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){Q(\".links a.on\").forEach(function(x){x.classList.remove(\"on\")});var a=map[e.target.id];if(a)a.classList.add(\"on\")}})},{rootMargin:\"-45% 0px -50% 0px\"});\n  Object.keys(map).forEach(function(id){var s=d.getElementById(id);if(s)io.observe(s)});\n }\n});\n/* ---- tilt + spotlight ---- */\ntr(function(){\n var fine=w.matchMedia&&w.matchMedia(\"(hover:hover) and (pointer:fine)\").matches;\n Q(\".card,.it,.plan,.step,.stats>div\").forEach(function(el){\n  el.addEventListener(\"pointermove\",function(e){var r=el.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;el.style.setProperty(\"--mx\",x+\"px\");el.style.setProperty(\"--my\",y+\"px\");\n   if(fine&&!rm&&el.classList.contains(\"tilt\")){var rx=((y/r.height)-.5)*-7,ry=((x/r.width)-.5)*7;el.style.transform=\"perspective(900px) rotateX(\"+rx.toFixed(2)+\"deg) rotateY(\"+ry.toFixed(2)+\"deg) translateZ(0)\"}});\n  el.addEventListener(\"pointerleave\",function(){el.style.transform=\"\"});\n });\n});\n/* ---- hero effects ---- */\nfunction rgb(c){var cv=d.createElement(\"canvas\");cv.width=cv.height=1;var x=cv.getContext(\"2d\");x.fillStyle=\"#000\";x.fillStyle=c;x.fillRect(0,0,1,1);var p=x.getImageData(0,0,1,1).data;return [p[0],p[1],p[2]]}\nfunction cv(n,h){var s=getComputedStyle(h||d.body).getPropertyValue(n).trim();return s||\"#888\"}\nvar PTR={x:.5,y:.5,on:false};\nw.addEventListener(\"pointermove\",function(e){PTR.x=e.clientX/Math.max(1,w.innerWidth);PTR.y=e.clientY/Math.max(1,w.innerHeight);PTR.on=true},{passive:true});\nfunction FX(host){\n var kind=host.getAttribute(\"data-fx\"),shape=host.getAttribute(\"data-shape\")||\"icosa\";\n var c=host.querySelector(\"canvas\");if(!c){c=d.createElement(\"canvas\");c.setAttribute(\"aria-hidden\",\"true\");host.appendChild(c)}\n var W=1,H=1,dpr=Math.min(w.devicePixelRatio||1,(w.innerWidth<700?1.5:1.75)),vis=true,raf=0,t0=performance.now(),gl=null,ctx=null,draw=null;\n var C1=rgb(cv(\"--g1\",host)),C2=rgb(cv(\"--g2\",host)),C3=rgb(cv(\"--g3\",host)),BG=rgb(cv(\"--fxbg\",host)),dark=(BG[0]+BG[1]+BG[2])<330;\n function col(a,al){return \"rgba(\"+a[0]+\",\"+a[1]+\",\"+a[2]+\",\"+al+\")\"}\n function size(){var r=host.getBoundingClientRect();W=Math.max(2,Math.round(r.width));H=Math.max(2,Math.round(r.height));c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}\n function rnd(a,b){return a+Math.random()*(b-a)}\n /* aurora (WebGL) */\n function aurora(){\n  gl=c.getContext(\"webgl\",{antialias:false,alpha:false,powerPreference:\"low-power\"});if(!gl)return false;\n  function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw 1;return o}\n  var vs=\"attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}\";\n  var fs=\"precision mediump float;uniform vec2 r;uniform float t;uniform vec3 c1,c2,c3,bg;uniform vec2 m;uniform float k;\"+\n  \"float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\"+\n  \"float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}\"+\n  \"float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}\"+\n  \"void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/min(r.x,r.y);float s=t*.06;\"+\n  \"float q=fb(p*1.3+vec2(s,-s*.8)+(m-.5)*.35);float q2=fb(p*2.1+vec2(-s*1.2,s)+q*1.7);\"+\n  \"vec3 col=bg;col=mix(col,c1,smoothstep(.2,.8,q)*.8*k);col=mix(col,c2,smoothstep(.3,.9,q2)*.65*k*(1.1-uv.y*.6));col=mix(col,c3,smoothstep(.45,1.,q*q2*2.2)*.5*k);\"+\n  \"col=mix(col,bg,smoothstep(.55,1.,uv.y)*.55);gl_FragColor=vec4(col,1.);}\";\n  var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw 1;gl.useProgram(pr);\n  var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);var a=gl.getAttribLocation(pr,\"a\");gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);\n  var u=function(n){return gl.getUniformLocation(pr,n)},f=function(a){return [a[0]/255,a[1]/255,a[2]/255]};\n  gl.uniform3fv(u(\"c1\"),f(C1));gl.uniform3fv(u(\"c2\"),f(C2));gl.uniform3fv(u(\"c3\"),f(C3));gl.uniform3fv(u(\"bg\"),f(BG));gl.uniform1f(u(\"k\"),dark?.9:.5);\n  var ur=u(\"r\"),ut=u(\"t\"),um=u(\"m\");\n  draw=function(t){gl.viewport(0,0,c.width,c.height);gl.uniform2f(ur,c.width,c.height);gl.uniform1f(ut,t);gl.uniform2f(um,PTR.x,1-PTR.y);gl.drawArrays(gl.TRIANGLES,0,3)};\n  return true;\n }\n /* particles / constellation */\n function particles(){\n  ctx=c.getContext(\"2d\");var N=Math.round(Math.min(90,Math.max(26,W*H/14000))),P=[],i;\n  function init(){P=[];for(i=0;i<N;i++)P.push({x:rnd(0,W),y:rnd(0,H),vx:rnd(-.25,.25),vy:rnd(-.25,.25),r:rnd(1,2.4)})}init();\n  draw=function(t){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);var mx=PTR.x*W,my=(PTR.y*w.innerHeight)-host.getBoundingClientRect().top,j,k;\n   for(j=0;j<P.length;j++){var p=P[j];p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>W)p.vx*=-1;if(p.y<0||p.y>H)p.vy*=-1;\n    var dx=mx-p.x,dy=my-p.y,dd=dx*dx+dy*dy;if(PTR.on&&dd<20000){p.x-=dx*.0016;p.y-=dy*.0016}\n    ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.283);ctx.fillStyle=col(j%2?C1:C2,.9);ctx.fill();\n    for(k=j+1;k<P.length;k++){var q=P[k],ax=p.x-q.x,ay=p.y-q.y,ad=ax*ax+ay*ay;if(ad<12100){ctx.strokeStyle=col(C1,(1-ad/12100)*.38);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke()}}}};\n  return true;\n }\n /* 3D wireframe shape */\n function mesh(kind){var V=[],E=[],i,j;\n  if(kind===\"cube\"){for(i=0;i<8;i++)V.push([(i&1)?1:-1,(i&2)?1:-1,(i&4)?1:-1]);for(i=0;i<8;i++)for(j=i+1;j<8;j++){var df=(i^j);if(df===1||df===2||df===4)E.push([i,j])}}\n  else if(kind===\"torus\"){var U=22,Vn=12,R1=1,R2=.42;for(i=0;i<U;i++)for(j=0;j<Vn;j++){var a=i/U*6.2832,b=j/Vn*6.2832;V.push([(R1+R2*Math.cos(b))*Math.cos(a),(R1+R2*Math.cos(b))*Math.sin(a),R2*Math.sin(b)])}for(i=0;i<U;i++)for(j=0;j<Vn;j++){E.push([i*Vn+j,i*Vn+(j+1)%Vn]);E.push([i*Vn+j,((i+1)%U)*Vn+j])}}\n  else if(kind===\"sphere\"){var La=9,Lo=18;for(i=1;i<La;i++)for(j=0;j<Lo;j++){var th=i/La*3.1416,ph=j/Lo*6.2832;V.push([Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph)])}for(i=0;i<La-1;i++)for(j=0;j<Lo;j++){E.push([i*Lo+j,i*Lo+(j+1)%Lo]);if(i<La-2)E.push([i*Lo+j,(i+1)*Lo+j])}}\n  else if(kind===\"knot\"){var Nn=140;for(i=0;i<Nn;i++){var tt=i/Nn*6.2832;V.push([(2+Math.cos(3*tt))*Math.cos(2*tt)*.42,(2+Math.cos(3*tt))*Math.sin(2*tt)*.42,Math.sin(3*tt)*.42])}for(i=0;i<Nn;i++)E.push([i,(i+1)%Nn])}\n  else{var ph2=(1+Math.sqrt(5))/2,raw=[[-1,ph2,0],[1,ph2,0],[-1,-ph2,0],[1,-ph2,0],[0,-1,ph2],[0,1,ph2],[0,-1,-ph2],[0,1,-ph2],[ph2,0,-1],[ph2,0,1],[-ph2,0,-1],[-ph2,0,1]];raw.forEach(function(v){var l=Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]);V.push([v[0]/l*1.2,v[1]/l*1.2,v[2]/l*1.2])});\n   for(i=0;i<12;i++)for(j=i+1;j<12;j++){var dx=V[i][0]-V[j][0],dy=V[i][1]-V[j][1],dz=V[i][2]-V[j][2];if(Math.sqrt(dx*dx+dy*dy+dz*dz)<1.3)E.push([i,j])}}\n  return {V:V,E:E}}\n function shape3d(){\n  ctx=c.getContext(\"2d\");var M=mesh(shape),M2=mesh(shape===\"cube\"?\"icosa\":\"cube\"),dust=[],i;for(i=0;i<46;i++)dust.push({x:rnd(0,1),y:rnd(0,1),z:rnd(.2,1),s:rnd(.3,1)});\n  function proj(M,ax,ay,sc,cx,cy,t){var o=[],ca=Math.cos(ax),sa=Math.sin(ax),cb=Math.cos(ay),sb=Math.sin(ay);M.V.forEach(function(v){var x=v[0],y=v[1]*ca-v[2]*sa,z=v[1]*sa+v[2]*ca,x2=x*cb+z*sb,z2=-x*sb+z*cb,f=3.2/(3.2+z2);o.push([cx+x2*sc*f,cy+y*sc*f,z2])});return o}\n  function wire(M,o,cA,cB,al,lw){M.E.forEach(function(e){var p=o[e[0]],q=o[e[1]],z=(p[2]+q[2])/2,a=al*(.35+.65*((z+1.6)/3.2));var g=ctx.createLinearGradient(p[0],p[1],q[0],q[1]);g.addColorStop(0,col(cA,a));g.addColorStop(1,col(cB,a));ctx.strokeStyle=g;ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke()});\n   o.forEach(function(p){ctx.beginPath();ctx.arc(p[0],p[1],1.6+(p[2]+1.5)*.55,0,6.283);ctx.fillStyle=col(cB,Math.min(1,al+.2));ctx.fill()})}\n  draw=function(t){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation=dark?\"lighter\":\"source-over\";\n   var wide=W>780,cx=wide?W*.7:W*.5,cy=wide?H*.5:H*.32,sc=Math.min(W,H)*(wide?.36:.3),px=(PTR.x-.5),py=(PTR.y-.5);\n   var o=proj(M,t*.25+py*.6,t*.38+px*.9,sc,cx,cy,t);wire(M,o,C1,C2,dark?.75:.9,1.2);\n   var o2=proj(M2,-t*.3,t*.22,sc*.34,cx+Math.cos(t*.5)*sc*1.25,cy+Math.sin(t*.5)*sc*.5,t);wire(M2,o2,C2,C3,dark?.6:.8,1);\n   dust.forEach(function(s){var y=((s.y-t*.012*s.z)%1+1)%1;ctx.beginPath();ctx.arc(s.x*W,y*H,s.s*1.6,0,6.283);ctx.fillStyle=col(C1,.12+.3*s.z);ctx.fill()});\n   ctx.globalCompositeOperation=\"source-over\"};\n  return true;\n }\n /* waves */\n function waves(){ctx=c.getContext(\"2d\");\n  draw=function(t){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);var L=[[C1,.22,.62,.9,.7],[C2,.2,.7,1.2,1.1],[C3,.18,.78,1.5,1.5],[C1,.3,.86,1.9,2]],i,x;\n   L.forEach(function(l,i){ctx.beginPath();ctx.moveTo(0,H);for(x=0;x<=W;x+=8){var y=H*l[2]+Math.sin(x*.006*l[3]+t*.5*l[3]+i)*H*.04+Math.sin(x*.013+t*.3+i*2)*H*.018;ctx.lineTo(x,y)}ctx.lineTo(W,H);ctx.closePath();var g=ctx.createLinearGradient(0,H*l[2]-30,0,H);g.addColorStop(0,col(l[0],l[1]));g.addColorStop(1,col(l[0],.03));ctx.fillStyle=g;ctx.fill()})};\n  return true}\n /* bokeh */\n function bokeh(){ctx=c.getContext(\"2d\");var B=[],N=Math.round(Math.min(26,Math.max(12,W/50))),i,cs=[C1,C2,C3];for(i=0;i<N;i++)B.push({x:rnd(0,1),y:rnd(0,1.1),r:rnd(14,70),s:rnd(.01,.035),c:cs[i%3],a:rnd(.1,.34),ph:rnd(0,6.28)});\n  draw=function(t){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);B.forEach(function(b){var y=((b.y-t*b.s*.35)%1.15+1.15)%1.15-.05,x=b.x+Math.sin(t*.4+b.ph)*.02,g=ctx.createRadialGradient(x*W,y*H,0,x*W,y*H,b.r);g.addColorStop(0,col(b.c,b.a));g.addColorStop(.7,col(b.c,b.a*.5));g.addColorStop(1,col(b.c,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(x*W,y*H,b.r,0,6.283);ctx.fill()})};\n  return true}\n /* retro 3D grid */\n function grid(){ctx=c.getContext(\"2d\");var S=[],i;for(i=0;i<60;i++)S.push([rnd(0,1),rnd(0,.55),rnd(.4,1.4)]);\n  draw=function(t){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);var hy=H*.58,i,g;\n   S.forEach(function(s){ctx.fillStyle=col(C1,.25+.5*Math.abs(Math.sin(t*s[2]+s[0]*9)));ctx.fillRect(s[0]*W,s[1]*H,1.4,1.4)});\n   g=ctx.createRadialGradient(W*.5,hy,0,W*.5,hy,Math.min(W,H)*.5);g.addColorStop(0,col(C2,.55));g.addColorStop(.5,col(C1,.16));g.addColorStop(1,col(C1,0));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);\n   ctx.beginPath();ctx.arc(W*.5,hy-Math.min(W,H)*.05,Math.min(W,H)*.16,3.1416,6.283);var sg=ctx.createLinearGradient(0,hy-Math.min(W,H)*.2,0,hy);sg.addColorStop(0,col(C2,.95));sg.addColorStop(1,col(C3,.85));ctx.fillStyle=sg;ctx.fill();\n   ctx.lineWidth=1.2;for(i=0;i<16;i++){var z=((i+(t*.45)%1)/16),y=hy+Math.pow(z,2.2)*(H-hy);ctx.strokeStyle=col(C1,.15+z*.55);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}\n   for(i=-12;i<=12;i++){ctx.strokeStyle=col(C1,.35);ctx.beginPath();ctx.moveTo(W*.5+i*W*.012,hy);ctx.lineTo(W*.5+i*W*.16,H);ctx.stroke()}};\n  return true}\n var ok=false;\n try{size();ok=kind===\"aurora\"?aurora():kind===\"particles\"?particles():kind===\"shape\"?shape3d():kind===\"waves\"?waves():kind===\"bokeh\"?bokeh():kind===\"grid\"?grid():false}catch(e){ok=false}\n if(!ok){host.classList.add(\"nofx\");return}\n function frame(now){raf=0;if(!vis||d.hidden)return;draw((now-t0)/1000);if(!rm)raf=requestAnimationFrame(frame)}\n function kick(){if(!raf&&vis&&!d.hidden)raf=requestAnimationFrame(frame)}\n draw(2.2);\n if(!rm){\n  tr(function(){new IntersectionObserver(function(es){vis=es[0].isIntersecting;if(vis)kick()},{threshold:0}).observe(host)});\n  d.addEventListener(\"visibilitychange\",kick);kick();\n }\n var rs=0;\n w.addEventListener(\"resize\",function(){clearTimeout(rs);rs=setTimeout(function(){tr(function(){size();if(kind===\"particles\"||kind===\"bokeh\")FXinit(host);draw((performance.now()-t0)/1000)})},150)});\n function FXinit(){}\n}\ntr(function(){Q(\"[data-fx]\").forEach(function(h){tr(function(){FX(h)})})});\n/* ---- broken photo => remove, emoji fallback shows ---- */\ntr(function(){Q(\"img[data-ph]\").forEach(function(i){function bad(){tr(function(){i.remove()})}i.addEventListener(\"error\",bad);if(i.complete&&i.naturalWidth===0)bad()})});\n/* ---- parallax on hero visual ---- */\ntr(function(){if(rm)return;var hv=Q(\".hv\")[0];if(!hv)return;var tk=false;w.addEventListener(\"scroll\",function(){if(!tk){tk=true;requestAnimationFrame(function(){tk=false;var y=w.pageYOffset||0;if(y<900)hv.style.transform=\"translateY(\"+(y*.12).toFixed(1)+\"px)\"})}},{passive:true})});\n})();";
  function norm360(h) { return ((h % 360) + 360) % 360; }
  function rgbOf(h, s, l) {
    h = norm360(h) / 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    function f(t) { t = (t + 1) % 1; return Math.round(255 * (t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p)); }
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
  }
  function ha(h, s, l, a) { var c = rgbOf(h, s, l); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  var SANS = "Vazirmatn,Vazir,IRANSans,Tahoma,'Segoe UI','Noto Sans Arabic','Noto Naskh Arabic',system-ui,sans-serif";
  var SERIF = "Amiri,'Noto Naskh Arabic','Droid Arabic Naskh','Times New Roman',serif";
  var LALE = "Lalezar,Vazirmatn,Vazir,Tahoma,'Noto Sans Arabic',system-ui,sans-serif";

  /* رنگ‌ها و فونت‌های یک طرح ⇒ متن :root */
  function palette(c) {
    var S = STYLES[c.style], k = hsl(c.color), H = k.h, sat = Math.max(36, Math.min(100, k.s)), d = c.dark, v = {}, th = c.theme;
    var g2h = H + (S.s2 || 0), g3h = H + (S.s3 || 0);
    var accH = th.accent ? hsl(th.accent).h : g2h;
    if (d) {
      var bgS = S.bgS == null ? 40 : S.bgS, bgL = S.bgL == null ? 6 : S.bgL, l = Math.max(Math.min(k.l, 70), 58), s = Math.max(sat, 55);
      v.bg = hs(H, bgS, bgL); v.sf = hs(H, Math.max(bgS - 6, 6), bgL + 4); v.sf2 = hs(H, Math.max(bgS - 8, 6), bgL + 8);
      v.ink = hs(H, 24, 95); v.mut = hs(H, 12, 72); v.ln = "rgba(255,255,255,.12)";
      v.p = hs(H, s, l); v.pd = hs(H, s, Math.max(l - 22, 34)); v.pl = "rgba(255,255,255,.07)";
      v.g1 = v.p; v.g2 = hs(g2h, s, Math.min(l + 2, 68)); v.g3 = hs(g3h, s, Math.min(l + 4, 70));
      v.ac = th.accent || hs(accH, s, Math.min(l + 6, 72));
      v.card = "rgba(255,255,255,.045)"; v.cardb = "rgba(255,255,255,.11)"; v.glass = "rgba(255,255,255,.08)";
      v.navbg = ha(H, bgS, bgL, 0.72); v.ringc = "rgba(255,255,255,.24)"; v.sh = "none";
      v.hb = "radial-gradient(ellipse 80% 60% at 85% -10%," + ha(H, s, l, 0.28) + ",transparent 60%),radial-gradient(ellipse 70% 60% at 0% 100%," + ha(g2h, s, l, 0.18) + ",transparent 60%),var(--bg)";
      v.hc = v.ink; v.hm = hs(H, 14, 78);
      v.onp = (l > 62 ? "#12100e" : "#ffffff");
    } else {
      var Hb = c.style === "pop" ? 44 : c.style === "editorial" ? 38 : H, Sb = c.style === "pop" ? 100 : c.style === "editorial" ? 26 : c.style === "fresh" ? 34 : 46, Lb = c.style === "pop" ? 96 : c.style === "editorial" ? 96 : c.style === "fresh" ? 99 : 97.5;
      var lp = Math.max(30, Math.min(k.l, 58)), sp = Math.max(sat, 42);
      v.bg = hs(Hb, Sb, Lb); v.sf = hs(Hb, Sb, Lb - 3.2); v.sf2 = hs(Hb, Sb, Lb - 6.4);
      v.ink = c.style === "editorial" ? hs(H, 8, 8) : hs(H, 34, 11); v.mut = hs(H, 12, 34); v.ln = hs(Hb, Math.min(Sb, 30), 85);
      v.p = hs(H, sp, lp); v.pd = hs(H, sp, Math.max(lp - 16, 20)); v.pl = hs(H, Math.min(sp, 70), 94);
      v.g1 = v.p; v.g2 = hs(g2h, sp, Math.min(lp + 4, 60)); v.g3 = hs(g3h, sp, Math.min(lp + 6, 62));
      v.ac = th.accent || hs(accH, sp, Math.min(lp, 44));
      v.card = c.style === "pop" ? "#ffffff" : hs(Hb, Math.min(Sb, 40), Math.min(Lb + 1.5, 100)); v.cardb = hs(Hb, Math.min(Sb, 30), 87);
      v.glass = "rgba(255,255,255,.7)"; v.navbg = hs(Hb, Sb, Lb) .replace("hsl(", "hsla(").replace(")", ",.82)"); v.ringc = ha(H, 40, 40, 0.3);
      v.sh = "0 18px 40px -26px " + ha(H, 50, 25, 0.4);
      v.hb = c.style === "pop" ? "linear-gradient(180deg," + hs(H, 100, 92) + "," + hs(Hb, 100, 96) + ")" : c.style === "editorial" ? "var(--bg)" : "radial-gradient(ellipse 80% 70% at 80% -10%," + ha(H, sp, 60, 0.28) + ",transparent 62%),radial-gradient(ellipse 70% 60% at 0% 100%," + ha(g2h, sp, 62, 0.2) + ",transparent 60%),var(--bg)";
      v.hc = v.ink; v.hm = hs(H, 12, 30);
      v.onp = (lp > 62 ? "#1b1b1b" : "#ffffff");
    }
    var pr = rgbOf(H, d ? Math.max(sat, 55) : sp, d ? Math.max(Math.min(k.l, 70), 58) : lp);
    var rad = th.radius !== null ? th.radius : S.r;
    var hf = th.font === "serif" || th.font === "mixed" ? SERIF : S.hf === "serif" ? SERIF : S.hf === "lal" ? LALE : SANS;
    var hw = hf === LALE ? 400 : hf === SERIF ? 700 : 800;
    var o = ":root{--bg:" + v.bg + ";--sf:" + v.sf + ";--sf2:" + v.sf2 + ";--ink:" + v.ink + ";--mut:" + v.mut + ";--ln:" + v.ln + ";--p:" + v.p + ";--pd:" + v.pd + ";--pl:" + v.pl + ";--onp:" + v.onp + ";--ac:" + v.ac +
      ";--onac:#fff;--g1:" + v.g1 + ";--g2:" + v.g2 + ";--g3:" + v.g3 + ";--pa:" + ha(H, sat, d ? 62 : 50, d ? 0.26 : 0.2) + ";--pb:" + ha(H, sat, d ? 62 : 50, d ? 0.5 : 0.42) + ";--pr:" + pr.join(",") +
      ";--card:" + v.card + ";--cardb:" + v.cardb + ";--glass:" + v.glass + ";--navbg:" + v.navbg + ";--ringc:" + v.ringc + ";--sh:" + v.sh + ";--hb:" + v.hb + ";--hc:" + v.hc + ";--hm:" + v.hm +
      ";--r:" + rad + "px;--hf:" + hf + ";--hw:" + hw + ";color-scheme:" + (d ? "dark" : "light") + "}";
    if (th.font === "serif") o += "body{font-family:" + SERIF + ";font-size:17px}";
    if (th.space === "compact") o += "section{padding:44px 0}.hero{padding:52px 0 60px}";
    if (th.space === "airy") o += "section{padding:clamp(80px,11vw,140px) 0}";
    return o;
  }
  function css(c) { return STYLE_CSS + palette(c); }

  /* ---------- ساخت بخش‌ها ---------- */
  var IDS = { about: "about", features: "features", list: "list", gallery: "gallery", stats: "stats", testimonials: "reviews", faq: "faq", hours: "hours", event: "event", contact: "contact" };

  function phImg(u, alt) { if (AM_IMG_ASK.test(u)) return ""; return '<img data-ph="1" src="' + esc(u) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async">'; }
  function hl(t) { /* دو کلمهٔ آخرِ تیتر با گرادیان */
    var w = String(t).split(" ").filter(Boolean);
    if (w.length < 3) return esc(t);
    var n = w.length >= 6 ? 2 : 1;
    return esc(w.slice(0, -n).join(" ")) + ' <span class="gt">' + esc(w.slice(-n).join(" ")) + "</span>";
  }
  function spans3(n) { /* چیدمان بنتو روی ۳ ستون بدون حفره */
    var a = [], i; for (i = 0; i < n; i++) a.push(1);
    if (n % 3 === 1 && n > 1) a[n - 1] = 3; else if (n % 3 === 2) a[n - 2 >= 0 ? n - 2 : 0] = 2;
    if (n === 1) a[0] = 3;
    return a;
  }
  function mqHtml(words) {
    var len = words.reduce(function (s, x) { return s + x.length * 11 + 70; }, 0) || 1, rep = Math.max(2, Math.ceil(2600 / len));
    var half = ""; for (var i = 0; i < rep; i++) half += words.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("");
    return '<div class="marq" aria-hidden="true"><div class="mt">' + half + half + "</div></div>";
  }
  var WAVE = '<svg class="wv" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 44C200 84 420 2 720 40s520 42 720 -6V80H0z" fill="WAVEFILL"/></svg>';

  function build(c) {
    var T = TEMPLATES[c.template], S0 = STYLES[c.style], secs = [], nav = [], S = {}, idx = 0;
    var hv = c.hero.photo ? "split" : c.theme.hero2, bgk = c.theme.bg || S0.bg, shp = c.theme.shape || S0.shape;

    S.hero = function () {
      var to = "#" + (T.ctaTo === "event" ? "event" : T.ctaTo);
      var present = (T.ctaTo === "list" && c.list.items.length) || (T.ctaTo === "contact" && hasContact(c)) || (T.ctaTo === "event" && hasEvent(c));
      var b = present ? '<a class="btn" href="' + to + '">' + esc(c.hero.cta) + "</a>" : "";
      if (c.hero.cta2 && hasContact(c) && T.ctaTo !== "contact") b += '<a class="btn o" href="#contact">' + esc(c.hero.cta2) + "</a>";
      var text = (c.tagline ? '<span class="eyebrow rv">' + esc(c.tagline) + "</span>" : "") + '<h1 class="rv">' + hl(c.hero.title) + "</h1>" + (c.hero.subtitle ? '<p class="rv">' + esc(c.hero.subtitle) + "</p>" : "") + (b ? '<div class="btns rv">' + b + "</div>" : "");
      var chips = (c.about.points.length >= 2 ? c.about.points : c.features.items.map(function (x) { return x.title; })).slice(0, 3).map(function (x, i) { return '<b class="chip c' + (i + 1) + '">' + esc(x.length > 26 ? x.slice(0, 25) + "…" : x) + "</b>"; }).join("");
      var art = c.hero.photo ?
        '<div class="hv" aria-hidden="true"><div class="orb ph"><div class="hp"><span class="o-em">' + esc(c.hero.emoji || T.icons[0]) + '</span>' + phImg(c.hero.photo, "") + "</div>" + chips + "</div></div>" :
        '<div class="hv" aria-hidden="true"><div class="orb"><i class="o-ring r2"></i><i class="o-ring r3"></i><div class="o-core"><span class="o-em">' + esc(c.hero.emoji || T.icons[0]) + '</span></div><i class="o-ring r1"></i>' + chips + "</div></div>";
      var fx = bgk !== "none" ? '<div class="fx" data-fx="' + bgk + '"' + (bgk === "shape" ? ' data-shape="' + shp + '"' : "") + "></div>" : "";
      var wave = S0.wave ? WAVE.replace("WAVEFILL", c.marquee.length ? "var(--sf)" : "var(--bg)") : "";
      return '<header class="hero h-' + hv + '">' + fx + '<div class="wrap"><div class="hw"><div class="ht">' + text + "</div>" + art + "</div></div>" + wave + "</header>";
    };
    S.about = function () {
      if (!c.about.text) return "";
      var body = '<div class="about rv"><p>' + esc(c.about.text) + "</p>" + (c.about.points.length ? '<div class="pts">' + c.about.points.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>" : "") + "</div>";
      var vis = '<div class="abv rv" aria-hidden="true"><span>' + esc(T.icons[1 % T.icons.length]) + "</span></div>";
      return sec("about", c.about.title, "", '<div class="ab">' + body + vis + "</div>");
    };
    S.features = function () {
      var it = c.features.items; if (!it.length) return "";
      var sp = spans3(it.length);
      return sec("features", c.features.title, "", '<div class="bento stg">' + it.map(function (x, i) { return '<div class="card tilt rv' + (sp[i] === 2 ? " s2" : sp[i] === 3 ? " s3" : "") + '"><div class="ic">' + esc(x.icon) + "</div><div><h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div></div>"; }).join("") + "</div>");
    };
    S.list = function () {
      var it = c.list.items; if (!it.length) return "";
      return sec("list", c.list.title, c.list.sub, '<div class="menu stg">' + it.map(function (x, i) { return '<div class="it tilt rv"><div class="ii">' + esc(x.icon || T.icons[i % T.icons.length]) + "</div><div><b>" + esc(x.name) + (x.badge ? '<span class="bd">' + esc(x.badge) + "</span>" : "") + "</b>" + (x.desc ? "<small>" + esc(x.desc) + "</small>" : "") + "</div>" + (x.price ? '<span class="pr">' + esc(x.price) + "</span>" : "") + "</div>"; }).join("") + "</div>");
    };
    S.stats = function () {
      if (!c.stats.length) return "";
      return sec("stats", "", "", '<div class="stats stg">' + c.stats.map(function (x) { return '<div class="rv"><b class="cnt">' + esc(x.v) + "</b><span>" + esc(x.l) + "</span></div>"; }).join("") + "</div>", true);
    };
    S.testimonials = function () {
      var it = c.testimonials.items; if (!it.length) return "";
      return sec("reviews", c.testimonials.title, "", '<div class="grid stg">' + it.map(function (x) { return '<div class="card tilt rv"><div class="qm">“</div><div class="stars" aria-hidden="true">★★★★★</div><p class="q">' + esc(x.text) + '</p><div class="who"><i class="av">' + esc(Array.from(x.name)[0] || "؟") + "</i><span>" + esc(x.name) + (x.role ? "<small>" + esc(x.role) + "</small>" : "") + "</span></div></div>"; }).join("") + "</div>");
    };
    S.faq = function () {
      if (!c.faq.length) return "";
      return sec("faq", "سؤالات متداول", "", '<div class="faq stg">' + c.faq.map(function (x) { return '<details class="rv"><summary>' + esc(x.q) + "</summary><p>" + esc(x.a) + "</p></details>"; }).join("") + "</div>");
    };
    S.hours = function () {
      if (!c.hours.rows.length) return "";
      return sec("hours", c.hours.title, "", '<div class="rows rv">' + c.hours.rows.map(function (x) { return "<div><b>" + esc(x.d) + "</b><span>" + esc(x.t) + "</span></div>"; }).join("") + "</div>");
    };
    S.event = function () {
      if (!hasEvent(c)) return "";
      var e = c.event, r = [["📅", "تاریخ", e.date], ["🕒", "ساعت", e.time], ["📍", "مکان", e.place]].filter(function (x) { return x[2]; });
      return sec("event", "زمان و مکان", e.note, '<div class="ev rv">' + r.map(function (x) { return "<div>" + x[0] + " <small>" + x[1] + "</small>" + esc(x[2]) + "</div>"; }).join("") + "</div>");
    };
    S.contact = function () {
      if (!hasContact(c)) return "";
      var k = c.contact, l = [];
      if (k.phone) l.push('<a href="tel:' + esc(k.phone) + '">📞 <span dir="ltr">' + esc(k.phone) + "</span></a>");
      if (k.whatsapp) l.push('<a href="https://wa.me/' + esc(k.whatsapp) + '" rel="noopener">💬 واتساپ</a>');
      if (k.telegram) l.push('<a href="https://t.me/' + esc(k.telegram) + '" rel="noopener">✈️ تلگرام</a>');
      if (k.email) l.push('<a href="mailto:' + esc(k.email) + '">✉️ <span dir="ltr">' + esc(k.email) + "</span></a>");
      if (k.address) l.push("<div>📍 " + esc(k.address) + "</div>");
      return sec("contact", T.contactTitle || "تماس با ما", "", '<div class="ct big stg">' + l.map(function (x) { return x.replace(/^<(a|div)/, '<$1 class="rv"'); }).join("") + "</div>");
    };
    S.gallery = function () {
      var it = c.gallery.items; if (!it.length) return "";
      return sec("gallery", c.gallery.title, "", '<div class="gal stg' + (it.length >= 5 ? " mo" : "") + '">' + it.map(function (x, i) { return '<figure class="g g' + (i % 8) + ' rv"><span>' + esc(x.emoji) + "</span>" + (x.photo ? phImg(x.photo, x.caption || "") : "") + (x.caption ? "<figcaption>" + esc(x.caption) + "</figcaption>" : "") + "</figure>"; }).join("") + "</div>");
    };

    /* بلوک‌های آزاد */
    var B = {};
    B.text = function (b, id) { return sec(id, b.title, b.sub, '<div class="about rv">' + (b.text ? "<p>" + esc(b.text) + "</p>" : "") + "</div>"); };
    B.cards = function (b, id) { var sp = spans3(b.items.length); return sec(id, b.title, b.sub, '<div class="bento stg">' + b.items.map(function (x, i) { return '<div class="card tilt rv' + (sp[i] === 2 ? " s2" : sp[i] === 3 ? " s3" : "") + '"><div class="ic">' + esc(x.icon) + "</div><div><h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div></div>"; }).join("") + "</div>"); };
    B.steps = function (b, id) { return sec(id, b.title, b.sub, '<div class="steps stg">' + b.items.map(function (x, i) { return '<div class="step tilt rv"><b class="n">' + fa(i + 1) + "</b><h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div>"; }).join("") + "</div>"); };
    B.timeline = function (b, id) { return sec(id, b.title, b.sub, '<div class="tl stg">' + b.items.map(function (x) { return '<div class="e rv">' + (x.when ? "<small>" + esc(x.when) + "</small>" : "") + "<h3>" + esc(x.title) + "</h3>" + (x.text ? "<p>" + esc(x.text) + "</p>" : "") + "</div>"; }).join("") + "</div>"); };
    B.pricing = function (b, id) {
      var btn = hasContact(c) ? '<a class="btn" href="#contact">انتخاب این پلن</a>' : "";
      return sec(id, b.title, b.sub, '<div class="plans stg">' + b.plans.map(function (x) {
        return '<div class="plan tilt rv' + (x.featured ? " f" : "") + '">' + (x.featured ? '<span class="bd">پیشنهادی</span>' : "") + "<h3>" + esc(x.name) + "</h3>" + (x.price ? '<div class="amt"><b>' + esc(x.price) + "</b>" + (x.period ? "<small>" + esc(x.period) + "</small>" : "") + "</div>" : "") +
          (x.points.length ? "<ul>" + x.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>" : "") + btn + "</div>";
      }).join("") + "</div>");
    };
    B.split = function (b, id) {
      return sec(id, "", "", '<div class="bk rv' + (b.side === "end" ? " rev" : "") + '"><div>' + (b.title ? "<h2>" + esc(b.title) + "</h2>" : "") + (b.text ? "<p>" + esc(b.text) + "</p>" : "") +
        (b.points.length ? '<div class="pts">' + b.points.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>" : "") + '</div><div class="art"' + (b.photo ? "" : ' aria-hidden="true"') + ">" + (b.photo ? "" : esc(b.emoji)) + (b.photo ? "<span>" + esc(b.emoji) + "</span>" + phImg(b.photo, b.title || "") : "") + "</div></div>", true);
    };
    B.quote = function (b, id) { return sec(id, "", "", '<blockquote class="bq rv"><p>' + esc(b.text) + "</p>" + (b.name ? "<cite>" + esc(b.name) + "</cite>" : "") + "</blockquote>", true); };
    B.gallery = function (b, id) { return sec(id, b.title, b.sub, '<div class="gal stg' + (b.items.length >= 5 ? " mo" : "") + '">' + b.items.map(function (x, i) { return '<figure class="g g' + (i % 8) + ' rv"><span>' + esc(x.emoji) + "</span>" + (x.photo ? phImg(x.photo, x.caption || "") : "") + (x.caption ? "<figcaption>" + esc(x.caption) + "</figcaption>" : "") + "</figure>"; }).join("") + "</div>"); };
    B.cta = function (b, id) {
      var to = b.to === "list" ? (c.list.items.length ? "#list" : "") : b.to === "top" ? "#" : (hasContact(c) ? "#contact" : "");
      return sec(id, "", "", '<div class="rv"><h2>' + esc(b.title) + "</h2>" + (b.text ? "<p>" + esc(b.text) + "</p>" : "") + (to && b.button ? '<a class="btn" href="' + to + '">' + esc(b.button) + "</a>" : "") + "</div>", true, "cta");
    };
    B.table = function (b, id) {
      return sec(id, b.title, b.sub, '<div class="tw rv"><table><thead><tr>' + b.cols.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        b.rows.map(function (r) { return "<tr>" + b.cols.map(function (_, i) { return "<td>" + esc(r[i] || "") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>");
    };

    function sec(id, title, sub, body, bare, cls) {
      nav.push([id, title]); idx++;
      var head = title && !bare ? '<div class="sh rv"><span class="ey">' + fa(("0" + idx).slice(-2)) + "</span><h2>" + esc(title) + "</h2>" + (sub ? '<p class="sub">' + esc(sub) + "</p>" : "") + "</div>" : (sub ? '<p class="sub">' + esc(sub) + "</p>" : "");
      return '<section id="' + id + '"' + (cls ? ' class="' + cls + '"' : "") + '><div class="wrap">' + head + body + "</div></section>";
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

  /* ---------- SHA-256 (برای هشِ اسکریپتِ ثابت در CSP) ---------- */
  function sha256b64(str) {
    var K = [], H = [], i, j, p = 2, n = 0;
    function fr(x) { return ((x - Math.floor(x)) * 4294967296) | 0; }
    while (n < 64) { var pr = true; for (i = 2; i * i <= p; i++) if (p % i === 0) { pr = false; break; } if (pr) { if (n < 8) H[n] = fr(Math.pow(p, 0.5)); K[n++] = fr(Math.pow(p, 1 / 3)); } p++; }
    var b = unescape(encodeURIComponent(str)), L = b.length, w = [];
    for (i = 0; i < L; i++) w[i >> 2] |= b.charCodeAt(i) << (24 - (i % 4) * 8);
    w[L >> 2] |= 0x80 << (24 - (L % 4) * 8);
    w[(((L * 8) + 64 >> 9) << 4) + 15] = L * 8;
    for (j = 0; j < w.length; j += 16) {
      var W = [], a = H.slice(0);
      for (i = 0; i < 64; i++) {
        if (i < 16) W[i] = w[j + i] | 0;
        else { var g0 = W[i - 15], g1 = W[i - 2]; W[i] = (W[i - 16] + (((g0 >>> 7) | (g0 << 25)) ^ ((g0 >>> 18) | (g0 << 14)) ^ (g0 >>> 3)) + W[i - 7] + (((g1 >>> 17) | (g1 << 15)) ^ ((g1 >>> 19) | (g1 << 13)) ^ (g1 >>> 10))) | 0; }
        var e = a[4], t1 = (a[7] + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & a[5]) ^ (~e & a[6])) + K[i] + W[i]) | 0;
        var A = a[0], t2 = ((((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10))) + ((A & a[1]) ^ (A & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + a[i]) | 0;
    }
    var bin = ""; for (i = 0; i < 8; i++) for (j = 3; j >= 0; j--) bin += String.fromCharCode((H[i] >>> (j * 8)) & 255);
    return typeof btoa === "function" ? btoa(bin) : Buffer.from(bin, "binary").toString("base64");
  }
  var RT_HASH = null;
  function rtHash() { return RT_HASH || (RT_HASH = sha256b64(RUNTIME)); }
  /* CSP سند: اسکریپتِ ثابتِ خودمان با هش، فونت وزیرمتن از jsDelivr (اختیاری)، بدون اتصال شبکه */
  function cspFor(withScript, photos, o) {
    o = o || {};
    return "default-src 'none'; script-src " + (o.script ? "'unsafe-inline'" : withScript ? "'sha256-" + rtHash() + "'" : "'none'") + "; style-src 'unsafe-inline' https://cdn.jsdelivr.net" + (o.fonts ? " https://fonts.googleapis.com" : "") + "; font-src https://cdn.jsdelivr.net data:" + (o.fonts ? " https://fonts.gstatic.com" : "") + "; img-src data:" + (photos ? " https://images.unsplash.com https://plus-api.suvreno.ir https://suvreno-plus.sydabolfazlmohsenpour.workers.dev" : "") + "; connect-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
  }

  /* ---------- خروجی نهایی ---------- */
  /* تنوع چیدمان: هر سایتِ جدید عدد v می‌گیرد و ترکیب خودش را دارد؛ سایت‌های قبلی (بدون v) تغییری نمی‌کنند */
  function varCss(v) {
    if (!v) return "";
    var B = "body.t3 ", pick = function (d, list) { return list[Math.floor(v / d) % list.length]; };
    return "\n<style>" +
      pick(1, ["", B + ".grid{grid-template-columns:1fr;max-width:760px;margin-inline:auto}" + B + ".card{display:grid;grid-template-columns:auto 1fr;column-gap:18px;align-items:start}" + B + ".card>.ic{grid-row:span 3}",
        B + ".grid{counter-reset:k}" + B + ".card{counter-increment:k;text-align:center}" + B + ".card>.ic{margin-inline:auto}" + B + ".card:before{content:counter(k,persian);display:block;position:static;width:auto;height:auto;background:none;font-size:2.6em;font-weight:800;opacity:.25}",
        B + ".card{background:none;border:0;border-top:3px solid currentColor;border-radius:0;box-shadow:none}"]) +
      pick(4, ["", B + ".sh{text-align:center;margin-inline:auto}", B + ".sh{border-inline-start:5px solid currentColor;padding-inline-start:18px;text-align:start}" + B + ".sh .ey{display:none}"]) +
      pick(12, ["", B + ".gal{display:flex;overflow-x:auto;scroll-snap-type:x mandatory}" + B + ".gal>*{flex:0 0 78%;max-width:420px;scroll-snap-align:center}", B + ".gal{display:grid;grid-template-columns:1fr;gap:28px;max-width:720px;margin-inline:auto}"]) +
      pick(36, ["", B + ".menu," + B + ".plans{display:grid;grid-template-columns:1fr;max-width:680px;margin-inline:auto}", B + ".it," + B + ".plan{border-radius:0;border-width:0 0 1px;background:none;box-shadow:none}"]) +
      pick(108, ["", B + ".card," + B + ".it," + B + ".plan," + B + ".step," + B + ".btn{border-radius:2px}", B + ".btn{border-radius:99px}" + B + ".card," + B + ".it," + B + ".plan," + B + ".step{border-radius:36px 8px}"]) +
      pick(324, ["", B + "footer{text-align:center}" + B + "footer .fg{display:flex;flex-direction:column;align-items:center}" + B + "footer .fg>*{display:flex;flex-direction:column;align-items:center}", B + "footer{border-top:6px double currentColor}"]) +
      "</style>";
  }
  function render(raw, pro) {
    var c = normalize(raw, pro), b = build(c), hero = b.secs[0] && b.secs[0].indexOf("<header") === 0 ? b.secs.shift() : "";
    var T = TEMPLATES[c.template], S0 = STYLES[c.style];
    var navLinks = b.nav.slice(0, 6), links = navLinks.map(function (n) { return '<a href="#' + n[0] + '">' + esc(n[1].length > 16 ? n[1].slice(0, 15) + "…" : n[1]) + "</a>"; }).join("");
    var toId = T.ctaTo === "event" ? "event" : T.ctaTo, hasTo = b.nav.some(function (n) { return n[0] === toId; }) || (toId === "contact" && hasContact(c));
    var ncta = hasTo && c.hero.cta ? '<a class="ncta" href="#' + toId + '">' + esc(c.hero.cta.length > 18 ? c.hero.cta.slice(0, 17) + "…" : c.hero.cta) + "</a>" : "";
    var mq = c.marquee.length >= 3 ? mqHtml(c.marquee) : "";
    var credit = c.credit ? ' · ساخته‌شده با <a href="https://suvreno.ir" rel="noopener">سوورنو</a>' : "";
    var k = c.contact, ci = [];
    if (k.phone) ci.push('<a href="tel:' + esc(k.phone) + '" dir="ltr">' + esc(k.phone) + "</a>");
    if (k.email) ci.push('<a href="mailto:' + esc(k.email) + '" dir="ltr">' + esc(k.email) + "</a>");
    if (k.address) ci.push("<span>" + esc(k.address) + "</span>");
    var fcols = '<div><div class="logo"><i>' + esc(Array.from(c.brand)[0] || "س") + "</i><span>" + esc(c.brand) + "</span></div>" + (c.tagline ? "<p>" + esc(c.tagline) + "</p>" : "") + "</div>" +
      (navLinks.length ? "<div><h4>دسترسی سریع</h4>" + navLinks.map(function (n) { return '<a href="#' + n[0] + '">' + esc(n[1]) + "</a>"; }).join("") + "</div>" : "") +
      (ci.length ? "<div><h4>تماس</h4>" + ci.join("") + "</div>" : "");
    var fcount = 1 + (navLinks.length ? 1 : 0) + (ci.length ? 1 : 0);
    var html = '<!DOCTYPE html>\n<html lang="fa" dir="rtl">\n<head>\n<meta charset="UTF-8">\n<meta http-equiv="Content-Security-Policy" content="' + cspFor(true, /images\.unsplash\.com|\/site-img\//.test(b.secs.join("") + hero)) + '">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="theme-color" content="' + esc(c.color) + '">\n<meta name="sv-fonts" content="' + S0.fonts + '">\n' +
      (c.tagline ? '<meta name="description" content="' + esc(c.tagline) + '">\n' : "") +
      "<title>" + esc(c.brand + (c.tagline ? " | " + c.tagline : "")) + "</title>\n<style>" + css(c) + '</style>\n' + varCss(c.v) + '</head>\n<body class="t3 s-' + c.style + '">\n<div class="prog" aria-hidden="true"></div>\n' +
      '<nav><div class="wrap"><a class="logo" href="#"><i>' + esc(Array.from(c.brand)[0] || "س") + "</i><span>" + esc(c.brand) + '</span></a><input type="checkbox" id="mn" class="mn" aria-label="منو"><label for="mn" class="burger" aria-hidden="true"><i></i></label><div class="links">' + links + "</div>" + ncta + "</div></nav>\n" +
      hero + "\n" + mq + "\n<main>" + b.secs.join("\n") + "</main>\n" +
      '<footer><div class="wrap"><div class="fg' + (fcount === 2 ? " n2" : fcount === 1 ? " n1" : "") + '">' + fcols + '</div><div class="fl">' + (c.footer ? esc(c.footer) + "<br>" : "") + "© " + esc(c.brand) + credit + "</div></div></footer>\n" +
      "<script>" + RUNTIME + "</script>\n</body>\n</html>";
    if (html.length > LIM.maxHtml) throw new Error("SITE_TOO_BIG");
    return html;
  }

  /* ---------- اصلاح با جمله: مدل فقط فهرست تغییر می‌دهد ---------- */
  var TOP = { style: 1, marquee: 1, theme: 1, blocks: 1, order: 1, hide: 1, gallery: 1, template: 1, look: 1, color: 1, dark: 1, brand: 1, tagline: 1, credit: 1, hero: 1, about: 1, features: 1, list: 1, stats: 1, testimonials: 1, faq: 1, hours: 1, event: 1, contact: 1, footer: 1 };
  function applyPatch(plan, ops, pro) {
    var p = JSON.parse(JSON.stringify(normalize(plan, pro))), n = 0;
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
    return { plan: normalize(p, pro), applied: n };
  }

  /* ---------- پرامپت مدل (سمت Worker) ---------- */
  var SCHEMA = '{"template":"cafe|shop|clinic|portfolio|business|landing|invite","style":"aurora|noir|warm|fresh|pop|editorial|cyber|royal","color":"#rrggbb","dark":"true|false (usually omit)",' +
    '"theme":{"bg":"aurora|particles|shape|waves|bokeh|grid|none","shape":"icosa|cube|torus|sphere|knot","hero":"split|center|poster|stage","font":"sans|serif","accent":"#rrggbb"},' +
    '"brand":"","tagline":"","hero":{"title":"","subtitle":"","cta":"","cta2":"","emoji":"","photo":"ai: english picture description"},"marquee":["short selling phrase"],"about":{"title":"","text":"","points":[""]},' +
    '"features":{"title":"","items":[{"icon":"emoji","title":"","text":""}]},"list":{"title":"","sub":"","items":[{"name":"","desc":"","price":"","badge":"","icon":"emoji"}]},' +
    '"gallery":{"title":"","items":[{"emoji":"","caption":"","photo":"ai: english picture description"}]},"stats":[{"v":"","l":""}],"testimonials":[{"name":"","role":"","text":""}],"faq":[{"q":"","a":""}],' +
    '"hours":{"title":"","rows":[{"d":"","t":""}]},"event":{"date":"","time":"","place":"","note":""},"contact":{"phone":"","whatsapp":"","telegram":"","email":"","address":""},' +
    '"order":["about","features","list","..."],"hide":["faq"],' +
    '"blocks":[{"type":"text|cards|steps|timeline|pricing|split|quote|gallery|cta|table","at":"after which section (optional)","title":"","sub":"","text":"",' +
    '"items":[{"icon":"","title":"","text":"","when":"","emoji":"","caption":""}],"plans":[{"name":"","price":"","period":"","points":[""],"featured":false}],' +
    '"points":[""],"emoji":"","photo":"ai: english picture description","side":"start|end","name":"","button":"","to":"contact|list|top","cols":[""],"rows":[[""]]}],"footer":""}';
  var SYSTEM_BUILD = "You are the art director and copywriter of a Persian website studio. Output ONLY one JSON object, no markdown, no explanation. Schema (omit what is not needed; arrays hold 3-8 items):\n" + SCHEMA +
    "\nThe renderer turns this JSON into a premium animated site with 3D hero visuals, so your job is choosing the right ART DIRECTION and writing sharp Persian copy for THIS business (never generic). Pick the closest template, then the best style, a brand color, and the hero background. Give realistic sample items with prices in Toman (e.g. \"۱۲۰٬۰۰۰ تومان\"). Testimonials are samples. " +
    "If the request does not fit a template well, still choose the closest one, then use \"blocks\" for what is missing (pricing plans, steps, timeline, comparison table, split text+emoji, quote, call-to-action, emoji gallery), and \"order\"/\"hide\" to rearrange or drop sections. Use at most 4-5 blocks, each with real content. " +
    "NEVER invent phone numbers, emails, addresses or social handles: fill contact fields ONLY if the user wrote them; otherwise leave them out. No HTML, no links, no English unless the brand is English.";
  var SYSTEM_PATCH = "You edit a Persian website plan. Input: the current plan JSON and the user's change request. Output ONLY a JSON array of at most 14 operations: {\"op\":\"set\",\"path\":\"hero.title\",\"value\":\"...\"} | {\"op\":\"add\",\"path\":\"list.items\",\"value\":{...}} | {\"op\":\"remove\",\"path\":\"list.items.2\"}. " +
    "Paths use dots and array indexes (max 5 levels), e.g. style (aurora|noir|warm|fresh|pop|editorial|cyber|royal), color, dark, theme.bg, theme.shape, theme.hero, theme.font, theme.accent, marquee, blocks.0.title, blocks (add a whole block object), order, hide. To add or change a picture, set a photo field (hero.photo, gallery.items.0.photo, blocks.0.photo) to \"ai: <8-20 English words describing it>\"; never write a web address and keep existing photo URLs. Change only what the user asked. Persian copy. Never invent contact details the user did not give.";

  /* ---------- طراحی آزاد (فقط Reason/Max): HTML تولیدی مدل، پاک‌سازی‌شده و داخل CSP ---------- */
  var SYSTEM_CUSTOM = "You are a senior web designer. Build a complete, beautiful, mobile-first Persian (RTL) one-page website for the user's request. Output ONLY an HTML fragment: one <style> block followed by the page content (header/sections/footer). No <html>/<head>/<body> tags, no markdown, no explanation.\n" +
    "Hard rules: NO JavaScript, NO external resources of any kind (no images by URL, no web fonts, no CDN, no iframes, no forms posting anywhere). Use system fonts (font-family: Vazirmatn, Tahoma, 'Noto Sans Arabic', system-ui, sans-serif), CSS gradients, emoji and small inline SVG for visuals. Total under 30000 characters.\n" +
    "Design: clear visual hierarchy, strong hero, generous spacing, a coherent palette with good contrast (also readable on phones), max-width container ~1040px, responsive CSS grid/flex with auto-fit/minmax, 8-16px rounded cards, subtle shadows, sticky simple navigation with anchor links, sections with ids. Vivid, specific Persian copy for THIS business; sample prices in Toman. NEVER invent phone numbers, emails, addresses or social handles unless the user wrote them (use a neutral 'تماس بگیرید' section instead).";

  var CT = {}; ("div span p a h1 h2 h3 h4 h5 h6 ul ol li img canvas section header footer nav main article aside figure figcaption blockquote cite table thead tbody tfoot tr th td caption br hr strong em b i u s small mark details summary svg g path circle rect line polyline polygon ellipse defs lineargradient radialgradient stop").split(" ").forEach(function (t) { CT[t] = 1; });
  var VOID = { br: 1, hr: 1, img: 1, path: 1, circle: 1, rect: 1, line: 1, polyline: 1, polygon: 1, ellipse: 1, stop: 1 };
  var AT = {}; ("class id dir lang title alt width height colspan rowspan open role style href src viewbox d fill stroke stroke-width stroke-linecap stroke-linejoin cx cy r rx ry x y x1 y1 x2 y2 points transform opacity fill-opacity stroke-opacity data-fx data-shape offset stop-color stop-opacity gradientunits gradienttransform preserveaspectratio fill-rule clip-rule").split(" ").forEach(function (t) { AT[t] = 1; });
  var ATC = { viewbox: "viewBox", gradientunits: "gradientUnits", gradienttransform: "gradientTransform", preserveaspectratio: "preserveAspectRatio" };

  function decodeEnt(v) {
    return String(v).replace(/&#x([0-9a-f]+);?/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16) || 32); })
      .replace(/&#(\d+);?/g, function (_, d) { return String.fromCharCode(+d || 32); })
      .replace(/&(colon|tab|newline|lpar|rpar);?/gi, function (_, n) { return { colon: ":", tab: " ", newline: " ", lpar: "(", rpar: ")" }[n.toLowerCase()]; })
      .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&apos;/gi, "'");
  }
  var AM_FONT_IMPORT = /^url\(\s*['"]?https:\/\/fonts\.googleapis\.com\/css2?\?[^'")\s]{1,300}['"]?\s*\)\s*;?$/i;
  var AM_PHOTO_URL = /^https:\/\/(?:images\.unsplash\.com\/photo-[A-Za-z0-9_-]{6,60}(?:\?[^\s'")]{0,300})?|(?:plus-api\.suvreno\.ir|suvreno-plus\.sydabolfazlmohsenpour\.workers\.dev)\/site-img\/[a-f0-9]{32}\.jpg)$/i;
  var AM_IMG_ASK = /^ai:[^<>"`\\]{3,220}$/i;
  function sanCss(css, o) {
    o = o || {};
    css = String(css || "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/<\s*\/?\s*style/gi, "");
    css = css.replace(/@import\s*([^;{]*);?/gi, function (m, rest) { rest = String(rest || "").trim(); return o.fonts && AM_FONT_IMPORT.test(rest) ? "@import " + rest + ";" : ""; })
      .replace(/@charset[^;]*;?/gi, "").replace(/@namespace[^;]*;?/gi, "")
      .replace(/url\(\s*(['"]?)([\s\S]*?)\1\s*\)/gi, function (m, q, u) { u = u.trim(); return /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/i.test(u) || (o.photos && AM_PHOTO_URL.test(u)) || (o.fonts && /^https:\/\/fonts\.googleapis\.com\/css2?\?[^'")\s]{1,300}$/i.test(u)) ? m : "none"; })
      .replace(/expression\s*\(/gi, "x(").replace(/javascript\s*:/gi, "").replace(/-moz-binding|behavior\s*:/gi, "x-removed:");
    return css;
  }
  function safeHref(v) {
    var d = decodeEnt(v).replace(/[\u0000-\u0020\u007F-\u009F\u200B-\u200F\u2028\u2029\uFEFF]/g, "");
    if (/^#[A-Za-z0-9_-]{0,40}$/.test(d) || /^(https?:\/\/|mailto:|tel:)[^\s<>"']+$/i.test(d)) return d.length < 500 ? d : "";
    return "";
  }
  /* الگوهایی که اگر داخل اسکریپتِ مدل دیده شوند، کل همان بلوکِ اسکریپت حذف می‌شود (دفاع در عمق؛ شبکه را CSP هم می‌بندد) */
  var AM_SCRIPT_DENY = /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|eval|Function)\s*\(|\bimport\s*\(|\bnew\s+Worker\b|\bdocument\s*\.\s*cookie\b|\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|\bwindow\s*\.\s*(?:top|parent|opener)\b|\bpostMessage\s*\(|<\s*\/?\s*script/i;
  function sanScript(js) {
    js = String(js || "");
    if (AM_SCRIPT_DENY.test(js)) return "";
    return js.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, LIM.script);
  }
  function sanitizeCustom(raw, o) {
    o = o || {};
    var html = String(raw || "").slice(0, (o.script ? LIM.customPro : LIM.custom) * 2), css = [], script = [];
    html = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");
    html = html.replace(/<\s*style\b[^>]*>([\s\S]*?)<\s*\/\s*style\s*>/gi, function (_, c) { css.push(sanCss(c, o)); return ""; });
    if (o.script) html = html.replace(/<\s*script\b([^>]*)>([\s\S]*?)<\s*\/\s*script\s*>/gi, function (_, attrs, c) {
      if (/\bsrc\s*=/i.test(attrs) || /\btype\s*=\s*["']?(?!text\/javascript|application\/javascript)/i.test(attrs)) return "";
      var s = sanScript(c); if (s) script.push(s); return "";
    });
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
        else if (an === "src") { if (name !== "img") continue; av = decodeEnt(av).replace(/\s+/g, ""); if (!(/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/i.test(av) || (o.photos && AM_PHOTO_URL.test(av)))) continue; }
        else if (an === "style") av = sanCss(decodeEnt(av), o);
        else if (an === "data-fx") { av = decodeEnt(av); if (!has(BGS, av) || av === "none") continue; }
        else if (an === "data-shape") { av = decodeEnt(av); if (!has(SHAPES, av)) continue; }
        else if (an === "id") { av = decodeEnt(av); if (!/^[A-Za-z0-9_-]{1,40}$/.test(av)) continue; }
        else if (an === "class") { av = decodeEnt(av); if (!/^[A-Za-z0-9_ -]{1,120}$/.test(av)) continue; }
        else { av = decodeEnt(av).slice(0, 300); if (/javascript\s*:|data\s*:|url\s*\(/i.test(av)) continue; }
        attrs += " " + (ATC[an] || an) + '="' + esc(av) + '"';
      }
      if (name === "img" && /src="https:/.test(attrs)) attrs += ' data-ph="1" loading="lazy"';
      if (name === "a") attrs += ' rel="noopener noreferrer"' + (hasHref ? "" : "");
      out += "<" + name + attrs + (VOID[name] ? "/>" : ">");
      if (!VOID[name]) stack.push(name);
    }
    out += txt(html.slice(last));
    while (stack.length) out += "</" + stack.pop() + ">";
    return { css: css.join("\n").slice(0, 30000), body: out, script: script.join("\n;\n").slice(0, LIM.script) };
  }
  /* CSP پایه (همیشه): بدون شبکه برای اسکریپت‌ها (connect/frame/object بسته می‌مانَد چون default-src 'none' است).
     وقتی opts.script فعال باشد فقط «اجرای» اسکریپتِ درون‌خطی مجاز می‌شود؛ fetch/XHR/WebSocket در sanitizeCustom حذف می‌شوند
     و پیش‌نمایش هم داخل iframe با sandbox="allow-scripts" (بدون allow-same-origin) باز می‌شود، پس اسکریپت به هیچ داده‌ای
     بیرون از همان صفحه دسترسی ندارد. وقتی opts.fonts/opts.photos فعال باشد فقط دو میزبانِ مشخص (گوگل‌فونت و Unsplash) باز می‌شود. */
  function buildCsp(o) { return cspFor(o.kit !== false, !!o.photos, o); }
  function renderCustom(raw, o) {
    o = obj(o);
    var s = sanitizeCustom(raw, o), brand = str(o.brand, LIM.brand) || "وب‌سایت من", color = hexOk(o.color) || "#2457c5";
    if (!s.body.replace(/<[^>]*>/g, "").replace(/\s+/g, "")) throw new Error("CUSTOM_EMPTY");
    var credit = o.credit === false ? "" : '<div class="sv-credit">ساخته‌شده با <a href="https://suvreno.ir" rel="noopener noreferrer">سوورنو</a></div>';
    var html = '<!DOCTYPE html>\n<html lang="fa" dir="rtl">\n<head>\n<meta charset="UTF-8">\n<meta http-equiv="Content-Security-Policy" content="' + buildCsp(o) + '">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="theme-color" content="' + esc(color) + '">\n<title>' + esc(brand) + "</title>\n" + (o.kit === false ? "" : '<meta name="sv-fonts" content="vaz,ami,ami7,lal">\n') + "<style>" +
      "*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}body{margin:0;font-family:Vazirmatn,'Vazir','IRANSans',Tahoma,'Segoe UI','Noto Sans Arabic',system-ui,sans-serif;line-height:1.9;overflow-x:hidden}img,svg{max-width:100%}a{color:inherit}@media(prefers-reduced-motion:reduce){*{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}" +
      ".sv-credit{padding:14px;text-align:center;font-size:13px;opacity:.7}" + (o.kit === false ? "" : kitCss()) + s.css + "</style>\n</head>\n<body>\n" + s.body + (s.script ? "\n<script>" + s.script + "<\/script>" : "") + (o.kit === false ? "" : "\n<script>" + RUNTIME + "<\/script>") + "\n" + credit + "\n</body>\n</html>";
    if (html.length > (o.script ? LIM.maxHtmlPro : LIM.maxHtml)) throw new Error("SITE_TOO_BIG");
    return html;
  }
  function parseCustomHtml(text) {
    if (typeof text !== "string") return null;
    var t = text.replace(/```[A-Za-z]*[ \t]*\n?/g, "").trim();
    return t.length > 200 && /</.test(t) ? t : null;
  }


  /* ---------- کیت طراحی v3: CSS + اجراگر ثابت برای «طراحی آزاد» ---------- */
  var KIT = null;
  var KIT_BASE = ":root{--bg:#ffffff;--sf:#f6f7fb;--sf2:#eceef5;--ink:#161a23;--mut:#5b6474;--ln:#e3e6ee;--p:#2457c5;--pd:#1a3f8f;--pl:#e8eefb;--onp:#ffffff;--ac:#c9a14a;--onac:#ffffff;--r:14px}";
  var KIT_MOTION = "@keyframes svReveal{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}@keyframes svFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}@keyframes svDrift{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}" +
    ".reveal{animation:svReveal .7s cubic-bezier(.2,.7,.2,1) both}.float{animation:svFloat 6s ease-in-out infinite}.grad-anim{background-size:200% 200%;animation:svDrift 10s ease-in-out infinite}";
  function kitCss() { return KIT || (KIT = STYLE_CSS + KIT_BASE + KIT_MOTION); }

  var KIT_DOC = '<nav><div class="wrap"><a class="logo" href="#"><i>ک</i><span>BRAND</span></a><div class="links"><a href="#s1">..</a></div></div></nav>\n' +
    '<header class="hero dk"><div class="fx" data-fx="aurora"></div><div class="wrap"><span class="eyebrow">..</span><h1>.. <span class="gt">key words</span></h1><p>..</p><div class="btns"><a class="btn" href="#s1">..</a><a class="btn o" href="#s2">..</a></div></div></header>\n' +
    '<div class="marq"><div class="mt"><span>phrase</span><span>phrase</span> (repeat these spans twice)</div></div>\n' +
    '<main><section id="s1"><div class="wrap"><div class="sh rv"><span class="ey">۰۱</span><h2>..</h2><p class="sub">..</p></div> CONTENT </div></section> ... </main>\n<footer><div class="wrap">..</div></footer>';
  var KIT_BLOCKS = "CONTENT building blocks (add class rv to animate on scroll, class stg on a container to stagger its rv children, class tilt on cards for 3D hover): " +
    "<div class=\"bento stg\"><div class=\"card tilt rv\"><div class=\"ic\">😀</div><div><h3>..</h3><p>..</p></div></div> (3 equal, or add s2 / s3 to a card for wider)</div> | <div class=\"grid stg\">cards</div> | <div class=\"menu stg\"><div class=\"it rv\"><div class=\"ii\">☕</div><div><b>name<span class=\"bd\">badge</span></b><small>desc</small></div><span class=\"pr\">price</span></div></div> | <div class=\"stats stg\"><div class=\"rv\"><b class=\"cnt\">۳۰۰+</b><span>label</span></div></div> (cnt = animated counter) | <div class=\"steps stg\"><div class=\"step rv\"><b class=\"n\">۱</b><h3>..</h3><p>..</p></div></div> | <div class=\"plans stg\"><div class=\"plan rv f\"><span class=\"bd\">پیشنهادی</span><h3>..</h3><div class=\"amt\"><b>price</b><small>period</small></div><ul><li>..</li></ul><a class=\"btn\" href=\"#c\">..</a></div></div> | <div class=\"tl\"><div class=\"e rv\"><small>when</small><h3>..</h3><p>..</p></div></div> | <div class=\"ab\"><div class=\"about rv\"><p>..</p><div class=\"pts\"><span>..</span></div></div><div class=\"abv rv\"><span>🌿</span></div></div> | <div class=\"bk\"><div><h2>..</h2><p>..</p></div><div class=\"art\">🌿</div></div> | <blockquote class=\"bq rv\"><p>..</p><cite>..</cite></blockquote> | <div class=\"gal mo stg\"><figure class=\"g g0 rv\"><span>🍰</span><figcaption>..</figcaption></figure></div> (g0..g7 colors; mo = mosaic for 5+ items) | <div class=\"faq stg\"><details class=\"rv\"><summary>q</summary><p>a</p></details></div> | <div class=\"rows\"><div><b>day</b><span>time</span></div></div> | <div class=\"ct big stg\"><a class=\"rv\" href=\"tel:..\">..</a></div> | <div class=\"tw\"><table>..</table></div> | <section class=\"cta\" id=\"c\"><div class=\"wrap\"><h2>..</h2><p>..</p><a class=\"btn\" href=\"#s1\">..</a></div></section>\n";
  var SYSTEM_CUSTOM_KIT = "You are a senior web designer and art director building a complete Persian (RTL) one-page website for the user's request. Output ONLY an HTML fragment: optionally one short <style> block, then the page markup. No <html>/<head>/<body>, no markdown, no explanation.\n" +
    "A premium design kit with scroll animations and live 3D backgrounds is ALREADY loaded, so use its classes instead of writing CSS from scratch. Skeleton:\n" + KIT_DOC + "\n" + KIT_BLOCKS +
    "LIVE BACKGROUNDS: put <div class=\"fx\" data-fx=\"KIND\"></div> as the FIRST child of the hero (KIND: aurora = flowing light gradient | particles = connected stars | shape = rotating 3D wireframe (add data-shape=\"icosa|cube|torus|sphere|knot\") | waves = calm waves | bokeh = soft floating lights | grid = retro 3D grid + sun). Use class \"hero dk\" for a dark hero (white text) or \"hero lt\" for a light hero (dark text). Pick the KIND that fits the mood: tech/AI/gaming -> shape or grid; cafe/wedding/luxury -> bokeh; sea/spa/calm -> waves; modern business -> aurora; traditional -> particles. Wrap 1-2 key words of the h1 in <span class=\"gt\"> for a gradient highlight. Add a <div class=\"marq\"> strip of 4-6 short phrases right after the hero.\n" +
    "Make it YOURS: in your <style> override the variables on :root to match the brand. Set them TOGETHER so contrast stays right: --p (main color), --pd (a second color for gradients: another hue or a darker shade), --pl (very light tint), --onp (text on --p: #fff or #1b1b1b), --ac (accent), --bg/--sf/--sf2 (page/section/alt backgrounds), --ink (text), --mut (muted text), --ln (borders), --r (corner radius in px). For a dark site set dark values for --bg,--sf,--sf2,--ink,--mut,--ln and also --card:rgba(255,255,255,.05), --cardb:rgba(255,255,255,.1), --glass:rgba(255,255,255,.08). Optionally set --g1,--g2,--g3 (gradient colors) and --hf (heading font stack, e.g. Amiri,serif or Lalezar,sans-serif). You may add a few extra CSS rules or inline SVG for a unique look beyond the kit (decorative shapes, special sections, different layout), but keep the kit classes for the basics.\n" +
    "PHOTOS (use 3-5 when the subject is visual: food, place, products, people, nature): <img src=\"ai: ENGLISH description of the picture\" alt=\"Persian alt\">. The server paints a real picture from your description, so write 8-20 concrete English words (subject, setting, light, style), no text/logos/brands/real people. Never write any web address as src; keep any existing https image src exactly as it is. Put photos in <figure class=\"g\"> gallery tiles or inside .art / .abv panels.\n" +
    "Hard rules: NO JavaScript, NO external resources except the ai: pictures above (no web fonts, CDN, iframes, forms). Visuals otherwise only via CSS gradients, emoji, inline SVG and the live backgrounds above. Mobile-first. Under 30000 characters. Every section needs real, specific Persian copy for THIS business (not filler); sample prices in Toman. NEVER invent phone numbers, emails, addresses or social handles unless the user wrote them.";
  var PRO_ADDENDUM = "\nPRO TOOLS (this level only): you may ALSO add ONE plain inline <script> block at the very end (no src, no network calls of any kind, no cookies/storage, no forms, no libraries; wrap in try/catch; under ~9000 characters) for extra interactivity or a custom <canvas> effect, and ONE Google Font via @import at the TOP of <style> in EXACTLY this shape: @import url(https://fonts.googleapis.com/css2?family=FontName:wght@700&family=FontName:wght@400&display=swap); then font-family:'FontName',Vazirmatn,system-ui,sans-serif. The built-in live backgrounds (data-fx) and scroll animations already run, so do not duplicate them; use your tools to go beyond (unique interactions, bespoke layouts). Under 60000 characters total.";
  var SYSTEM_CUSTOM_PRO = SYSTEM_CUSTOM_KIT + PRO_ADDENDUM;

  /* ---------- راهنمای طراحی برای همهٔ مدل‌ها (Nova بیشترین سود را می‌برد) ---------- */
  var DESIGN_GUIDE = "ART DIRECTION BRIEF (follow it):\n" +
    "1) Decide business type, audience and mood. 2) Pick `style` (this controls the whole look: fonts, surfaces, 3D hero background):\n" +
    Object.keys(STYLES).map(function (k) { return "   - " + k + ": " + STYLES[k].fa; }).join("\n") + "\n" +
    "3) `color` = ONE brand color that fits the mood (hue matters most), e.g. cafe/bakery #c2652a or #8b5e3c; tailor/boutique rose #b4506e or plum #7a3b69; clinic/health teal #12a38a or blue #2563eb; law/finance navy-gold #c9a14a (noir); gym/gaming cyan #22d3ee or orange #f97316 (cyber); kids/education yellow #f59e0b or violet #6c4be0; tech/app violet #7c5cff or blue #2457c5 (aurora); nature green #2f7d5b; traditional/ceremony gold #d4af37 (royal). Leave `dark` out (each style has its own default).\n" +
    "4) Optional theme: leave theme empty unless you want to override. bg: aurora (flowing light), particles (constellation), shape (rotating 3D wireframe; pair with theme.shape), waves (calm), bokeh (soft lights), grid (retro 3D), none. hero: split (text + 3D orb with emoji), center, poster (huge editorial title), stage (full-screen 3D). The hero emoji sits inside the 3D orb, so choose ONE vivid emoji that symbolises the business.\n" +
    "5) Structure: after choosing the closest template, add 2-4 blocks that fit THIS business (clinic: steps for how an appointment works + pricing; gym: pricing + timeline of weekly schedule; restaurant: gallery of dishes; lawyer: steps + faq; course: timeline syllabus + pricing + cta; app: pricing + comparison table + split). Use order/hide to drop sections that make no sense. `marquee` = 4-6 short selling phrases (2-4 words each, e.g. \"تازه و دست‌ساز\"). Every list item gets its own fitting `icon` emoji.\n" +
    "6) Copy: concrete and sensory, no filler ('خوش آمدید به وب‌سایت ما', 'بهترین'), hero title max 8 words as a promise, subtitle = benefit in 1-2 sentences, feature titles 2-4 words with one-sentence text, 5-8 list items with realistic Toman prices (Persian digits, ٬ separator), stats with numbers (e.g. ۱۲۰۰+). Correct Persian half-spaces (می‌خواهید، خانهٔ).\n" +
    "7) Never put fake contact details; leave contact empty unless the user wrote them.";
  var EXAMPLE = '{"template":"business","style":"noir","color":"#c9a14a","brand":"دفتر وکالت عدالت‌یار","tagline":"مشاورهٔ حقوقی روشن و قابل‌اعتماد",' +
    '"hero":{"title":"حقتان را آگاهانه پیگیری کنید","subtitle":"مشاورهٔ خانواده، ملکی و قراردادها؛ با شفافیت در هزینه و زمان.","cta":"درخواست مشاوره","emoji":"⚖️"},"marquee":["مشاورهٔ شفاف","پیگیری منظم","محرمانگی کامل","هزینهٔ روشن"],' +
    '"about":{"title":"درباره دفتر","text":"ما هر پرونده را با یک پرسش شروع می‌کنیم: بهترین مسیر قانونی برای شما کدام است؟ پاسخ را به زبان ساده و پیش از هر اقدامی می‌شنوید.","points":["شفافیت در هزینه","گزارش پیشرفت منظم"]},' +
    '"features":{"title":"چرا عدالت‌یار؟","items":[{"icon":"🧭","title":"مسیر روشن","text":"قبل از شروع، مراحل و زمان‌بندی را می‌دانید."},{"icon":"🔒","title":"محرمانگی کامل","text":"اطلاعات پرونده فقط نزد شماست."},{"icon":"📞","title":"پاسخ‌گویی سریع","text":"پیام‌هایتان در همان روز پاسخ می‌گیرد."}]},' +
    '"stats":[{"v":"۱۲+","l":"سال تجربه"},{"v":"۸۵۰+","l":"پروندهٔ پیگیری‌شده"},{"v":"۹۶٪","l":"رضایت موکلان"}],' +
    '"blocks":[{"type":"steps","at":"features","title":"مسیر پیگیری پرونده","items":[{"title":"جلسهٔ مشاوره","text":"شرح ماجرا و بررسی مدارک."},{"title":"تعیین راهبرد","text":"گزینه‌ها و هزینه‌ها روی میز."},{"title":"پیگیری و گزارش","text":"هر مرحله به اطلاع شما می‌رسد."}]},' +
    '{"type":"cta","title":"اولین گام را همین امروز بردارید","text":"یک گفتگوی کوتاه، تصویر روشن‌تری از مسیر پیش‌رو می‌دهد.","button":"درخواست مشاوره","to":"contact"}],' +
    '"faq":[{"q":"جلسهٔ اول چقدر طول می‌کشد؟","a":"معمولاً بین ۳۰ تا ۴۵ دقیقه."},{"q":"چه مدارکی بیاورم؟","a":"هر سند مرتبط که دارید؛ در جلسه تکمیلش می‌کنیم."}],"contact":{},"hide":["list","testimonials"]}';

  var PHOTO_NOTE = "\n8) Pictures: add a \"photo\" field to hero, to gallery.items[] entries and to a \"split\" block when the subject is visual (food, place, products, people, nature). Value = \"ai: \" + 8-20 concrete ENGLISH words (subject, setting, light, style); the server paints it. No text, logos, brands or real people in pictures; never write a web address. Use 3-5 pictures in total: hero first, then a gallery of 3-4. A hero picture replaces the 3D orb. Leave \"photo\" out for abstract services where a picture adds nothing.";
  function systemFor(tier, mode) {
    tier = tier === "reason" || tier === "max" ? tier : "nova";
    if (mode === "patch") return SYSTEM_PATCH + "\nAfter the change, keep the site coherent (colors, tone).";
    if (mode === "custom") return tier === "nova" ? SYSTEM_CUSTOM_KIT + "\nStay close to the kit classes; keep your own CSS short (under 40 lines)." : SYSTEM_CUSTOM_PRO;
    var t = SYSTEM_BUILD + "\n" + DESIGN_GUIDE + PHOTO_NOTE;
    if (tier === "nova") t += "\nExample of a GOOD output for a different request (copy its quality and structure, not its content):\n" + EXAMPLE + "\nBefore answering, check: valid JSON only; style + color chosen for the mood; hero title short; marquee has 4+ phrases; 3+ features; 4+ list items with icon (if the template has a list); 2-4 fitting blocks; stats with numbers; no invented contacts. PICTURES (do not skip): the example has none only because it is a law office. If this business is visual (cafe, restaurant, bakery, shop, products, florist, travel, hotel, beauty, gym, kids, portfolio, event), you MUST include hero.photo AND gallery.items with 3 entries that each have a photo, all written as \"ai: english description\", and do not put gallery in hide.";
    return t;
  }

  function userPrompt(request) { return "User's request (the ONLY source of contact details, names and facts):\n" + String(request || "").slice(0, 1500); }

  /* شماره/ایمیل/آدرسی که در درخواست کاربر نبوده، حذف می‌شود (جلوگیری از اطلاعات جعلی) */
  function enforceContact(plan, request, pro) {
    var p = normalize(plan, pro), r = digits(String(request || "")), rl = r.toLowerCase(), rd = r.replace(/[^0-9]/g, ""), k = p.contact;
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
    if (!c.marquee.length) bad("marquee", "add 4-6 short selling phrases (2-4 words each)", 4);
    if (c.list.items.length && c.list.items.filter(function (x) { return x.icon; }).length < c.list.items.length / 2) bad("list.items", "give each item its own fitting icon emoji", 3);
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

  return { STYLES: STYLES, autoStyle: autoStyle, normalize: normalize, render: render, applyPatch: applyPatch, parseModelJson: parseModelJson, renderCustom: renderCustom, sanitizeCustom: sanitizeCustom, parseCustomHtml: parseCustomHtml, TEMPLATES: TEMPLATES, KEYS: KEYS, BLOCK_TYPES: BT, SYSTEM_BUILD: SYSTEM_BUILD, SYSTEM_PATCH: SYSTEM_PATCH, SYSTEM_CUSTOM: SYSTEM_CUSTOM, SYSTEM_CUSTOM_KIT: SYSTEM_CUSTOM_KIT, RUNTIME: RUNTIME, SYSTEM_CUSTOM_PRO: SYSTEM_CUSTOM_PRO, SYSTEM_REFINE: SYSTEM_REFINE, DESIGN_GUIDE: DESIGN_GUIDE, systemFor: systemFor, userPrompt: userPrompt, refineUser: refineUser, enforceContact: enforceContact, lint: lint, LIM: LIM };
});
