"use strict";
/* Suvreno — استودیوی وب‌سایت (مودال بازطراحی‌شده + ساخت مستقیم از چت: window.SuvSiteChat.route)
   قبلاً: صفحهٔ «سازندهٔ وب‌سایت» (قطعهٔ ۱۳ گام ۳؛ ۱۷‑ب: ادامهٔ سایت قبلی از ZIP/HTML، راهنمای انتشار، دانلود مطمئن)
   نیازمند: sitebuilder.js (window.SvSite) و preview-frame.html کنار index.html.
   ورود: دکمهٔ «ساخت وب‌سایت» در منوی ＋ کنار نوار پیام (menuSiteBtn)، یا window.SuvSite.open().
   پیش‌نمایش داخل iframe با sandbox="allow-scripts" (بدون allow-same-origin) باز می‌شود.
   دانلود در اپ: اگر پل بومی window.SuvrenoNative.saveFile(name, mime, base64) وجود داشته باشد (باید در Kotlin ساخته شود) از آن استفاده می‌شود. */
(function () {
  if (window.SuvSite) return;
  var PLUS_URL = "https://suvreno-plus.sydabolfazlmohsenpour.workers.dev/";
  var LS_VER = "SUV_SITE_VERSIONS";
  var LEVELS = [["nova", "Nova", "سریع و ارزان"], ["reason", "Reason", "فکرشده‌تر"], ["max", "Max", "بهترین کیفیت"]];
  var el = null, st = { info: null, level: "nova", design: "template", cur: null, versions: [], busy: false, view: "mobile", pend: null, last: null, mode: "new" };
  var MAX_IMPORT = 8e6, MAX_FRAGMENT = 32000;

  function token() { try { return localStorage.getItem("SUVRENO_SESSION") || ""; } catch (e) { return ""; } }
  function fa(n) { try { return Number(n).toLocaleString("fa-IR"); } catch (e) { return String(n); } }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s) { return el ? el.querySelector(s) : null; }
  function inApp() { return /SuvrenoApp/.test(navigator.userAgent || "") || !!window.SuvrenoNative; }

  function call(payload, timeout) {
    var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, timeout || 20000);
    var body = Object.assign({}, payload), tk = token();
    if (tk) body.sessionToken = tk;
    return fetch(PLUS_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ac.signal })
      .then(function (r) { return r.json(); })
      .finally(function () { clearTimeout(tm); });
  }

  /* ---------- نسخه‌ها (فقط روی همین دستگاه) ---------- */
  function loadVersions() {
    try { var v = JSON.parse(localStorage.getItem(LS_VER) || "[]"); return Array.isArray(v) ? v.slice(0, 6) : []; } catch (e) { return []; }
  }
  function saveVersions() {
    try { localStorage.setItem(LS_VER, JSON.stringify(st.versions.slice(0, 6))); }
    catch (e) { try { st.versions = st.versions.slice(0, 2); localStorage.setItem(LS_VER, JSON.stringify(st.versions)); } catch (e2) { } }
  }

  /* ---------- عکس‌های ساخته‌شده: قبل از پیش‌نمایش و دانلود داخل خودِ فایل گذاشته می‌شوند (سایت دانلودی مستقل می‌ماند) ---------- */
  var IMG_RE = /https:\/\/(?:plus-api\.suvreno\.ir|suvreno-plus\.sydabolfazlmohsenpour\.workers\.dev)\/site-img\/[a-f0-9]{32}\.jpg/g;
  var imgCache = {};
  function imgData(url) {
    if (imgCache[url]) return Promise.resolve(imgCache[url]);
    var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 15000);
    /* با PLUS_URL درخواست می‌دهیم تا مسیرِ سالم (دامنهٔ ایران/workers.dev) خودکار انتخاب شود */
    return fetch(PLUS_URL + url.slice(url.indexOf("site-img/")), { signal: ac.signal })
      .then(function (r) { if (!r.ok) throw new Error("IMG"); return r.blob(); })
      .then(blobToB64)
      .then(function (b64) { return (imgCache[url] = "data:image/jpeg;base64," + b64); })
      .catch(function () { return ""; })
      .finally(function () { clearTimeout(tm); });
  }
  function inlineImgs(doc) {
    var urls = (String(doc).match(IMG_RE) || []).filter(function (x, i, a) { return a.indexOf(x) === i; });
    return Promise.all(urls.map(imgData)).then(function (data) {
      urls.forEach(function (x, i) { if (data[i]) doc = doc.split(x).join(data[i]); });
      return doc;
    });
  }
  /* فایلِ دانلودیِ قبلی: عکس‌های داخلش دوباره به همان آدرس‌ها برمی‌گردند (و در حافظه نگه داشته می‌شوند) */
  function restoreImgs(text, cur) {
    var urls = (docOf(cur).match(IMG_RE) || []), data = text.match(/data:image\/jpeg;base64,[A-Za-z0-9+\/=]+/g) || [];
    if (!urls.length || urls.length !== data.length) return text;
    var i = 0;
    return text.replace(/data:image\/jpeg;base64,[A-Za-z0-9+\/=]+/g, function (d) { var x = urls[i++]; imgCache[x] = d; return x; });
  }

  /* ---------- ساخت سند HTML از نتیجه ---------- */
  /* اسکریپت و فونتِ ویژه فقط برای طراحی آزادِ Reason/Max. نسخه‌های ذخیره‌شدهٔ قبلی نشانه ندارند، پس از روی محتوا تشخیص داده می‌شوند. */
  function proOf(cur) { return typeof cur.pro === "boolean" ? cur.pro : /<script\b|fonts\.googleapis\.com/i.test(cur.html || ""); }
  function docOf(cur) {
    if (!cur || !window.SvSite) return "";
    try {
      if (cur.design === "free") return window.SvSite.renderCustom(cur.html || "", { brand: cur.brand || "", color: cur.color || "", credit: true, photos: true, script: proOf(cur), fonts: proOf(cur), kit: cur.kit === false ? false : undefined });
      return window.SvSite.render(cur.sitePlan);
    } catch (e) { return ""; }
  }
  function brandOf(cur) { return String(cur && (cur.brand || (cur.sitePlan && cur.sitePlan.brand)) || ""); }
  /* نام فایل دانلودی عمداً لاتین و ساده است: نام فارسی/فاصله‌دار در مدیر دانلود بعضی WebViewها خراب یا حذف می‌شود */
  function nameOf(cur) {
    var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; };
    return "suvreno-site-" + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate());
  }

  /* ---------- نشانهٔ بازیابی داخل خروجی: <!--SV1:base64--> (کامنت؛ دیده نمی‌شود) ----------
     شامل طرح/قطعهٔ اصلی و هشِ سند؛ با آن «ادامهٔ سایت قبلی» دقیقاً همان ساختار را برمی‌گرداند. */
  function b64enc(s) { return btoa(unescape(encodeURIComponent(s))); }
  function b64dec(b) { return decodeURIComponent(escape(atob(b))); }
  function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; } return h.toString(16); }
  function normDoc(s) { return String(s).replace(/\r/g, ""); }
  function exportDoc(cur, ready) {
    var doc = ready || docOf(cur); if (!doc) return "";
    var meta = { v: 1, d: cur.design === "free" ? "free" : "template", h: fnv(normDoc(doc)), brand: cur.brand || "", color: cur.color || "" };
    if (cur.design === "free") { meta.html = cur.html; meta.pro = proOf(cur); if (cur.kit === false) meta.kit = false; } else meta.p = cur.sitePlan;
    var tag = "<!--SV1:" + b64enc(JSON.stringify(meta)) + "-->\n";
    return doc.indexOf("</head>") >= 0 ? doc.replace("</head>", function () { return tag + "</head>"; }) : tag + doc;
  }

  /* ---------- ZIP ساده (بدون فشرده‌سازی) ---------- */
  var CRC = null;
  function crc32(b) {
    if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    var x = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) x = CRC[(x ^ b[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], cd = [], off = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var nm = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
      var h = [].concat([0x50, 0x4B, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(nm.length), u16(0));
      parts.push(new Uint8Array(h), nm, data);
      cd.push(new Uint8Array([].concat([0x50, 0x4B, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += h.length + nm.length + data.length;
    });
    var cdLen = 0; cd.forEach(function (p) { cdLen += p.length; });
    var end = new Uint8Array([].concat([0x50, 0x4B, 5, 6], u16(0), u16(0), u16(files.length), u16(files.length), u32(cdLen), u32(off), u16(0)));
    return new Blob(parts.concat(cd, [end]), { type: "application/zip" });
  }

  /* ---------- خواندن ZIP (روش ۰ و ۸؛ برای ۸ از DecompressionStream مرورگر) ---------- */
  function inflateRaw(u8, limit) {
    if (typeof DecompressionStream !== "function") return Promise.reject(new Error("NO_DS"));
    var ds = new DecompressionStream("deflate-raw"), w = ds.writable.getWriter();
    w.write(u8).catch(function () { }); w.close().catch(function () { });
    var rd = ds.readable.getReader(), chunks = [], n = 0;
    function pump() {
      return rd.read().then(function (r) {
        if (r.done) { var out = new Uint8Array(n), o = 0; chunks.forEach(function (c) { out.set(c, o); o += c.length; }); return out; }
        n += r.value.length; if (n > limit) { try { rd.cancel(); } catch (e) { } throw new Error("TOO_BIG"); }
        chunks.push(r.value); return pump();
      });
    }
    return pump();
  }
  function readZip(buf) {
    var u8 = new Uint8Array(buf), dv = new DataView(buf), n = u8.length, eo = -1, i;
    for (i = n - 22; i >= Math.max(0, n - 22 - 65535); i--) if (dv.getUint32(i, true) === 0x06054b50) { eo = i; break; }
    if (eo < 0) return Promise.reject(new Error("BAD_ZIP"));
    var cnt = dv.getUint16(eo + 10, true), p = dv.getUint32(eo + 16, true), list = [], dec = new TextDecoder("utf-8");
    if (cnt > 3000) return Promise.reject(new Error("BAD_ZIP"));
    for (var k = 0; k < cnt; k++) {
      if (p + 46 > n || dv.getUint32(p, true) !== 0x02014b50) break;
      var nl = dv.getUint16(p + 28, true), el2 = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      list.push({ name: dec.decode(u8.subarray(p + 46, p + 46 + nl)), method: dv.getUint16(p + 10, true), cs: dv.getUint32(p + 20, true), us: dv.getUint32(p + 24, true), lo: dv.getUint32(p + 42, true) });
      p += 46 + nl + el2 + cl;
    }
    var cand = list.filter(function (f) { return !/\/$/.test(f.name) && /\.html?$/i.test(f.name) && !/^__MACOSX\//.test(f.name); });
    if (!cand.length) return Promise.reject(new Error("NO_HTML"));
    function score(f) {
      var s = f.name.split("/").length;
      if (/(^|\/)index\.html?$/i.test(f.name)) s -= 5;
      if (/(^|\/)site\//i.test(f.name)) s -= 3;
      if (/راهنما|guide|readme/i.test(f.name)) s += 20;
      return s;
    }
    cand.sort(function (a, b) { return score(a) - score(b); });
    var f = cand[0];
    if (f.us > MAX_IMPORT || f.lo + 30 > n || dv.getUint32(f.lo, true) !== 0x04034b50) return Promise.reject(new Error(f.us > MAX_IMPORT ? "TOO_BIG" : "BAD_ZIP"));
    var ds = f.lo + 30 + dv.getUint16(f.lo + 26, true) + dv.getUint16(f.lo + 28, true), data = u8.subarray(ds, ds + f.cs);
    var pr = f.method === 0 ? Promise.resolve(data) : f.method === 8 ? inflateRaw(data, MAX_IMPORT) : Promise.reject(new Error("BAD_ZIP"));
    return pr.then(function (bytes) { var t = dec.decode(bytes); return { name: f.name, text: t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t }; });
  }

  /* ---------- ادامهٔ سایت قبلی: بازیابی دقیق از نشانه، یا تبدیل فایلِ دیگر به «قطعهٔ آزاد» ---------- */
  function metaOf(html) {
    var m = /<!--SV1:([A-Za-z0-9+\/=]+)-->\n?/.exec(html); if (!m) return null;
    try { var o = JSON.parse(b64dec(m[1])); return o && o.v === 1 ? { o: o, full: m[0] } : null; } catch (e) { return null; }
  }
  function curFromMeta(o) {
    try {
      if (o.d === "free") return typeof o.html === "string" && o.html.length > 200 ? { design: "free", html: o.html, brand: String(o.brand || ""), color: String(o.color || ""), pro: typeof o.pro === "boolean" ? o.pro : undefined, kit: o.kit === false ? false : undefined } : null;
      if (o.d === "template" && o.p && typeof o.p === "object") { var p = window.SvSite.normalize(o.p); return { design: "template", sitePlan: p, brand: p.brand }; }
    } catch (e) { }
    return null;
  }
  /* فایل غیرِ سوورنو (یا دست‌خورده) ⇒ {cur, warn[]} یا {error} */
  function curFromRaw(html) {
    var d; try { d = new DOMParser().parseFromString(html, "text/html"); } catch (e) { return { error: "فایل HTML خوانده نشد." }; }
    var warn = [], q = function (s) { return d.querySelectorAll(s).length; };
    if (q("script,iframe,object,embed")) warn.push("اسکریپت و بخش‌های جاسازی‌شده");
    if (q("form,input,textarea,select,button")) warn.push("فرم و دکمه‌های ورودی");
    var ext = Array.prototype.filter.call(d.querySelectorAll("img[src],source[src],link[href]"), function (x) { return !/^data:/i.test(x.getAttribute("src") || x.getAttribute("href") || ""); }).length;
    if (ext) warn.push("عکس، فونت یا فایل‌های بیرونی");
    var css = Array.prototype.map.call(d.querySelectorAll("style"), function (s) { return s.textContent; }).join("\n");
    var b = d.body ? d.body.cloneNode(true) : null; if (!b) return { error: "در این فایل بدنهٔ صفحه پیدا نشد." };
    Array.prototype.forEach.call(b.querySelectorAll(".sv-credit,script,style,noscript"), function (x) { x.remove(); });
    var frag = (css.trim() ? "<style>" + css + "</style>" : "") + b.innerHTML;
    if (frag.replace(/<[^>]*>/g, "").trim().length < 20 || frag.length < 200) return { error: "این فایل محتوای کافی ندارد." };
    if (frag.length > MAX_FRAGMENT) return { error: "این فایل برای اصلاح خیلی بزرگ است (بیشتر از " + fa(MAX_FRAGMENT) + " نویسه)." };
    var t = d.querySelector("title"), c = d.querySelector('meta[name="theme-color"]'), brand = t ? t.textContent.split("|")[0].trim().slice(0, 40) : "";
    return { cur: { design: "free", html: frag, brand: brand, color: c && /^#[0-9a-fA-F]{6}$/.test(c.getAttribute("content") || "") ? c.getAttribute("content") : "", kit: false }, warn: warn };
  }
  function setImp(msg, html) { var e = $("#svImp"); if (!e) return; if (html) e.innerHTML = msg; else e.textContent = msg || ""; }
  function adopt(cur, msg) {
    st.cur = cur; st.mode = "edit"; st.versions.unshift(cur); st.versions = st.versions.slice(0, 6); saveVersions(); st.pend = null;
    renderRes(); sync(); setImp(msg);
    var ta = $("#svText"); if (ta) { try { ta.focus(); } catch (e) { } }
  }
  function warnText(w) { return w && w.length ? " نکته: این بخش‌ها نگه داشته نمی‌شود: " + w.join("، ") + "." : ""; }
  function importFile(file) {
    if (!file) return;
    if (!window.SvSite) { setImp("سازندهٔ سایت هنوز بارگذاری نشده؛ صفحه را دوباره باز کن."); return; }
    if (file.size > MAX_IMPORT) { setImp("این فایل خیلی بزرگ است (بیشتر از ۸ مگابایت)."); return; }
    setImp("در حال خواندن فایل…");
    file.arrayBuffer().then(function (buf) {
      var u8 = new Uint8Array(buf);
      if (u8[0] === 0x50 && u8[1] === 0x4B) return readZip(buf).then(function (z) { return z.text; });
      var t = new TextDecoder("utf-8").decode(u8); return t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t;
    }).then(function (text) {
      if (!/<\s*(html|body|section|div|header|main)\b/i.test(text)) { setImp("این فایل یک صفحهٔ HTML نیست."); return; }
      var meta = metaOf(text), exact = meta ? curFromMeta(meta.o) : null, only = meta ? text.replace(meta.full, "") : text;
      var same = !!exact && fnv(normDoc(only)) === meta.o.h;
      if (exact) only = restoreImgs(only, exact);
      if (same) { adopt(exact, "✅ سایت قبلی دقیقاً با همان ساختار بارگذاری شد. تغییر دلخواهت را بنویس و «اعمال اصلاح» را بزن؛ فقط همان بخش عوض می‌شود."); return; }
      var raw = curFromRaw(only); if (raw.error && !exact) { setImp(raw.error); return; }
      if (exact) {
        st.pend = { exact: exact, raw: raw };
        setImp('این فایل بعد از ساخت دستی تغییر کرده است. کدام را ادامه بدهیم؟<div class="sv-st-row" style="margin-top:8px"><button class="sv-st-btn g" type="button" data-a="impExact">نسخهٔ اصلی سوورنو (تغییرهای دستی حذف می‌شود)</button>' + (raw.cur ? '<button class="sv-st-btn g" type="button" data-a="impRaw">خودِ فایل (با تغییرهای دستی)</button>' : "") + "</div>" + (raw.cur ? '<div class="sv-st-note">' + esc(warnText(raw.warn)) + "</div>" : ""), true);
        return;
      }
      adopt(raw.cur, "✅ فایل بارگذاری شد." + warnText(raw.warn) + " تغییر دلخواهت را بنویس؛ سوورنو فقط همان بخش را عوض می‌کند.");
    }).catch(function (e) {
      var m = String(e && e.message || e);
      setImp(m === "NO_DS" ? "مرورگرت ZIPِ فشرده را نمی‌خواند. فایل index.html را از داخل ZIP بیرون بیاور و همان را انتخاب کن." : m === "TOO_BIG" ? "فایل داخل ZIP خیلی بزرگ است." : m === "NO_HTML" ? "داخل این ZIP فایل index.html پیدا نشد." : "این فایل ZIP یا HTML درست خوانده نشد.");
    });
  }
  /* ---------- راهنمای انتشار (داخل ZIP و داخل اپ) ----------
     متن ساده برای کاربر غیرفنی. جزئیات Netlify/GitHub از مستندات رسمی (۶ دسامبر ۲۰۲۶) تطبیق داده شده؛
     ظاهر پنل‌ها ممکن است فرق کند و در راهنما همین گفته شده است. */
  function guideHtml(brand) {
    var b = esc(brand || "سایت تو");
    return '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>راهنمای انتشار ' + b + '</title><style>' +
      '*{box-sizing:border-box}body{margin:0;font-family:Vazirmatn,Tahoma,"Segoe UI","Noto Sans Arabic",system-ui,sans-serif;background:#f6f7fb;color:#1c2333;line-height:2;font-size:16px}' +
      '.w{max-width:760px;margin:0 auto;padding:20px 16px 60px}h1{font-size:26px;margin:10px 0}h2{font-size:19px;margin:0}p{margin:8px 0}' +
      '.lead{font-size:17px;color:#46506a}.box{background:#fff;border:1px solid #dfe3ef;border-radius:16px;padding:14px 18px;margin:14px 0}.warn{background:#fff7e6;border-color:#f3d28a}.ok{background:#eefaf3;border-color:#a8dcbc}' +
      'details{background:#fff;border:1px solid #dfe3ef;border-radius:16px;margin:12px 0;padding:6px 18px}summary{cursor:pointer;font-weight:700;font-size:17px;padding:10px 0}' +
      'ol,ul{padding-inline-start:22px;margin:6px 0 10px}li{margin:6px 0}code,.ltr{direction:ltr;unicode-bidi:embed;background:#eef0f7;border-radius:6px;padding:1px 6px;font-family:Consolas,monospace;font-size:14px}' +
      'table{width:100%;border-collapse:collapse;font-size:14px;direction:ltr}td,th{border:1px solid #dfe3ef;padding:6px 8px;text-align:left}small{color:#6b748c}.n{display:inline-block;min-width:26px;height:26px;border-radius:50%;background:#2457c5;color:#fff;text-align:center;line-height:26px;font-size:14px;margin-inline-end:8px}' +
      '</style></head><body><div class="w">' +
      '<h1>🎉 ' + b + ' آماده است</h1>' +
      '<p class="lead">این راهنما قدم‌به‌قدم می‌گوید چطور سایتت را آنلاین کنی و به دامنه‌ات وصل کنی. فنی بودن لازم نیست؛ فقط به ترتیب جلو برو. هر جا گیر کردی، آخر همین صفحه بخش «اگر مشکل پیش آمد» را ببین.</p>' +
      '<div class="box"><b>اول این سه کلمه را بدان:</b><ul>' +
      '<li><b>پوشهٔ <span class="ltr">site</span></b> = خودِ سایت تو. داخلش فایلی به نام <span class="ltr">index.html</span> هست.</li>' +
      '<li><b>دامنه</b> = آدرس سایت، مثل <span class="ltr">example.ir</span>. باید از یک ثبت‌کنندهٔ دامنه خریده باشی.</li>' +
      '<li><b>هاست</b> = جایی که فایل‌های سایت می‌ماند و همیشه روشن است تا دیگران بتوانند سایتت را ببینند.</li></ul>' +
      '<p>اگر هنوز دامنه یا هاست نداری، «قدم ۳» را بخوان.</p></div>' +

      '<details open><summary><span class="n">۱</span>ZIP را باز کن و سایتت را ببین</summary>' +
      '<ol><li><b>ویندوز:</b> روی فایل ZIP راست‌کلیک کن ← «Extract All» (استخراج همه) ← «Extract».</li>' +
      '<li><b>مک:</b> روی ZIP دوبار کلیک کن.</li>' +
      '<li><b>گوشی:</b> در برنامهٔ «فایل‌ها» (Files) روی ZIP بزن و گزینهٔ «استخراج» (Extract) را انتخاب کن.</li>' +
      '<li>بعد پوشهٔ <span class="ltr">site</span> را باز کن و روی <span class="ltr">index.html</span> دوبار بزن؛ سایتت در مرورگر باز می‌شود.</li></ol>' +
      '<p class="box warn">⚠️ حتماً ZIP را «بیرون بیاور». کار کردن داخل خودِ ZIP باعث می‌شود فایل‌ها ناقص آپلود شوند.</p></details>' +

      '<details><summary><span class="n">۲</span>شماره تماس و آدرس را اضافه کن (اگر می‌خواهی)</summary>' +
      '<p>سوورنو عمداً شماره، ایمیل و آدرس نمی‌سازد تا اطلاعات اشتباه روی سایتت نیاید.</p>' +
      '<ul><li><b>ساده‌ترین راه:</b> برگرد به سوورنو و در کادر اصلاح بنویس: «شمارهٔ تماس من <span class="ltr">0912…</span> است، آن را اضافه کن». فقط شماره‌ای که خودت بنویسی وارد سایت می‌شود. بعد دوباره ZIP بگیر.</li>' +
      '<li>یا فایل <span class="ltr">index.html</span> را با «Notepad» باز کن و خودت بنویس (سخت‌تر است و ممکن است سایت به‌هم بریزد).</li></ul></details>' +

      '<details><summary><span class="n">۳</span>دامنه و هاست ندارم؛ از کجا بگیرم؟</summary>' +
      '<ul><li>برای سایت ایرانی ساده‌ترین راه: <b>دامنهٔ <span class="ltr">.ir</span> و هاست از شرکت‌های ایرانی</b> که پرداخت تومانی دارند. معمولاً برای دامنهٔ <span class="ltr">.ir</span> کد ملی صاحب دامنه لازم است.</li>' +
      '<li>دامنه‌های بین‌المللی مثل <span class="ltr">.com</span> معمولاً پرداخت بین‌المللی می‌خواهند.</li>' +
      '<li>اگر فقط می‌خواهی سایتت را امتحان کنی، راه «Netlify» در قدم ۴ بدون دامنه هم یک آدرس موقت می‌دهد.</li>' +
      '<li>هنگام خرید هاست بپرس: «پنل <span class="ltr">cPanel</span> یا <span class="ltr">DirectAdmin</span> دارد؟ SSL رایگان دارد؟» (هر دو معمولاً دارند).</li></ul></details>' +

      '<details><summary><span class="n">۴</span>فایل‌ها را آنلاین کن (یکی از سه راه را انتخاب کن)</summary>' +
      '<h2>راه الف) هاست ایرانی (پیشنهاد اول برای کسب‌وکار)</h2><ol>' +
      '<li>وارد پنل هاست شو (آدرس و رمز را شرکت هاست برایت ایمیل یا پیامک کرده).</li>' +
      '<li>«مدیریت فایل» (<span class="ltr">File Manager</span>) را باز کن.</li>' +
      '<li>پوشهٔ <span class="ltr">public_html</span> را باز کن (گاهی اسمش <span class="ltr">www</span> یا اسم دامنه است).</li>' +
      '<li>اگر فایل‌های پیش‌فرض هاست مثل <span class="ltr">index.php</span> یا <span class="ltr">default.html</span> آن‌جاست، آن‌ها را پاک کن یا اسمشان را عوض کن.</li>' +
      '<li>دکمهٔ «آپلود» (<span class="ltr">Upload</span>) را بزن و <b>محتوای پوشهٔ site</b> (یعنی <span class="ltr">index.html</span>) را بفرست. نام فایل باید دقیقاً <span class="ltr">index.html</span> بماند.</li>' +
      '<li>نشانی دامنه‌ات را در مرورگر باز کن. اگر قدیمی دیدی، کلیدهای <span class="ltr">Ctrl+F5</span> را بزن.</li></ol>' +
      '<h2>راه ب) Netlify Drop (رایگان؛ برای امتحان یا سایت ساده)</h2><ol>' +
      '<li>در مرورگر برو به <span class="ltr">app.netlify.com/drop</span>.</li>' +
      '<li>پوشهٔ <span class="ltr">site</span> را روی صفحه بکش و رها کن (یا همان ZIP را). اگر ZIP را می‌کشی، مطمئن شو <span class="ltr">index.html</span> داخلش هست.</li>' +
      '<li>بعد از چند ثانیه یک آدرس <span class="ltr">….netlify.app</span> می‌دهد. اگر بدون ورود به حساب آپلود کردی، آن آدرس تا وقتی حساب نسازی یا وارد نشوی رمز موقت دارد؛ حساب بساز و پروژه را «مال خودت کن».</li>' +
      '<li><small>اگر صفحه باز نشد یا فایل نشان داده نشد، یک فایل خالی به نام index.html کنارش بگذار؛ این را خود Netlify می‌گوید. اگر سایت Netlify از اینترنت تو باز نشد، از راه الف استفاده کن.</small></li></ol>' +
      '<h2>راه ج) GitHub Pages (برای نمونه‌کار و سایت شخصی)</h2><ol>' +
      '<li>در GitHub یک ریپوی عمومی بساز و <span class="ltr">index.html</span> را آپلود کن.</li>' +
      '<li>از <span class="ltr">Settings ← Pages</span> شاخهٔ <span class="ltr">main</span> را انتخاب کن.</li>' +
      '<li><small>GitHub در شرایطش گفته Pages برای فروشگاه یا کسب‌وکار تجاری مناسب نیست؛ برای سایت کسب‌وکار راه الف بهتر است.</small></li></ol></details>' +

      '<details><summary><span class="n">۵</span>دامنه‌ات را به سایت وصل کن</summary>' +
      '<p>خرید دامنه به‌تنهایی کافی نیست؛ باید به دامنه بگویی «سایتم آن‌جاست». دو روش هست و هاستت می‌گوید کدام را بزنی:</p>' +
      '<h2>با هاست ایرانی</h2><ol>' +
      '<li>شرکت هاست دو آدرس به نام <b>Nameserver</b> (مثل <span class="ltr">ns1.example.com</span>) برایت می‌فرستد. اگر نفرستاد، از پشتیبانی بپرس.</li>' +
      '<li>وارد پنل جایی شو که دامنه را خریدی (ثبت‌کنندهٔ دامنه). بخش «Nameserver» یا «DNS» را پیدا کن.</li>' +
      '<li>Nameserverهای قبلی را با دو آدرسِ هاست عوض کن و ذخیره کن.</li>' +
      '<li>صبر کن. گاهی چند دقیقه، گاهی تا ۲۴ ساعت یا بیشتر طول می‌کشد تا همه‌جا اثر کند. این طبیعی است.</li></ol>' +
      '<h2>با Netlify</h2><ol><li>در پروژه‌ات دنبال بخش «Domain management» بگرد و دامنه را اضافه کن. Netlify نشانی‌هایی می‌دهد؛ همان‌ها را در پنل دامنه وارد کن (<span class="ltr">Nameserver</span> یا رکوردهای <span class="ltr">DNS</span>).</li></ol>' +
      '<h2>با GitHub Pages</h2><ol>' +
      '<li>اول در <span class="ltr">Settings ← Pages ← Custom domain</span> دامنه را بنویس و ذخیره کن؛ بعد DNS را تنظیم کن.</li>' +
      '<li>برای دامنهٔ اصلی (مثل <span class="ltr">example.com</span>) چهار رکورد <b>A</b> با این نشانی‌ها:<table><tr><td>@</td><td>A</td><td>185.199.108.153</td></tr><tr><td>@</td><td>A</td><td>185.199.109.153</td></tr><tr><td>@</td><td>A</td><td>185.199.110.153</td></tr><tr><td>@</td><td>A</td><td>185.199.111.153</td></tr></table></li>' +
      '<li>برای <span class="ltr">www</span> یک رکورد <b>CNAME</b> به <span class="ltr">USERNAME.github.io</span> (به‌جای USERNAME نام کاربری خودت).</li></ol>' +
      '<p><small>ظاهر پنل‌ها ممکن است کمی فرق کند یا عوض شده باشد؛ اگر مرحله‌ای دقیقاً مثل این نبود، اسم گزینه‌ها را در گوگل یا از پشتیبانی همان سرویس بپرس.</small></p></details>' +

      '<details><summary><span class="n">۶</span>قفل امن (https) را فعال کن</summary>' +
      '<ul><li>اگر نوار آدرس «Not secure» یا «ناامن» نشان داد، یعنی SSL فعال نیست.</li>' +
      '<li>روی هاست: در پنل دنبال «SSL» بگرد و گزینهٔ رایگان (مثل <span class="ltr">AutoSSL</span> یا <span class="ltr">Let’s Encrypt</span>) را فعال کن؛ یا از پشتیبانی بخواه.</li>' +
      '<li>Netlify و GitHub Pages معمولاً خودشان بعد از وصل شدن دامنه فعالش می‌کنند؛ فقط ممکن است کمی طول بکشد.</li></ul></details>' +

      '<details><summary><span class="n">۷</span>بعداً می‌خواهم چیزی را عوض کنم</summary>' +
      '<ol><li>برگرد به سوورنو ← «ساخت وب‌سایت» ← «ادامهٔ سایت قبلی» و همین ZIP را انتخاب کن.</li>' +
      '<li>بنویس چه چیزی عوض شود (مثلاً «قیمت لاته را ۱۲۰ هزار کن»). فقط همان بخش عوض می‌شود و بقیهٔ سایت دست نمی‌خورد.</li>' +
      '<li>ZIP جدید را بگیر و <span class="ltr">index.html</span> قدیمی روی هاست را با جدید جایگزین کن.</li></ol>' +
      '<p class="box warn">⚠️ سوورنو سایتت را نگه نمی‌دارد؛ این ZIP را جایی امن ذخیره کن.</p></details>' +

      '<details><summary>اگر مشکل پیش آمد</summary><ul>' +
      '<li><b>صفحهٔ سفید یا «۴۰۴»:</b> فایل باید دقیقاً <span class="ltr">index.html</span> باشد و مستقیم داخل <span class="ltr">public_html</span> (نه داخل یک پوشهٔ دیگر).</li>' +
      '<li><b>تغییر را نمی‌بینم:</b> <span class="ltr">Ctrl+F5</span> بزن یا سایت را در حالت ناشناس باز کن.</li>' +
      '<li><b>دامنه باز نمی‌شود:</b> احتمالاً هنوز تنظیمات پخش نشده؛ تا ۲۴ ساعت صبر کن. بعد هم باز نشد، Nameserver یا رکوردها را دوباره چک کن.</li>' +
      '<li><b>«Not secure»:</b> قدم ۶ را بخوان.</li>' +
      '<li><b>سایت به‌هم ریخته است:</b> مطمئن شو <span class="ltr">index.html</span> را جدا از ZIP و کامل آپلود کرده‌ای، و فایل را با برنامه‌ای مثل Word باز و ذخیره نکرده‌ای.</li>' +
      '<li>هنوز گیر کردی؟ از پشتیبانی هاست یا دامنه بپرس: «این فایل <span class="ltr">index.html</span> را روی <span class="ltr">public_html</span> گذاشته‌ام، چرا باز نمی‌شود؟»</li></ul></details>' +
      '<p><small>ساخته‌شده با سوورنو</small></p></div></body></html>';
  }

  /* ---------- دانلود مطمئن (زنجیرهٔ چندمرحله‌ای) ----------
     ۱) پل بومی اپ: SuvrenoNative.saveFile(name, mime, base64) ← "ok..." (باید در Kotlin ساخته شود؛ اگر نبود رد می‌شود)
     ۲) داخل اپ بدون پل: اشتراک‌گذاری فایل (navigator.share با files) اگر WebView پشتیبانی کند
     ۳) لینک دانلود معمولی؛ آدرس blob عمداً ۲ دقیقه زنده می‌ماند (مدیر دانلود WebView دیرتر می‌خواند)
     ۴) همیشه راه‌های دستی هم نشان داده می‌شود: کپی کد HTML، اشتراک‌گذاری، نمایش کد برای کپی دستی. */
  function blobToB64(blob) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1] || ""); }; r.onerror = rej; r.readAsDataURL(blob); });
  }
  function webShare(name, mime, blob) {
    try {
      if (typeof File !== "function" || !navigator.share || !navigator.canShare) return Promise.resolve(false);
      var f = new File([blob], name, { type: mime });
      if (!navigator.canShare({ files: [f] })) return Promise.resolve(false);
      return navigator.share({ files: [f], title: name }).then(function () { return true; }, function (e) { return e && e.name === "AbortError" ? true : false; });
    } catch (e) { return Promise.resolve(false); }
  }
  function anchorSave(name, blob) {
    try {
      var u = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = u; a.download = name; a.rel = "noopener"; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 120000); return true;
    } catch (e) { return false; }
  }
  function deliver(name, mime, blob) {
    var N = window.SuvrenoNative;
    var native = N && typeof N.saveFile === "function" ? blobToB64(blob).then(function (b64) {
      try { return /^ok/i.test(String(N.saveFile(name, mime, b64))); } catch (e) { return false; }
    }, function () { return false; }) : Promise.resolve(false);
    return native.then(function (ok) {
      if (ok) return "native";
      if (!inApp()) return anchorSave(name, blob) ? "link" : "manual";
      return webShare(name, mime, blob).then(function (shared) { return shared ? "share" : anchorSave(name, blob) ? "link" : "manual"; });
    });
  }
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return legacyCopy(t); }); } catch (e) { }
    return Promise.resolve(legacyCopy(t));
  }
  function legacyCopy(t) {
    try { var x = document.createElement("textarea"); x.value = t; x.style.cssText = "position:fixed;opacity:0;top:0"; document.body.appendChild(x); x.select(); var ok = document.execCommand("copy"); x.remove(); return ok; } catch (e) { return false; }
  }

  function renderDone(mode, kind, doc) {
    var box = $("#svDone"); if (!box) return;
    var where = mode === "native" ? "در پوشهٔ «دانلودها»ی گوشی ذخیره شد." : mode === "share" ? "از منوی بازشده «ذخیره در فایل‌ها» یا مسیر دلخواهت را انتخاب کن." : mode === "link" ? "دانلود شروع شد (معمولاً در پوشهٔ «دانلودها»). اگر چیزی دانلود نشد، راه‌های پایین را امتحان کن." : "دانلود خودکار انجام نشد؛ از راه‌های پایین استفاده کن.";
    box.style.display = "block";
    box.innerHTML = "<h4>✅ " + (kind === "zip" ? "فایل‌های سایتت آماده شد" : "فایل HTML سایتت آماده شد") + "</h4>" +
      '<p class="sv-st-note">' + esc(where) + "</p>" +
      '<ol class="sv-st-steps"><li><b>باز کردن:</b> ' + (kind === "zip" ? "ZIP را «استخراج» کن (داخلش پوشهٔ <code>site</code> و راهنما هست)." : "فایل <code>index.html</code> را روی هاستت آپلود کن.") + "</li>" +
      "<li><b>آنلاین کردن:</b> محتوای پوشهٔ <code>site</code> را روی هاستت (پوشهٔ <code>public_html</code>) یا Netlify Drop بگذار.</li>" +
      "<li><b>وصل کردن دامنه:</b> در پنل دامنه، Nameserver یا رکوردهای DNS را طبق راهنما بگذار.</li></ol>" +
      '<div class="sv-st-row"><button class="sv-st-btn" type="button" data-a="guide">📘 راهنمای کامل قدم‌به‌قدم</button></div>' +
      '<details class="sv-st-note" style="margin-top:10px"><summary>دانلود نشد؟ راه‌های دیگر</summary><div class="sv-st-row" style="margin:8px 0"><button class="sv-st-btn g" type="button" data-a="retry">دانلود دوباره</button><button class="sv-st-btn g" type="button" data-a="copyHtml">کپی کد HTML</button><button class="sv-st-btn g" type="button" data-a="share">اشتراک‌گذاری فایل</button></div>' +
      '<div class="sv-st-note" id="svCopyMsg"></div><textarea class="sv-st-ta" id="svRaw" readonly style="min-height:110px;direction:ltr;text-align:left;font-size:12px"></textarea>' +
      '<div class="sv-st-note">کد را کپی کن، در برنامهٔ یادداشت یا ویرایشگر بچسبان و با نام <code>index.html</code> ذخیره کن.</div></details>';
    var ra = $("#svRaw"); if (ra) ra.value = doc;
    try { box.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) { }
  }

  /* ---------- راهنما (پنل تمام‌صفحه با همان preview-frame) ---------- */
  function openGuide() {
    if (!el) return;
    var old = el.querySelector(".sv-guide"); if (old) old.remove();
    var ov = document.createElement("div"); ov.className = "sv-guide";
    ov.innerHTML = '<div class="sv-st-top"><button class="sv-st-x" type="button" data-a="guideClose" aria-label="بستن">✕</button><b>📘 راهنمای انتشار سایت</b></div>';
    var fr = document.createElement("iframe"); fr.className = "sv-gd-frame"; fr.setAttribute("sandbox", "allow-scripts"); fr.setAttribute("title", "راهنمای انتشار");
    var html = guideHtml(brandOf(st.cur)); fr.src = "preview-frame.html";
    fr.addEventListener("load", function () { try { fr.contentWindow.postMessage({ svPreview: html }, "*"); } catch (e) { } });
    ov.appendChild(fr); el.appendChild(ov);
  }

  /* ---------- رابط ---------- */
  function css() {
    if (document.getElementById("svSiteCss")) return;
    var s = document.createElement("style"); s.id = "svSiteCss";
    s.textContent = `
.sv-site{position:fixed;inset:0;z-index:10050;display:none;flex-direction:column;background:var(--bg,#030A15);color:var(--text,#f3f6ff);direction:rtl;font-family:inherit}
.sv-site.open{display:flex}
.sv-site *{box-sizing:border-box}
.sv-site::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(520px 260px at 85% -40px,rgba(var(--ac1-rgb,45,226,200),.20),transparent 70%),radial-gradient(420px 240px at 0% 30%,rgba(var(--ac3-rgb,109,124,255),.12),transparent 70%)}
.sv-st-top{position:relative;display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid rgba(127,127,127,.2);backdrop-filter:blur(8px)}
.sv-st-x{flex:none;width:40px;height:40px;border-radius:14px;border:1px solid rgba(127,127,127,.28);background:rgba(127,127,127,.12);color:inherit;font-size:18px;cursor:pointer}
.sv-st-ttl{flex:1;min-width:0}
.sv-st-ttl b{display:block;font-size:17px;line-height:1.5}
.sv-st-ttl small{display:block;font-size:12px;opacity:.7;line-height:1.6}
.sv-st-chip{flex:none;font-size:12px;padding:5px 10px;border-radius:99px;border:1px solid rgba(var(--ac1-rgb,45,226,200),.4);background:rgba(var(--ac1-rgb,45,226,200),.1);white-space:nowrap}
.sv-st-chip:empty{display:none}
.sv-st-body{position:relative;flex:1;overflow-y:auto;padding:16px 14px 90px;display:flex;flex-direction:column;gap:14px;max-width:720px;width:100%;margin:0 auto}
.sv-st-card{border:1px solid rgba(127,127,127,.22);border-radius:22px;padding:16px;background:rgba(127,127,127,.07)}
.sv-hero{border-color:rgba(var(--ac1-rgb,45,226,200),.35);background:linear-gradient(160deg,rgba(var(--ac1-rgb,45,226,200),.10),rgba(var(--ac3-rgb,109,124,255),.07) 60%,rgba(127,127,127,.05));box-shadow:0 10px 36px rgba(0,0,0,.22)}
.sv-st-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;font-size:15px;font-weight:700}
.sv-st-h span{font-weight:500;font-size:12px;opacity:.7}
.sv-st-ta{width:100%;min-height:112px;max-height:260px;resize:none;padding:13px 14px;border-radius:16px;border:1px solid rgba(127,127,127,.3);background:rgba(127,127,127,.1);color:inherit;font:inherit;font-size:15px;line-height:1.95;outline:none;transition:border-color .2s,box-shadow .2s}
.sv-st-ta:focus{border-color:rgba(var(--ac1-rgb,45,226,200),.7);box-shadow:0 0 0 3px rgba(var(--ac1-rgb,45,226,200),.16)}
.sv-chips{display:flex;gap:7px;overflow-x:auto;padding:10px 0 2px;margin:0 -2px;scrollbar-width:none}
.sv-chips::-webkit-scrollbar{display:none}
.sv-chip{flex:none;padding:7px 13px;border-radius:99px;border:1px solid rgba(127,127,127,.3);background:rgba(127,127,127,.1);color:inherit;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap}
.sv-chip:active{transform:scale(.97)}
.sv-seg{display:flex;gap:4px;padding:4px;border-radius:14px;background:rgba(127,127,127,.14);border:1px solid rgba(127,127,127,.18)}
.sv-seg button{flex:1;padding:9px 8px;border-radius:11px;border:0;background:transparent;color:inherit;font:inherit;font-size:13px;line-height:1.5;cursor:pointer;opacity:.78;transition:background .2s,opacity .2s}
.sv-seg button.on{background:rgba(var(--ac1-rgb,45,226,200),.22);opacity:1;font-weight:700;box-shadow:0 0 0 1px rgba(var(--ac1-rgb,45,226,200),.45) inset}
.sv-seg button[disabled]{opacity:.38;cursor:not-allowed}
.sv-seg small{display:block;font-size:10.5px;opacity:.75;font-weight:400}
.sv-opts{display:grid;grid-template-columns:1fr;gap:12px;margin-top:14px}
.sv-opt label{display:block;font-size:12px;opacity:.75;margin:0 2px 6px}
.sv-st-note{font-size:12.5px;line-height:1.9;opacity:.82}
.sv-st-err{color:#ff9c9c;font-size:13px;line-height:1.9}
.sv-st-err:empty{display:none}
.sv-go{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:14px;padding:15px 18px;border:0;border-radius:18px;font:inherit;font-size:16px;font-weight:800;cursor:pointer;color:var(--sv-on-accent,#04141a);background:linear-gradient(120deg,var(--ac1,#2de2c8),var(--ac3,#6d7cff) 60%,var(--ac2,#ff6fb5));box-shadow:0 8px 26px rgba(var(--ac1-rgb,45,226,200),.28);transition:transform .15s,opacity .2s}
.sv-go:active{transform:scale(.985)}
.sv-go[disabled]{opacity:.45;box-shadow:none;cursor:not-allowed}
.sv-st-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.sv-st-btn{padding:11px 16px;border-radius:14px;border:0;font:inherit;font-size:14px;font-weight:700;cursor:pointer;background:linear-gradient(135deg,var(--ac1,#2de2c8),var(--ac3,#6d7cff));color:var(--sv-on-accent,#04141a)}
.sv-st-btn.g{background:rgba(127,127,127,.18);color:inherit;font-weight:600;border:1px solid rgba(127,127,127,.22)}
.sv-st-btn[disabled]{opacity:.5}
.sv-tool{display:flex;align-items:center;gap:8px;margin-top:12px;padding-top:12px;border-top:1px dashed rgba(127,127,127,.28)}
.sv-tool button{background:none;border:0;color:inherit;font:inherit;font-size:13px;opacity:.8;cursor:pointer;padding:4px 2px;text-decoration:underline;text-underline-offset:4px}
.sv-st-imp{margin-top:10px;padding:10px 12px;border-radius:14px;background:rgba(127,127,127,.1);font-size:13px;line-height:1.9}
.sv-st-imp:empty{display:none}
.sv-pv-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.sv-pv-top .sv-seg{width:auto}
.sv-pv-top .sv-seg button{padding:7px 12px}
.sv-pv-wrap{display:flex;justify-content:center;padding:12px;border-radius:18px;background:repeating-linear-gradient(45deg,rgba(127,127,127,.09) 0 10px,rgba(127,127,127,.04) 10px 20px)}
.sv-st-frame{width:100%;height:min(64vh,560px);border:0;border-radius:14px;background:#fff;box-shadow:0 12px 34px rgba(0,0,0,.35)}
.sv-st-frame.m{max-width:380px;border:7px solid #1c2230;border-radius:26px}
.sv-st-ver{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}
.sv-st-ver button{padding:6px 12px;border-radius:99px;border:1px solid rgba(127,127,127,.3);background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer}
.sv-st-ver button.on{border-color:var(--ac1,#2de2c8);background:rgba(var(--ac1-rgb,45,226,200),.14)}
.sv-st-steps{margin:6px 0 10px;padding-inline-start:22px;font-size:13.5px;line-height:2}
.sv-st-done{border-color:rgba(60,255,170,.45)}
.sv-st-done h4{margin:0 0 6px;font-size:15px}
.sv-st-done code{direction:ltr;unicode-bidi:embed;background:rgba(127,127,127,.2);border-radius:6px;padding:1px 6px}
.sv-st-done summary{cursor:pointer}
.sv-st-done .sv-st-ta{min-height:110px;direction:ltr;text-align:left;font-size:12px}
.sv-guide{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;background:var(--bg,#030A15)}
.sv-gd-frame{flex:1;width:100%;border:0;background:#fff}
.sv-st-spin{display:inline-block;width:15px;height:15px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;animation:svSt 1s linear infinite;vertical-align:-2px}
@keyframes svSt{to{transform:rotate(360deg)}}
.sv-view{position:fixed;inset:0;z-index:10080;display:flex;flex-direction:column;background:var(--bg,#030A15);color:var(--text,#f3f6ff);direction:rtl}
.sv-view .sv-vf{flex:1;display:flex;justify-content:center;padding:10px;background:repeating-linear-gradient(45deg,rgba(127,127,127,.09) 0 10px,rgba(127,127,127,.04) 10px 20px);min-height:0}
.sv-view iframe{height:100%;width:100%;border:0;background:#fff;border-radius:14px;transition:max-width .25s}
.sv-view iframe.m{max-width:390px}.sv-view iframe.t{max-width:820px}
[data-theme="light"] .sv-go{color:#fff}
@media(min-width:640px){.sv-opts{grid-template-columns:1fr 1fr}}
/* ===== کارت سایت داخل چت ===== */
.svc{border:1px solid rgba(var(--ac1-rgb,45,226,200),.4)!important;background:linear-gradient(160deg,rgba(var(--ac1-rgb,45,226,200),.12),rgba(var(--ac3-rgb,109,124,255),.08))!important;width:min(100%,360px);max-width:100%}
.svc-h{display:flex;align-items:center;gap:8px;font-weight:800;font-size:14.5px;margin-bottom:6px}
.svc-sub{font-size:12.5px;line-height:1.9;opacity:.82}
.svc-q{margin:8px 0;padding:8px 11px;border-radius:12px;background:rgba(127,127,127,.16);font-size:13px;line-height:1.9;max-height:92px;overflow:hidden}
.svc-act{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}
.svc-act button{border:0;border-radius:12px;padding:9px 14px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;color:var(--sv-on-accent,#04141a);background:linear-gradient(135deg,var(--ac1,#2de2c8),var(--ac3,#6d7cff))}
.svc-act button.g{background:rgba(127,127,127,.22);color:inherit;font-weight:600}
.svc-act button[disabled]{opacity:.5}
.svc-load{position:relative;height:150px;margin:10px 0;border-radius:16px;overflow:hidden;background:rgba(127,127,127,.12);display:flex;align-items:center;justify-content:center}
.svc-load::before{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.14) 50%,transparent 70%);background-size:250% 100%;animation:svcSh 2.2s ease-in-out infinite}
@keyframes svcSh{0%{background-position:130% 0}100%{background-position:-130% 0}}
.svc-bars{position:absolute;inset:14px 16px;display:flex;flex-direction:column;gap:9px;opacity:.55}
.svc-bars i{display:block;height:11px;border-radius:7px;background:rgba(127,127,127,.4)}
.svc-bars i:nth-child(1){width:44%;height:16px}.svc-bars i:nth-child(2){width:86%}.svc-bars i:nth-child(3){width:70%}.svc-bars i:nth-child(4){width:92%;height:34px;margin-top:4px}
.svc-st{position:relative;z-index:1;padding:7px 14px;border-radius:99px;background:rgba(0,0,0,.55);color:#fff;font-size:12.5px;max-width:92%;text-align:center}
.svc-pv{position:relative;border-radius:16px;overflow:hidden;margin:10px 0;border:1px solid rgba(127,127,127,.3);background:#fff}
.svc-pv iframe{display:block;width:100%;height:340px;border:0;background:#fff}
.svc-pv button.svc-zoom{position:absolute;inset:auto 8px 8px auto;border:0;border-radius:10px;padding:6px 11px;font:inherit;font-size:12px;font-weight:700;background:rgba(0,0,0,.65);color:#fff;cursor:pointer}
.svc-note{font-size:12px;line-height:1.8;opacity:.85;margin-top:8px}
`;
    document.head.appendChild(s);
  }

  var IDEAS = [
    ["☕ کافه", "سایت یک کافهٔ دنج و مدرن با منوی قهوه و دسر، گالری، ساعت کاری و بخش تماس"],
    ["🦷 کلینیک", "سایت یک کلینیک دندان‌پزشکی با معرفی پزشکان، خدمات، سوالات متداول و رزرو نوبت"],
    ["💼 نمونه‌کار", "سایت نمونه‌کار شخصی یک طراح گرافیک با پروژه‌ها، مهارت‌ها، درباره من و تماس"],
    ["🛍️ فروشگاه", "صفحهٔ معرفی فروشگاه لباس زنانه با دسته‌بندی محصولات، مزیت‌ها و سوالات متداول"],
    ["🍽️ رستوران", "سایت رستوران سنتی با منوی غذاها، گالری عکس، نظر مشتری‌ها و رزرو میز"],
    ["🏋️ باشگاه", "سایت باشگاه بدنسازی با برنامه‌ها، مربی‌ها، تعرفه‌ها و بخش تماس"],
    ["🎓 آموزشگاه", "سایت آموزشگاه زبان با دوره‌ها، اساتید، نتایج دانش‌آموزان و ثبت‌نام"],
    ["🚀 لندینگ اپ", "صفحهٔ فرود برای معرفی یک اپلیکیشن موبایل با ویژگی‌ها، تصاویر، نظرات و دکمهٔ دانلود"]
  ];

  function build() {
    css();
    el = document.createElement("div"); el.className = "sv-site"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "ساخت وب‌سایت");
    el.innerHTML =
      '<div class="sv-st-top"><button class="sv-st-x" type="button" data-a="close" aria-label="بستن">✕</button>' +
      '<div class="sv-st-ttl"><b>🌐 استودیوی وب‌سایت سوورنو</b><small>یک توضیح ساده بنویس؛ سایت آماده با پیش‌نمایش می‌گیری</small></div><span class="sv-st-chip" id="svCredit"></span></div>' +
      '<div class="sv-st-body">' +
      '<div class="sv-st-card sv-hero">' +
      '<div class="sv-st-seg-wrap" id="svModeWrap" style="display:none;margin-bottom:12px"><div class="sv-seg" id="svMode"><button type="button" data-a="mode" data-m="new">✨ ساخت سایت جدید</button><button type="button" data-a="mode" data-m="edit">✏️ اصلاح همین سایت</button></div></div>' +
      '<div class="sv-st-h"><span id="svPromptT" style="font-weight:700;font-size:15px;opacity:1">سایتت را توضیح بده</span><span id="svCount"></span></div>' +
      '<textarea class="sv-st-ta" id="svText" maxlength="1500" placeholder="مثلاً: سایت یک کافهٔ دنج در شیراز با منوی قهوه و دسر، ساعت کاری و تماس"></textarea>' +
      '<div class="sv-chips" id="svChips"></div>' +
      '<div class="sv-st-note" id="svEditNote" style="display:none;margin-top:6px">✏️ فقط همان تغییر را بنویس؛ بقیهٔ سایت دست‌نخورده می‌ماند و از نو ساخته نمی‌شود.</div>' +
      '<div class="sv-opts" id="svOpts"><div class="sv-opt"><label>سطح هوش مصنوعی</label><div class="sv-seg" id="svLv"></div></div>' +
      '</div>' +
      '<div class="sv-st-note" id="svInfo" style="margin-top:10px"></div>' +
      '<button class="sv-go" type="button" data-a="go" id="svGo">✨ بساز</button>' +
      '<div class="sv-tool"><button type="button" data-a="imp" id="svImpBtn">📂 ادامهٔ سایت قبلی (ZIP یا HTML)</button></div>' +
      '<input type="file" id="svFile" accept=".zip,.html,.htm,application/zip,application/x-zip-compressed,text/html" style="display:none">' +
      '<div class="sv-st-imp" id="svImp" role="status"></div>' +
      '<div class="sv-st-err" id="svErr"></div></div>' +
      '<div class="sv-st-card" id="svRes" style="display:none"><div class="sv-pv-top"><div class="sv-st-h" style="margin:0">پیش‌نمایش</div>' +
      '<div class="sv-seg"><button type="button" data-a="vm" data-v="mobile" class="on">📱 موبایل</button><button type="button" data-a="vm" data-v="wide">🖥 عریض</button><button type="button" data-a="full">⤢</button><button type="button" data-a="vary">🎲 یک طرح دیگه</button></div></div>' +
      '<div class="sv-pv-wrap"><div id="svFrameBox" style="width:100%;display:flex;justify-content:center"></div></div>' +
      '<div class="sv-st-ver" id="svVer"></div>' +
      '<div class="sv-st-row"><button class="sv-st-btn" type="button" data-a="zip">⬇ دانلود ZIP + راهنما</button><button class="sv-st-btn g" type="button" data-a="html">فایل HTML</button><button class="sv-st-btn g" type="button" data-a="guide">📘 راهنمای انتشار</button></div>' +
      '<p class="sv-st-note" style="margin:12px 0 0">نسخه‌ها فقط روی همین دستگاه نگه داشته می‌شوند. شمارهٔ تماس و آدرس را خودت بنویس (در همین کادر اصلاح هم می‌شود)؛ سوورنو اطلاعات تماس نمی‌سازد. ZIP را جای امنی نگه دار؛ برای ویرایش بعدی «ادامهٔ سایت قبلی» را بزن.</p></div>' +
      '<div class="sv-st-card sv-st-done" id="svDone" style="display:none"></div>' +
      '</div>';
    document.body.appendChild(el);
    el.addEventListener("click", onClick);
    var ta = $("#svText");
    ta.addEventListener("input", function () { autoGrow(ta); sync(); });
    var ch = $("#svChips");
    IDEAS.forEach(function (it) { var b = document.createElement("button"); b.type = "button"; b.className = "sv-chip"; b.dataset.a = "idea"; b.textContent = it[0]; b.dataset.p = it[1]; ch.appendChild(b); });
    $("#svFile").addEventListener("change", function () { var f = this.files && this.files[0]; this.value = ""; importFile(f); });
  }
  function autoGrow(ta) { try { ta.style.height = "auto"; ta.style.height = Math.min(260, Math.max(112, ta.scrollHeight + 2)) + "px"; } catch (e) { } }

  function tierOf(id) { var t = st.info && st.info.tiers || []; for (var i = 0; i < t.length; i++) if (t[i].id === id) return t[i]; return null; }
  function usable(t) { return !!t && (t.state === "open" || t.state === "trial"); }
  var STATE_FA = { open: "", trial: "آزمایشی", locked: "با پلن پولی", cap: "سقف امروز پر شد", low: "اعتبار کم", busy: "شلوغ", off: "غیرفعال" };

  function renderLv() {
    var box = $("#svLv"); if (!box) return; box.innerHTML = "";
    LEVELS.forEach(function (L) {
      var t = tierOf(L[0]), b = document.createElement("button");
      b.type = "button"; b.dataset.a = "lv"; b.dataset.lv = L[0];
      b.className = st.level === L[0] ? "on" : ""; b.disabled = !usable(t);
      b.innerHTML = esc(L[1]) + "<small>" + esc(t ? (STATE_FA[t.state] || L[2]) : L[2]) + "</small>";
      box.appendChild(b);
    });
    var inf = $("#svInfo"), t2 = tierOf(st.level), cr = $("#svCredit");
    if (!st.info) { inf.textContent = "در حال دریافت وضعیت…"; return; }
    var s = "", editing = st.mode === "edit" && st.cur;
    if (t2) {
      var kindDesign = editing ? st.cur.design : st.design;
      var est = editing ? (t2.est && t2.est.edit) : (kindDesign === "free" ? (t2.est && (t2.est.free || t2.est.build)) : (t2.est && t2.est.build));
      if (est != null) s += "هزینهٔ تقریبی: " + fa(est) + " اعتبار";
      var left = editing ? t2.editLeft : t2.left;
      if (left != null) s += (s ? " · " : "") + (editing ? "اصلاح" : "ساخت") + " باقی‌مانده امروز: " + fa(left);
      if (t2.state === "locked") s += (s ? " · " : "") + "این سطح با پلن پولی باز می‌شود";
    }
    inf.textContent = s;
    if (cr) cr.textContent = st.info.creditsLeft != null ? fa(st.info.creditsLeft) + " اعتبار" : "";
  }

  function sync() {
    if (!el) return;
    var has = !!st.cur, txt = ($("#svText").value || "").trim();
    if (!has) st.mode = "new";
    var edit = has && st.mode === "edit";
    var wrap = $("#svModeWrap"); if (wrap) wrap.style.display = has ? "block" : "none";
    el.querySelectorAll('[data-a="mode"]').forEach(function (b) { b.classList.toggle("on", b.dataset.m === st.mode); });
    el.querySelectorAll('[data-a="design"]').forEach(function (b) { b.classList.toggle("on", b.dataset.d === (edit ? st.cur.design : st.design)); b.disabled = edit; });
    var go = $("#svGo");
    if (!st.busy) go.textContent = edit ? "✏️ اعمال تغییر روی سایت" : "✨ بساز و پیش‌نمایش بده";
    go.disabled = st.busy || txt.length < (edit ? 3 : 8) || (edit && txt.length > 600) || !usable(tierOf(st.level));
    $("#svPromptT").textContent = edit ? "چه تغییری بدهم؟" : "سایتت را توضیح بده";
    $("#svText").placeholder = edit ? "مثلاً: رنگ اصلی را آبی کن و یک بخش قیمت‌ها اضافه کن" : "مثلاً: سایت یک کافهٔ دنج در شیراز با منوی قهوه و دسر، ساعت کاری و تماس";
    var en = $("#svEditNote"); if (en) en.style.display = edit ? "block" : "none";
    var chips = $("#svChips"); if (chips) chips.style.display = edit ? "none" : "flex";
    var cnt = $("#svCount"); if (cnt) cnt.textContent = txt.length ? fa(txt.length) + " / " + fa(edit ? 600 : 1500) : "";
    renderLv();
  }

  function setErr(m) { var e = $("#svErr"); if (e) e.textContent = m || ""; }

  function frameFor(doc, cls) {
    var fr = document.createElement("iframe");
    fr.className = cls || "";
    fr.setAttribute("sandbox", "allow-scripts"); fr.setAttribute("title", "پیش‌نمایش سایت");
    fr.src = "preview-frame.html";
    fr.addEventListener("load", function () { inlineImgs(doc).then(function (full) { try { fr.contentWindow.postMessage({ svPreview: full }, "*"); } catch (e) { } }); });
    return fr;
  }

  function renderRes() {
    var box = $("#svRes"); if (!box) return;
    if (!st.cur) { box.style.display = "none"; return; }
    box.style.display = "block";
    var doc = docOf(st.cur), fb = $("#svFrameBox"); fb.innerHTML = "";
    if (!doc) { fb.textContent = "نمایش سایت ممکن نشد."; return; }
    fb.appendChild(frameFor(doc, "sv-st-frame" + (st.view === "mobile" ? " m" : "")));
    var vb = $("#svVer"); vb.innerHTML = "";
    st.versions.forEach(function (v, i) {
      var b = document.createElement("button"); b.type = "button"; b.dataset.a = "ver"; b.dataset.i = String(i);
      b.className = v === st.cur ? "on" : ""; b.textContent = "نسخهٔ " + fa(st.versions.length - i);
      vb.appendChild(b);
    });
  }

  /* چیدمان تازه برای سایت قالبی (رایگان، بدون تماس با مدل) */
  function vary(plan) {
    var p = JSON.parse(JSON.stringify(plan)), heros = ["split", "center", "poster", "stage"], old = p.theme && p.theme.hero;
    var left = heros.filter(function (h) { return h !== old; });
    p.v = 1 + Math.floor(Math.random() * 971);
    p.theme = p.theme || {}; p.theme.hero = left[Math.floor(Math.random() * left.length)];
    return p;
  }
  function curOf(res, base) {
    var cur = res.design === "free" ? { design: "free", html: res.html, brand: res.brand || (base && base.brand) || "", color: res.color || (base && base.color) || "" } : { design: "template", sitePlan: res.sitePlan, brand: res.sitePlan && res.sitePlan.brand };
    if (cur.design === "free") cur.pro = res.level === "reason" || res.level === "max" || !!(base && proOf(base)); /* اصلاح با Nova امکاناتِ قبلی را حذف نمی‌کند */
    if (base && base.kit === false && cur.design === "free") cur.kit = false; /* فایل واردشده: کیت طراحی سوورنو روی ظاهرش اثر نگذارد؛ نام و رنگ قبلی هم حفظ می‌شود */
    if (cur.design === "template" && cur.sitePlan) {
      if (!base) cur.sitePlan = vary(cur.sitePlan);
      else if (base.sitePlan && base.sitePlan.v && !cur.sitePlan.v) cur.sitePlan.v = base.sitePlan.v;
    }
    return cur;
  }
  function store(cur) { st.cur = cur; st.versions.unshift(cur); st.versions = st.versions.slice(0, 6); saveVersions(); }

  /* هستهٔ ساخت/اصلاح؛ هم مودال و هم چت از همین استفاده می‌کنند */
  function buildCore(kind, text, base, level, design) {
    var payload = { mode: kind === "edit" ? "plus-site-edit" : "plus-site-build", message: text, level: level, design: kind === "edit" ? base.design : design };
    if (kind === "edit") { if (base.design === "free") payload.html = base.html; else payload.sitePlan = base.sitePlan; }
    return call(payload, 170000).then(function (j) {
      if (!j || !j.ok) return { ok: false, message: (j && j.message) || "ساخت انجام نشد؛ چیزی از اعتبارت کم نشد. دوباره امتحان کن." };
      if (j.design === "free" ? !j.html : !j.sitePlan) return { ok: false, message: "جواب ناقص بود؛ دوباره امتحان کن." };
      return { ok: true, cur: curOf(j, kind === "edit" ? base : null), note: j.photos && j.photos.missed ? (j.photos.made ? "بعضی عکس‌ها این بار ساخته نشدند و جایشان طرح آماده نشسته." : "عکس‌ها این بار ساخته نشدند (سقف روزانهٔ عکس یا خطای موقت)؛ سایت کامل است و بعداً می‌توانی بنویسی «عکس اضافه کن».") : "" };
    }, function () { return { ok: false, message: "اتصال برقرار نشد یا طول کشید. اگر اعتبار کم شده باشد برمی‌گردد؛ چند لحظه بعد دوباره امتحان کن." }; });
  }

  function run(kind) {
    if (st.busy) return;
    var txt = ($("#svText").value || "").trim(); setErr("");
    var tier = tierOf(st.level); if (!usable(tier)) { setErr("این سطح الان در دسترس نیست."); return; }
    var base = kind === "edit" ? st.cur : null;
    st.busy = true; var btn = $("#svGo");
    sync();
    btn.innerHTML = '<span class="sv-st-spin"></span> ' + (kind === "edit" ? "در حال اصلاح…" : "در حال ساخت… (تا ۲ دقیقه)");
    buildCore(kind, txt, base, st.level, st.design).then(function (r) {
      if (!r.ok) { setErr(r.message); return; }
      store(r.cur); st.mode = "edit"; renderRes(); setImp("");
      var dn = $("#svDone"); if (dn) dn.style.display = "none";
      $("#svText").value = ""; autoGrow($("#svText"));
      if (r.note) setErr(r.note);
      refreshInfo();
      try { $("#svRes").scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) { }
    }).catch(function () { setErr("نمایش نتیجه با مشکل روبه‌رو شد؛ نسخه‌ها را از نوار «نسخه» ببین یا دوباره امتحان کن."); }).then(function () { st.busy = false; sync(); });
  }

  function viewer(cur) {
    var doc = docOf(cur); if (!doc) return;
    var v = document.createElement("div"); v.className = "sv-view";
    v.innerHTML = '<div class="sv-st-top"><button class="sv-st-x" type="button" data-x="1" aria-label="بستن">✕</button><div class="sv-st-ttl"><b>' + esc(brandOf(cur) || "پیش‌نمایش سایت") + '</b></div><div class="sv-seg" style="width:auto"><button type="button" data-d="m" class="on">📱</button><button type="button" data-d="t">▭</button><button type="button" data-d="w">🖥</button></div></div><div class="sv-vf"></div>';
    var f = frameFor(doc, "m"); v.querySelector(".sv-vf").appendChild(f);
    v.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.x) { v.remove(); return; }
      if (b.dataset.d) { f.className = b.dataset.d === "w" ? "" : b.dataset.d; v.querySelectorAll("[data-d]").forEach(function (x) { x.classList.toggle("on", x === b); }); }
    });
    document.body.appendChild(v);
  }

  function download(a, cb) {
    if (!st.cur) return;
    var cur = st.cur, raw = docOf(cur); if (!raw) return;
    inlineImgs(raw).then(function (full) {
    var doc = exportDoc(cur, full), nm = nameOf(cur), name, mime, blob;
    if (a === "html") { name = nm + ".html"; mime = "text/html"; blob = new Blob([doc], { type: "text/html;charset=utf-8" }); }
    else { name = nm + ".zip"; mime = "application/zip"; blob = zip([{ name: "راهنما-شروع-از-اینجا.html", text: guideHtml(brandOf(cur)) }, { name: "site/index.html", text: doc }]); }
    st.last = { name: name, mime: mime, blob: blob, doc: doc, kind: a };
    deliver(name, mime, blob).then(function (mode) { renderDone(mode, a, doc); if (cb) cb(mode); });
    });
  }

  function onClick(ev) {
    var b = ev.target.closest("[data-a]"); if (!b || !el.contains(b)) return;
    var a = b.dataset.a;
    if (a === "close") close();
    else if (a === "lv") { st.level = b.dataset.lv; try { localStorage.setItem("SUV_SITE_LEVEL", st.level); } catch (e) { } sync(); }
    else if (a === "vary") { if (st.cur && st.cur.design === "template") { store({ design: "template", sitePlan: vary(st.cur.sitePlan), brand: st.cur.brand }); renderRes(); sync(); } }
    else if (a === "design") { st.design = b.dataset.d; sync(); }
    else if (a === "mode") { st.mode = b.dataset.m; sync(); }
    else if (a === "idea") { var ta = $("#svText"); ta.value = b.dataset.p; autoGrow(ta); sync(); try { ta.focus(); } catch (e) { } }
    else if (a === "go") run(st.cur && st.mode === "edit" ? "edit" : "build");
    else if (a === "full") { if (st.cur) viewer(st.cur); }
    else if (a === "vm") { st.view = b.dataset.v; el.querySelectorAll('[data-a="vm"]').forEach(function (x) { x.classList.toggle("on", x === b); }); renderRes(); }
    else if (a === "ver") { var v = st.versions[Number(b.dataset.i)]; if (v) { st.cur = v; renderRes(); sync(); } }
    else if (a === "html" || a === "zip") download(a);
    else if (a === "imp") { var f = $("#svFile"); if (f) f.click(); }
    else if (a === "impExact" && st.pend) adopt(st.pend.exact, "✅ نسخهٔ اصلی سوورنو بارگذاری شد.");
    else if (a === "impRaw" && st.pend && st.pend.raw && st.pend.raw.cur) adopt(st.pend.raw.cur, "✅ خودِ فایل بارگذاری شد." + warnText(st.pend.raw.warn));
    else if (a === "guide") openGuide();
    else if (a === "guideClose") { var g = el.querySelector(".sv-guide"); if (g) g.remove(); }
    else if (a === "retry" && st.last) deliver(st.last.name, st.last.mime, st.last.blob).then(function (m) { renderDone(m, st.last.kind, st.last.doc); });
    else if (a === "copyHtml" && st.last) copyText(st.last.doc).then(function (ok) { var m = $("#svCopyMsg"); if (m) m.textContent = ok ? "کد کپی شد. در یادداشت بچسبان و با نام index.html ذخیره کن." : "کپی خودکار نشد؛ کد را از کادر پایین نگه دار و کپی کن."; });
    else if (a === "share" && st.last) webShare(st.last.name, st.last.mime, st.last.blob).then(function (ok) { var m = $("#svCopyMsg"); if (m && !ok) m.textContent = "اشتراک‌گذاری در این دستگاه پشتیبانی نمی‌شود؛ «کپی کد HTML» را بزن."; });
  }

  function refreshInfo() {
    return call({ mode: "plus-site-info" }, 15000).then(function (j) {
      if (!j || !j.ok) { st.info = null; $("#svInfo").textContent = (j && j.message) || "وضعیت سازنده دریافت نشد."; return; }
      st.info = j;
      if (!usable(tierOf(st.level))) { var f = LEVELS.filter(function (L) { return usable(tierOf(L[0])); })[0]; if (f) st.level = f[0]; }
      sync();
    }).catch(function () { $("#svInfo").textContent = "اتصال برقرار نشد."; });
  }

  function open() {
    if (!window.SvSite) { alert("سازندهٔ سایت هنوز بارگذاری نشده؛ صفحه را دوباره باز کن."); return; }
    if (!token()) { alert("برای ساخت وب‌سایت اول وارد حساب Suvreno شو."); return; }
    if (!el) build();
    if (!st.versions.length) { st.versions = loadVersions(); if (st.versions.length && !st.cur) st.cur = st.versions[0]; }
    if (st.cur) st.mode = "edit";
    try { var lv = localStorage.getItem("SUV_SITE_LEVEL"); if (lv && /^(nova|reason|max)$/.test(lv)) st.level = lv; } catch (e) { }
    el.classList.add("open"); document.body.style.overflow = "hidden";
    sync(); renderRes(); refreshInfo();
  }
  function close() { if (el) el.classList.remove("open"); document.body.style.overflow = ""; }

  function hook() {
    var menu = document.getElementById("composerMenu"); if (!menu || document.getElementById("menuSiteBtn")) return;
    var b = document.createElement("button"); b.type = "button"; b.id = "menuSiteBtn";
    b.innerHTML = "<span>🌐</span><span>ساخت وب‌سایت</span>";
    b.addEventListener("click", function () { menu.classList.remove("show"); open(); });
    menu.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook); else hook();
  /* =====================================================================
     ساخت سایت از داخل چت اصلی (بدون باز کردن مودال)
     route(متن) ⇒ true (خودش جواب داد) | false (چت معمولی ادامه بدهد)
     تشخیص: چند لایه (ساخت جدید / اصلاح سایتِ همین گفتگو / نامطمئن ⇒ سؤال با دو دکمه / هیچ‌کدام)
     ===================================================================== */
  function nz(s) {
    return String(s == null ? "" : s).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u065F\u0640]/g, "").replace(/[\u200c\u200d\u200f\u200e]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }
  var E = "(?=$|[\\s.!؟?،,;:])";
  function rx(src, fl) { return new RegExp(src.split("§").join(E), fl || ""); }
  var R = {
    site: rx("(?:وب ?سایت|سایت|لندینگ|landing|website|web ?site|web ?page|صفحه ?ی? ?(?:فرود|معرفی|اصلی|وب|شخصی|اینترنتی)|پورتفولیو|portfolio|نمونه ?کار|فروشگاه ?(?:اینترنتی|آنلاین)|وبلاگ|رزومه ?(?:ی ?)?آنلاین|منوی ?(?:آنلاین|دیجیتال)|کارت ?ویزیت ?(?:آنلاین|دیجیتال))"),
    /* فعل امری ساخت */
    build: rx("(?:بساز(?:ش|شو)?§|بسازی§|بسازید§|درست ?کن§|درست ?کنی§|درست ?کنید§|طراحی ?کن§|طراحی ?کنی§|طراحی ?کنید§|راه ?اندازی ?کن§|راه ?بنداز§|آماده ?کن§|تولید ?کن§|ایجاد ?کن§|بزن§|بزنی§|بزنید§|\\b(?:build|create|make|design|generate|develop)\\b)"),
    /* خواستن/نیاز (شامل «بسازم/طراحی کنم») */
    desire: rx("(?:می ?خوام|میخوام|می ?خواستم|نیاز ?دارم|نیاز ?به|لازم ?دارم|احتیاج|دلم ?می ?خواد|داشته ?باشم|بسازم§|درست ?کنم§|طراحی ?کنم§|راه ?بندازم§|\\bi ?(?:want|need)\\b|looking for|would like)"),
    howto: rx("(?:چطور|چگونه|چجوری|چه ?جوری|آموزش|یاد ?بگیرم|یاد ?بده|مراحل|قدم ?به ?قدم|\\bhow (?:to|do|can|should|much)\\b|tutorial|چیست§|چیه§|\\bwhat is\\b|فرق|تفاوت|مقایسه|بهترین (?:روش|راه|ابزار|پلتفرم)|هزینه|قیمت|چقدر|تعرفه|چنده§|سئو|\\bseo\\b|دامنه|هاست|\\bdomain\\b|\\bhosting\\b|شرکت ?(?:های)? ?طراحی|خدمات ?طراحی|دوره ?(?:ی)? ?طراحی|آنلاین ?کن|منتشر|انتشار|آپلود|\\bpublish\\b|\\bdeploy\\b|ثبت ?دامنه|سرور)"),
    talk: rx("(?:توضیح|معرفی ?کن|بگو§|بگید§|ایده|پیشنهاد|نظرت|نقد|مزایا|معایب|بررسی ?کن|فرق)"),
    stack: rx("(?:وردپرس|wordpress|\\bwix\\b|shopify|\\breact\\b|\\bvue\\b|angular|laravel|django|next ?js|node ?js|\\bphp\\b|پایتون|python|flutter|اندروید)"),
    code: rx("(?:(?:^|\\s)کد(?:ش|ها|های)?§|source ?code|سورس|اسکریپت|کدنویسی|برنامه ?نویس|اشکال|ارور|باگ|\\berror\\b|\\bbug\\b|debug|تابع|\\bfunction\\b)"),
    use: rx("(?:برو§|بپر§|وارد|باز ?کن|ببر§|سر ?بزن|سرچ|جستجو|بخر§|خرید|سفارش|سبد|لایک|فالو|دانلود ?کن|آدرس)"),
    brands: rx("(?:دیجی ?کالا|دیوار|اسنپ|ترب§|باسلام|گوگل|google|digikala|divar|اینستا|instagram|تلگرام|telegram|یوتیوب|youtube|آمازون|amazon|آپارات|aparat|ویکی ?پدیا)"),
    me: rx("(?:برام|برایم|برای ?من|\\bfor me\\b|واسم|واسه ?م|واسه ?ام)"),
    qword: rx("(?:چرا|چیست§|چیه§|آیا|چه ?کار|چطور|چگونه|\\bwhy\\b|\\bwhat\\b|\\bhow\\b)"),
    anew: rx("(?:دیگه§|دیگری|جدید|از ?نو|از ?اول|یکی ?دیگه|\\banother\\b|new one)"),
    eNoun: rx("(?:رنگ|فونت|خط§|عنوان|تیتر|لوگو|دکمه|بخش|سکشن|منو§|هدر|فوتر|متن|توضیح|تصویر|عکس|گالری|قیمت|تعرفه|تماس|شماره|آدرس|درباره|اسم|نام§|شعار|پس ?زمینه|تم§|تاریک|روشن|دارک|ساعت ?کار|نظرات|سوالات|فرم§|اسلایدر|بنر|صفحه|سایت|\\bheader\\b|\\bfooter\\b|\\bcolor\\b|\\bbutton\\b|\\bsection\\b|\\btitle\\b|\\bmenu\\b|\\blogo\\b|\\bfont\\b)"),
    eVerb: rx("(?:عوض|تغییر|بکن§|کن§|کنید§|بذار|بزار|بگذار|اضافه|حذف|بردار|پاک|کم ?تر|زیاد|بزرگ|کوچک|پررنگ|کمرنگ|روشن ?تر|تیره ?تر|جابه ?جا|بیار|ببر§|برگردون|بشه§|باشه§|بنویس|بزن§|\\bchange\\b|\\bmake it\\b|\\badd\\b|\\bremove\\b|\\breplace\\b|\\bupdate\\b)")
  };
  /* ⇒ { intent: "build"|"edit"|"ask"|"none" } */
  function classify(raw, hasSite) {
    var t = nz(raw);
    if (t.length < 5 || t.length > 1800) return { intent: "none" };
    if (/^\//.test(t)) return { intent: "none" };
    var site = R.site.test(t), q = R.qword.test(t);
    /* اصلاح سایتی که همین چند پیام پیش در چت ساخته شده */
    if (hasSite && t.length < 420 && R.eNoun.test(t) && R.eVerb.test(t) && !q && !R.code.test(t)) {
      if (!(site && R.build.test(t) && R.anew.test(t))) return { intent: "edit" };
    }
    if (!site) return { intent: "none" };
    var build = R.build.test(t), desire = R.desire.test(t), me = R.me.test(t);
    if (R.code.test(t) || R.stack.test(t)) return { intent: "none" };
    if (R.use.test(t) && !build) return { intent: "none" };
    if (R.talk.test(t) && !build) return { intent: "none" };
    if (R.brands.test(t) && !build && !desire) return { intent: "none" };
    if (R.howto.test(t) && !(build && me)) return { intent: "none" };
    if (build && me) return { intent: "build" };
    /* فعل ساخت و واژهٔ «سایت» نزدیک هم (حداکثر ۹۰ نویسه) */
    var close = false, mS = R.site.exec(t), mB = R.build.exec(t);
    if (mS && mB) close = Math.abs(mS.index - mB.index) <= 90;
    if (build && close) return { intent: "build" };
    if (desire) return { intent: t.length >= 22 ? "build" : "ask" };
    if (/^(?:یه|یک|یکی)? ?(?:وب ?سایت|سایت|لندینگ|صفحه ?ی? ?فرود) ?(?:برای|برا|از|مخصوص|مثل|با|ساده|حرفه ?ای|شیک)/.test(t)) return { intent: "ask" };
    return { intent: "none" };
  }

  function userTexts(n) {
    var out = [], nodes = document.querySelectorAll("#messages .message.user .bubble");
    for (var i = Math.max(0, nodes.length - 1 - n); i < nodes.length - 1; i++) {
      var c = nodes[i].cloneNode(true);
      Array.prototype.forEach.call(c.querySelectorAll(".message-time,button,.msg-actions"), function (x) { x.remove(); });
      var tx = (c.textContent || "").trim(); if (tx) out.push(tx);
    }
    return out;
  }
  /* متن نهایی برای سازنده: اگر پیام کوتاه/ارجاعی است، توضیحات قبلیِ کاربر هم اضافه می‌شود */
  function briefOf(raw) {
    var cur = String(raw || "").trim(), nzc = nz(cur);
    var vague = cur.length < 70 || /(?:اش|ش|اون|همون|همین|قبلی|بالا)\b/.test(nzc);
    if (vague) {
      var prev = userTexts(3).filter(function (x) { return !R.build.test(nz(x)) || x.length > 40; });
      if (prev.length) cur = prev.slice(-2).join("\n") + "\n" + cur;
    }
    return cur.slice(-1500);
  }
  /* «طراحی آزاد» حذف شده: همهٔ سایت‌ها با قالب ساخته می‌شوند */
  function designOf() { return "template"; }
  function wantsBest(raw) { return /(?:بهترین ?کیفیت|خیلی ?حرفه ?ای|حرفه ?ای ?ترین|با ?کیفیت ?ترین|عالی ?ترین|premium|best quality)/.test(nz(raw)); }

  var CHAT = { cur: null, row: null, busy: false, ask: null };
  function chatCard(cls, build) {
    css();
    var w = document.getElementById("messages"); if (!w) return null;
    var row = document.createElement("div"); row.className = "message ai";
    var col = document.createElement("div"); col.className = "bubble-col";
    var card = document.createElement("div"); card.className = "bubble svc " + (cls || "");
    build(card); col.appendChild(card); row.appendChild(col); w.appendChild(row);
    try { w.scrollTop = w.scrollHeight; } catch (e) { }
    card._row = row; return card;
  }
  function say(t) { try { if (window.__suvSay) window.__suvSay(t); } catch (e) { } }
  function recentSite() {
    if (!CHAT.cur || !CHAT.row || !document.body.contains(CHAT.row)) return false;
    var n = 0, nx = CHAT.row.nextElementSibling;
    while (nx) { if (nx.classList && nx.classList.contains("message")) n++; nx = nx.nextElementSibling; }
    return n <= 10;
  }
  function askCard(raw) {
    return new Promise(function (res) {
      if (CHAT.ask) { try { CHAT.ask(false); } catch (e) { } }
      var done = false, card;
      function fin(v, note) { if (done) return; done = true; CHAT.ask = null; if (card) { card.querySelectorAll("button").forEach(function (b) { b.disabled = true; }); var nt = card.querySelector(".svc-note"); if (nt) nt.textContent = note || ""; } res(v); }
      card = chatCard("", function (c) {
        c.innerHTML = '<div class="svc-h">🌐 می‌خوای یک سایت واقعی برات بسازم؟</div><div class="svc-q">' + esc(String(raw).slice(0, 200)) + '</div><div class="svc-sub">اگر بگی «بساز»، سایت کامل با پیش‌نمایش زنده همین‌جا ساخته می‌شود. اگر فقط توضیح یا ایده می‌خواستی، گزینهٔ دوم را بزن.</div><div class="svc-act"><button type="button" data-k="y">✨ بساز و پیش‌نمایش بده</button><button type="button" class="g" data-k="n">💬 فقط توضیح بده</button></div><div class="svc-note"></div>';
        c.addEventListener("click", function (e) { var b = e.target.closest("button[data-k]"); if (!b) return; if (b.dataset.k === "y") fin(true, "باشه، دارم می‌سازم…"); else fin(false, ""); });
      });
      CHAT.ask = function (v) { fin(v, ""); };
      setTimeout(function () { fin(false, ""); }, 120000);
    });
  }

  var STATUS_NEW = ["دارم نیاز و سبک سایتت را تحلیل می‌کنم…", "چیدمان بخش‌ها را طراحی می‌کنم…", "رنگ‌ها و فونت‌ها را هماهنگ می‌کنم…", "متن‌ها را می‌نویسم…", "پیش‌نمایش را آماده می‌کنم…", "کمی طول می‌کشد؛ دارم سنگ‌تمام می‌گذارم ✨"];
  var STATUS_EDIT = ["تغییرت را روی سایت اعمال می‌کنم…", "بقیهٔ سایت را دست‌نخورده نگه می‌دارم…", "پیش‌نمایش جدید را آماده می‌کنم…"];

  function workCard(kind) {
    var list = kind === "edit" ? STATUS_EDIT : STATUS_NEW, i = 0, tm = null;
    var card = chatCard("", function (c) {
      c.innerHTML = '<div class="svc-h">' + (kind === "edit" ? "✏️ در حال اصلاح سایت" : "🌐 در حال ساخت سایت") + '</div><div class="svc-load"><div class="svc-bars"><i></i><i></i><i></i><i></i></div><div class="svc-st">' + esc(list[0]) + '</div></div><div class="svc-note">می‌توانی همین‌جا چیز دیگری هم بپرسی؛ ساخت تا ۲ دقیقه طول می‌کشد.</div>';
    });
    if (card) { var stEl = card.querySelector(".svc-st"); tm = setInterval(function () { i = (i + 1) % list.length; if (stEl) stEl.textContent = list[i]; }, 3800); }
    return { card: card, stop: function () { if (tm) clearInterval(tm); tm = null; } };
  }

  function pickLevel(raw, info) {
    var tiers = info && info.tiers || [], by = {}; tiers.forEach(function (x) { by[x.id] = x; });
    function ok(id) { return usable(by[id]); }
    var pref = st.level || "nova";
    try { var s = localStorage.getItem("SUV_SITE_LEVEL"); if (s && /^(nova|reason|max)$/.test(s)) pref = s; } catch (e) { }
    if (wantsBest(raw)) { if (by.max && by.max.state === "open") return "max"; if (by.reason && by.reason.state === "open") return "reason"; }
    if (ok(pref)) return pref;
    var order = ["nova", "reason", "max"]; for (var i = 0; i < order.length; i++) if (ok(order[i])) return order[i];
    return null;
  }
  function whyNone(info) {
    var tiers = info && info.tiers || [], st1 = tiers.length ? tiers[0].state : "";
    if (st1 === "cap") return "سقف ساخت سایت امروزِ تو پر شده. فردا دوباره فعال می‌شود؛ با پلن پولی سقف بیشتر است.";
    if (st1 === "low") return "اعتبارت برای ساخت سایت کافی نیست. از بخش پلن‌ها اعتبار اضافه کن.";
    if (st1 === "busy") return "الان ظرفیت ساخت سایت شلوغ است؛ چند دقیقهٔ دیگر دوباره بگو.";
    return "ساخت سایت الان در دسترس نیست.";
  }

  function finishCard(card, cur, kind, level) {
    CHAT.cur = cur; CHAT.row = card._row;
    var brand = brandOf(cur) || "سایت تو";
    card.innerHTML = '<div class="svc-h">✅ ' + esc(brand) + (kind === "edit" ? " (اصلاح شد)" : " آماده شد") + '</div><div class="svc-pv"></div>' +
      '<div class="svc-act"><button type="button" data-k="full">⤢ تمام‌صفحه</button><button type="button" data-k="zip">⬇ دانلود ZIP</button><button type="button" class="g" data-k="open">🛠 باز کردن در استودیو</button></div><div class="svc-note"></div>';
    var pv = card.querySelector(".svc-pv"), doc = docOf(cur);
    if (doc) { pv.appendChild(frameFor(doc, "")); var z = document.createElement("button"); z.type = "button"; z.className = "svc-zoom"; z.dataset.k = "full"; z.textContent = "⤢ بزرگ‌نمایی"; pv.appendChild(z); }
    card.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]"); if (!b) return; var k = b.dataset.k, nt = card.querySelector(".svc-note");
      if (k === "full") viewer(cur);
      else if (k === "zip") { var keep = st.cur; st.cur = cur; nt.textContent = "در حال آماده‌سازی…"; download("zip", function (m) { nt.textContent = m === "native" ? "در پوشهٔ «دانلودها» ذخیره شد. راهنمای انتشار هم داخل ZIP است." : m === "share" ? "از منوی بازشده محل ذخیره را انتخاب کن." : "دانلود شروع شد؛ راهنمای انتشار هم داخل ZIP است."; }); }
      else if (k === "open") { st.cur = cur; if (st.versions.indexOf(cur) < 0) { st.versions.unshift(cur); st.versions = st.versions.slice(0, 6); saveVersions(); } open(); }
    });
    try { document.getElementById("messages").scrollTop = document.getElementById("messages").scrollHeight; } catch (e) { }
  }

  async function chatRun(kind, raw) {
    if (CHAT.busy) { say("هنوز دارم سایت قبلی را می‌سازم 🙏 تا تموم شد، درخواست بعدی‌ات را بگو."); return; }
    CHAT.busy = true;
    var wk = workCard(kind), card = wk.card;
    function fail(msg) { wk.stop(); if (card && card._row) card._row.remove(); say("⚠️ " + msg); }
    try {
      var info = null;
      try { info = await call({ mode: "plus-site-info" }, 15000); } catch (e) { info = null; }
      if (!info || !info.ok) { fail((info && info.message) || "وضعیت سازندهٔ سایت دریافت نشد؛ اینترنت را چک کن و دوباره بگو."); return; }
      st.info = info;
      var level = pickLevel(raw, info);
      if (!level) { fail(whyNone(info)); return; }
      var base = kind === "edit" ? CHAT.cur : null;
      var text = kind === "edit" ? String(raw).trim().slice(0, 600) : briefOf(raw);
      var r = await buildCore(kind, text, base, level, designOf(raw));
      wk.stop();
      if (!r.ok) { fail(r.message); return; }
      store(r.cur); st.mode = "edit"; if (el) { renderRes(); sync(); }
      refreshInfoSoft();
      finishCard(card, r.cur, kind, level);
      if (r.note) say(r.note);
      say(kind === "edit"
        ? "تغییر را روی سایت اعمال کردم ✅ پیش‌نمایش بالاست. تغییر بعدی را هم همین‌جا بنویس."
        : "سایت «" + (brandOf(r.cur) || "تو") + "» ساخته شد ✨ داخل پیش‌نمایش بالا اسکرول کن و ببین. هر تغییری خواستی همین‌جا بنویس؛ مثلاً «رنگ اصلی را آبی کن» یا «بخش قیمت‌ها را اضافه کن». برای انتشار هم «دانلود ZIP» را بزن؛ راهنمای قدم‌به‌قدم داخلش هست.");
    } catch (e) { fail("ساخت سایت انجام نشد؛ چیزی از اعتبارت کم نشد. دوباره امتحان کن."); }
    finally { CHAT.busy = false; wk.stop(); }
  }
  function refreshInfoSoft() { try { call({ mode: "plus-site-info" }, 15000).then(function (j) { if (j && j.ok) { st.info = j; if (el) sync(); } }, function () { }); } catch (e) { } }

  async function route(raw) {
    try {
      raw = String(raw || "").trim(); if (!raw) return false;
      var has = recentSite(), r = classify(raw, has);
      if (r.intent === "none") return false;
      if (!token()) { if (r.intent === "build") { say("برای ساخت وب‌سایت اول وارد حساب Suvreno شو 🔒 بعد همین درخواست را دوباره بفرست؛ سایت کامل با پیش‌نمایش برات می‌سازم."); return true; } return false; }
      if (!window.SvSite) return false;
      if (r.intent === "ask") { var yes = await askCard(raw); if (!yes) return false; r.intent = "build"; }
      await chatRun(r.intent === "edit" ? "edit" : "build", raw);
      return true;
    } catch (e) { return false; }
  }
  window.SuvSiteChat = { route: route, classify: function (s, h) { return classify(s, !!h).intent; } };

  window.SuvSite = { open: open, close: close, view: viewer };
})();
