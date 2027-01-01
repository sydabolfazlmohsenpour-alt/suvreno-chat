"use strict";
/* Suvreno network failover (net.js)
   آدرس workers.dev در ایران اغلب فیلتر/کند است. این فایل قبل از هر درخواست به Worker، بین دامنه‌ی اختصاصی
   (api.suvreno.ir / plus-api.suvreno.ir) و آدرس قدیمی workers.dev سریع‌ترین مسیرِ سالم را انتخاب و به‌خاطر می‌سپارد.
   اگر دامنه‌ی اختصاصی هنوز ساخته نشده باشد، همه‌چیز مثل قبل روی workers.dev می‌ماند. */
(function () {
  if (window.__suvNet) return;
  try {
    var raw = window.fetch.bind(window);
    var NAT_M = "", NAT_P = ""; /* مسیر سومِ حالت ملی: آدرس سرور داخل ایران (با / آخر)؛ خالی = غیرفعال */
    var GROUPS = [
      { key: "m", id: "https://suvreno.sydabolfazlmohsenpour.workers.dev/", bases: ["https://api.suvreno.ir/", "https://suvreno.sydabolfazlmohsenpour.workers.dev/"].concat(NAT_M ? [NAT_M] : []) },
      { key: "p", id: "https://suvreno-plus.sydabolfazlmohsenpour.workers.dev/", bases: ["https://plus-api.suvreno.ir/", "https://suvreno-plus.sydabolfazlmohsenpour.workers.dev/"].concat(NAT_P ? [NAT_P] : []) }
    ];
    var LS = "suv_net_v1", TTL = 20 * 60 * 1000, best = {}, pend = {}, stamp = 0;
    try {
      var c = JSON.parse(localStorage.getItem(LS) || "null");
      if (c && c.b && c.t) { stamp = c.t; for (var k in c.b) { if (typeof c.b[k] === "string") best[k] = c.b[k]; } }
    } catch (e) {}
    function save() {
      try { stamp = Date.now(); localStorage.setItem(LS, JSON.stringify({ t: stamp, b: best })); } catch (e) {}
    }
    function probe(g) {
      if (pend[g.key]) return pend[g.key];
      var p = new Promise(function (resolve) {
        var done = false, fails = 0, n = g.bases.length;
        function fail() { fails++; if (!done && fails >= n) { done = true; resolve(g.id); } }
        g.bases.forEach(function (b) {
          var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 4500);
          raw(b + "ping?t=" + Date.now(), { method: "GET", cache: "no-store", signal: ac.signal })
            .then(function (r) { return r && r.ok ? r.json() : null; })
            .then(function (j) {
              clearTimeout(tm);
              if (j && j.ok === true) { if (!done) { done = true; best[g.key] = b; save(); resolve(b); } } else fail();
            })
            .catch(function () { clearTimeout(tm); fail(); });
        });
      });
      pend[g.key] = p;
      p.then(function () { setTimeout(function () { delete pend[g.key]; }, 1500); });
      return p;
    }
    function pick(g) {
      var b = best[g.key];
      if (b) {
        if (Date.now() - stamp > TTL) { stamp = Date.now(); probe(g); }
        return Promise.resolve(b);
      }
      return probe(g);
    }
    function groupOf(u) {
      for (var i = 0; i < GROUPS.length; i++) if (u.indexOf(GROUPS[i].id) === 0) return GROUPS[i];
      return null;
    }
    window.fetch = function (input, init) {
      var u = "";
      try { u = typeof input === "string" ? input : (input && input.url) || ""; } catch (e) {}
      var g = u ? groupOf(u) : null;
      if (!g) return raw(input, init);
      var path = u.slice(g.id.length);
      function send(base) {
        var nu = base + path;
        return raw(typeof input === "string" ? nu : new Request(nu, input), init);
      }
      return pick(g).then(function (base) {
        return send(base).catch(function (err) {
          if ((err && err.name === "AbortError") || (init && init.signal && init.signal.aborted)) throw err;
          if (best[g.key] === base) delete best[g.key];
          return probe(g).then(function (b2) {
            if (b2 === base) throw err;
            return send(b2);
          });
        });
      });
    };
    window.__suvNet = { best: best, probe: function () { return Promise.all(GROUPS.map(probe)); } };
    setTimeout(function () { GROUPS.forEach(pick); }, 0);
  } catch (e) { /* در صورت هر مشکل، رفتار قبلی حفظ می‌شود */ }
})();

/* =====================================================================
   Suvreno Plus — لایه‌ی فرانت‌اند (فایل جدا؛ فقط با یک خط <script> به index.html وصل می‌شه)
   هر خطایی اینجا رخ بده، اپ اصلی و پلن رایگان دست‌نخورده کار می‌کنن.
   ⚠️ منبع حقیقتِ پلن‌ها/قیمت‌ها/سهمیه‌ها/کیف پول/انقضا فقط Worker (plus-worker.js) است. این فایل فقط وضعیتِ برگشتی از /plus-status رو نشون می‌ده و
   «درخواست» می‌فرسته (فقط کلید پلن p7/p14/p30 و نشست)؛ هیچ قیمت، مبلغ، شناسه‌ی کاربر یا سهمیه‌ای از این‌جا کنترل نمی‌شه. isPlus() فقط برای انتخاب مسیر
   و نمایش است؛ اگه دستکاری بشه Worker همچنان همه‌ی سقف‌ها و اعتبار رو خودش اعمال می‌کنه.
   پرداخت: کارت‌به‌کارت با تأیید دستی ادمین (بلوک «پرداخت کارت‌به‌کارت»)؛ اگه Worker مقدار payMode=zarinpal بده، مسیر درگاه قبلی خودکار فعال می‌شه.
   ===================================================================== */
(function () {
  try {
    /* ⚠️ این دو آدرس رو بعد از ساخت Worker جدید چک/اصلاح کن */
    const MAIN_URL = "https://suvreno.sydabolfazlmohsenpour.workers.dev/";
    const PLUS_URL = "https://suvreno-plus.sydabolfazlmohsenpour.workers.dev/";

    const origFetch = window.fetch.bind(window);
    const isEn = () => (localStorage.getItem("AM_LANG_PREF") || "") === "en";
    const t = (fa, en) => (isEn() ? en : fa);
    const num = (n) => Number(n).toLocaleString(isEn() ? "en-US" : "fa-IR");
    const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    /* ---------- وضعیت ---------- */
    let TOKEN = "";
    const findToken = () => {
      try {
        const main = localStorage.getItem("SUVRENO_SESSION") || ""; // کلید رسمی نشست در script.js
        if (main) return main;
      } catch {}
      return "";
    };
    let state = { plus: false, expiresAt: 0, priceToman: 139000, days: 14, limits: {}, features: {}, signedIn: false };
    try { Object.assign(state, JSON.parse(localStorage.getItem("SUV_PLUS_STATE") || "{}")); } catch {}
    const isPlus = () => !!state.plus && Number(state.expiresAt) > Date.now();
    /* فیلدهایی که مخصوص «همین کاربر» هستن؛ با خروج/تعویض حساب باید پاک بشن تا وضعیتِ حسابِ قبلی نمایش داده نشه */
    const USER_FIELDS = { plus: false, expiresAt: 0, planKey: "", planName: "", creditState: "ok", used: {}, refundable: false, refCode: "", refCount: 0, premiumImageLeft: 0, premiumEditLeft: 0, premiumImageUsed: 0, packUntil: 0, packMode: false, creditToman: 0, walletActive: false, daysLeft: 0, signedIn: false, usageUnavailable: false, cardOrder: null, card: null, levels: null, pro: null };
    const clearUserState = () => Object.assign(state, USER_FIELDS);
    const tokTag = () => findToken().slice(-12);
    if (!findToken() || state.tokTag !== tokTag()) clearUserState(); // نشست عوض شده/وجود نداره: وضعیتِ ذخیره‌شده معتبر نیست
    const planLabel = () => state.planKey === "pk" ? t("اعتبار جداگانه", "Credit pack") : (state.planName || (state.planKey === "p7" ? "Suvreno Start" : state.planKey === "pro" ? "Suvreno Pro" : "Suvreno Plus"));
    const planShort = () => (state.planKey === "p7" ? "START" : state.planKey === "pk" ? "CREDIT" : state.planKey === "pro" ? "PRO" : "PLUS");

    async function plusCall(payload, timeout = 15000) {
      const ac = new AbortController();
      const tm = setTimeout(() => ac.abort(), timeout);
      try {
        const body = { ...payload }; const tk = findToken(); if (tk) body.sessionToken = tk;
        const r = await origFetch(PLUS_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ac.signal });
        return await r.json();
      } finally { clearTimeout(tm); }
    }
    /* عددِ «مصرف امروز» در سایدبار از Worker اصلی می‌آید (سقف رایگان)؛ برای مشترک با عددِ واقعیِ پلن هم‌تراز می‌شود */
    function syncSidebarUsage() {
      try {
        const el = document.getElementById("usageStats");
        if (!el || !isPlus() || state.usageUnavailable) return;
        const mx = state.limits && state.limits.msg;
        if (mx == null) return;
        const txt = (state.features && state.features.creditMode)
          ? "اعتبار باقی‌مانده: " + num(state.creditToman || 0)
          : "مصرف امروز: " + Number((state.used || {}).msg || 0) + " از " + mx + " پیام";
        if (el.textContent !== txt) el.textContent = txt;
      } catch {}
    }
    let usageObs = null;
    function watchSidebarUsage() {
      try {
        const el = document.getElementById("usageStats");
        if (!el || usageObs || typeof MutationObserver === "undefined") return;
        usageObs = new MutationObserver(() => syncSidebarUsage());
        usageObs.observe(el, { childList: true, characterData: true, subtree: true });
      } catch {}
    }
    async function refreshStatus() {
      try {
        const s = await plusCall({ mode: "plus-status" });
        if (s && s.ok) {
          const prevWait = !!(state.cardOrder && (state.cardOrder.status === "submitted" || state.cardOrder.status === "awaiting")), wasPlus = isPlus(), prevExp = Number(state.expiresAt) || 0;
          clearUserState(); // اول فیلدهای کاربر پاک می‌شن، بعد فقط چیزی که سرور گفته میاد (جلوی ماندنِ دیتای کهنه)
          state = { ...state, ...s, tokTag: tokTag() };
          localStorage.setItem("SUV_PLUS_STATE", JSON.stringify(state));
          renderBox(); watchSidebarUsage(); syncSidebarUsage(); renderPill(); renderOrderBanner(); renderInviteSettings(); renderBotLink(false); try { renderLv(); } catch {}
          if (cardEl && cardEl.isConnected) renderCardSheet();
          if (prevWait && !state.cardOrder && isPlus() && (!wasPlus || Number(state.expiresAt) > prevExp)) toast(t("✨ پرداختت تأیید شد و پلنت فعال شد!", "✨ Your payment was confirmed and your plan is active!"), 6000);
        }
      } catch {}
    }

    /* ---------- استایل ---------- */
    const css = `
.plus-box{margin:0 0 10px;padding:11px 12px;border-radius:16px;background:linear-gradient(135deg,rgba(var(--ac1-rgb),.22),rgba(var(--ac3-rgb),.22),rgba(var(--ac2-rgb),.18));border:1px solid rgba(var(--ac3-rgb),.45);display:flex;align-items:center;gap:10px;cursor:pointer;color:#fff;font-family:inherit;width:100%;text-align:start}
.plus-box:active{transform:scale(.98)}
.plus-box .pb-ic{font-size:calc(22px * var(--fs,1))}.plus-box .pb-t{font-weight:700;font-size:calc(14px * var(--fs,1))}.plus-box .pb-s{font-size:calc(11.5px * var(--fs,1));opacity:.8;margin-top:2px}
.plus-box .pb-go{margin-inline-start:auto;background:linear-gradient(135deg,var(--ac1),var(--ac3));border-radius:10px;padding:6px 11px;font-size:calc(12px * var(--fs,1));font-weight:700;white-space:nowrap}
.plus-pill{display:inline-block;margin-inline-start:6px;padding:1px 7px;border-radius:8px;font-size:calc(9.5px * var(--fs,1));font-weight:700;color:#fff;background:linear-gradient(135deg,var(--ac1),var(--ac3),var(--ac2));vertical-align:middle}
#plusPage{position:fixed;inset:0;z-index:99999;background:#050b18;color:#fff;overflow-y:auto;font-family:inherit;display:none}
#plusPage.open{display:block}
#plusPage .pp-in{max-width:560px;margin:0 auto;padding:18px 16px 48px}
#plusPage .pp-x{position:sticky;top:0;float:inline-end;background:rgba(255,255,255,.1);border:0;color:#fff;width:38px;height:38px;border-radius:50%;font-size:calc(20px * var(--fs,1));cursor:pointer;z-index:2}
#plusPage h1{margin:26px 0 4px;font-size:calc(26px * var(--fs,1));font-weight:700;background:linear-gradient(135deg,var(--ac1),var(--ac3),var(--ac2));-webkit-background-clip:text;background-clip:text;color:transparent;text-align:center}
#plusPage .pp-sub{text-align:center;opacity:.75;font-size:calc(13px * var(--fs,1));margin-bottom:16px}
#plusPage .pp-price{text-align:center;padding:18px;border-radius:20px;background:linear-gradient(135deg,rgba(var(--ac1-rgb),.2),rgba(var(--ac3-rgb),.2));border:1px solid rgba(var(--ac3-rgb),.5);margin-bottom:18px}
#plusPage .pp-price b{font-size:calc(34px * var(--fs,1));display:block}#plusPage .pp-price span{opacity:.8;font-size:calc(13px * var(--fs,1))}
#plusPage .pp-status{margin-bottom:14px;padding:12px;border-radius:14px;background:rgba(60,200,120,.15);border:1px solid rgba(60,200,120,.5);font-size:calc(13px * var(--fs,1));text-align:center}
#plusPage table{width:100%;border-collapse:collapse;font-size:calc(12.5px * var(--fs,1))}
#plusPage th,#plusPage td{padding:9px 4px;border-bottom:1px solid rgba(255,255,255,.09);text-align:center;vertical-align:middle}
#plusPage th:first-child,#plusPage td:first-child{text-align:start;font-weight:600}
#plusPage th.pl{color:var(--ac-soft)}#plusPage td.pl{color:#fff;font-weight:700;background:rgba(var(--ac3-rgb),.12)}#plusPage th.mo{color:var(--ac-soft)}#plusPage td.mo{color:#fff;font-weight:700;background:rgba(var(--ac2-rgb),.16)}#plusPage th.pr{color:#ffcf5c}#plusPage td.pr{color:#fff;font-weight:700;background:rgba(255,196,60,.14)}
#plusPage td.fr{opacity:.65}
#plusPage .pp-note{margin-top:14px;font-size:calc(11.5px * var(--fs,1));opacity:.6;text-align:center;line-height:1.7}
#plusPage .pp-pay{display:block;width:100%;max-width:560px;margin:0 auto;border:0;border-radius:16px;padding:15px;font-size:calc(16px * var(--fs,1));font-weight:700;color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--ac1),var(--ac3))}
#plusPage .pp-pay[disabled]{opacity:.6}
.plus-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#1b2540!important;color:#fff!important;padding:11px 16px;border-radius:14px;z-index:100000;font-size:calc(13px * var(--fs,1));max-width:88%;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.4)}
.plus-sheet{position:fixed;left:0;right:0;bottom:0;z-index:99998;padding:16px;background:#0d1730!important;color:#fff!important;border-top:1px solid rgba(var(--ac3-rgb),.5);border-radius:20px 20px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.5);text-align:center}
.plus-sheet p{color:#fff!important;margin:0 0 12px;font-size:calc(14px * var(--fs,1));line-height:1.7}
.plus-sheet button{border:0;border-radius:12px;padding:11px 18px;font-weight:700;font-size:calc(14px * var(--fs,1));color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--ac1),var(--ac3));margin:0 4px}
.plus-sheet button.gh{background:rgba(255,255,255,.12)}
.plus-mem-chip{display:inline-block;margin:6px 12px;padding:4px 11px;border-radius:12px;font-size:calc(12px * var(--fs,1));background:rgba(var(--ac3-rgb),.16);border:1px solid rgba(var(--ac3-rgb),.4);color:inherit}
.pp-sec{margin-top:18px;padding:14px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);font-size:calc(13px * var(--fs,1));line-height:1.8}
.pp-sec h3{margin:0 0 8px;font-size:calc(14px * var(--fs,1))}
.pp-sec textarea{width:100%;min-height:70px;box-sizing:border-box;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.3);color:#fff;padding:9px;font-family:inherit;font-size:calc(13px * var(--fs,1))}
.pp-sec button,.pp-mini{border:0;border-radius:10px;padding:8px 13px;font-weight:700;font-size:calc(12.5px * var(--fs,1));color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--ac1),var(--ac3));margin:6px 4px 0 0}
.pp-sec button.gh{background:rgba(255,255,255,.14)}
#plusPage .pp-pay.alt{background:rgba(255,255,255,.14)}
.plus-search-label{margin-inline-start:8px;font-size:calc(12.5px * var(--fs,1));opacity:.85;vertical-align:middle}
#plusPage th.st{color:var(--ac-soft)}#plusPage td.st{font-weight:600}
.pp-plans{display:grid;grid-template-columns:1fr;gap:16px;margin:14px 0 10px}.pp-packs{display:grid;grid-template-columns:1fr;gap:14px;margin:8px 0 18px}.pp-sech{margin:18px 0 4px;font-weight:700;font-size:calc(15px * var(--fs,1))}.pp-sechs{font-size:calc(12px * var(--fs,1));opacity:.8;line-height:1.8;margin-bottom:6px}.pp-pack{border-style:dashed}
.pp-plan{position:relative;display:flex;flex-direction:column;padding:16px 10px 12px;border-radius:18px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.16);text-align:center}
.pp-plan.best{background:linear-gradient(135deg,rgba(var(--ac1-rgb),.2),rgba(var(--ac3-rgb),.2));border-color:rgba(var(--ac3-rgb),.65)}
.pp-badge{position:absolute;top:-9px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,var(--ac1),var(--ac3));border-radius:9px;padding:1px 9px;font-size:calc(10px * var(--fs,1));font-weight:700;white-space:nowrap}
.pp-plan.pl-p7{background:linear-gradient(135deg,rgba(40,200,150,.16),rgba(40,200,150,.05));border-color:rgba(40,200,150,.6)}.pp-badge.bd-p7{background:linear-gradient(135deg,#17b890,#2fd6a0);color:#05261c}
.pp-plan.pl-p30{background:linear-gradient(135deg,rgba(80,140,255,.2),rgba(120,90,255,.12));border-color:rgba(110,150,255,.7)}.pp-badge.bd-p30{background:linear-gradient(135deg,#4f8cff,#7a63ff);color:#fff}
.pp-plan.pl-pro{background:linear-gradient(135deg,rgba(255,196,60,.22),rgba(255,120,60,.12));border-color:rgba(255,196,60,.8);box-shadow:0 0 22px rgba(255,196,60,.18)}.pp-badge.bd-pro{background:linear-gradient(135deg,#ffcf5c,#ff9a3c);color:#2a1800}
.pp-trust{text-align:center;margin:14px 0 6px}.pp-trust a{display:inline-block;background:#fff;padding:6px 12px;border-radius:12px;line-height:0}.pp-trust img{max-width:100%;height:auto}
.pp-pn{font-weight:700;font-size:calc(14px * var(--fs,1))}
.pp-pp{margin-top:4px}.pp-pp b{font-size:calc(24px * var(--fs,1))}.pp-pp span{font-size:calc(12px * var(--fs,1));opacity:.8}
.pp-pd{font-size:calc(11px * var(--fs,1));opacity:.75;margin:2px 0 8px}
.pp-pt{font-size:calc(11.5px * var(--fs,1));opacity:.85;line-height:1.7;margin-bottom:8px}
.pp-fe{list-style:none;padding:0;margin:0 0 10px;font-size:calc(11.5px * var(--fs,1));text-align:start;line-height:1.9}
#plusPage .pp-plan .pp-pay{margin:auto 0 0;padding:11px 6px;font-size:calc(13.5px * var(--fs,1));border-radius:13px}
.pp-sec.warn{background:rgba(255,170,60,.12);border-color:rgba(255,170,60,.5)}
#plusPage .pp-legal a{color:var(--ac-soft);text-decoration:none}
#plusPage .pp-legal{opacity:.85}
.pp-sec.okc{background:rgba(60,200,120,.12);border-color:rgba(60,200,120,.45)}
.pc-ov{position:fixed;inset:0;z-index:100001;background:rgba(3,8,20,.88);overflow-y:auto;display:flex;justify-content:center;padding:14px;font-family:inherit}
.pc-box{position:relative;width:100%;max-width:520px;margin:auto;background:#0d1730!important;color:#fff!important;border:1px solid rgba(var(--ac3-rgb),.5);border-radius:20px;padding:18px 16px 16px}
.pc-x{position:absolute;top:10px;inset-inline-end:10px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:calc(19px * var(--fs,1));cursor:pointer}
.pc-h{font-size:calc(18px * var(--fs,1));font-weight:700;text-align:center;margin:2px 36px 2px}
.pc-sub{text-align:center;opacity:.8;font-size:calc(13px * var(--fs,1));margin-bottom:10px}
.pc-step{margin-top:12px;padding:12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);font-size:calc(13px * var(--fs,1));line-height:1.8}
.pc-step.okc{background:rgba(60,200,120,.12);border-color:rgba(60,200,120,.45)}
.pc-step.warn{background:rgba(255,170,60,.12);border-color:rgba(255,170,60,.5)}
.pc-step h4{margin:0 0 8px;font-size:calc(13.5px * var(--fs,1))}
.pc-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:7px 0;padding:9px 10px;border-radius:12px;background:rgba(0,0,0,.28)}
.pc-lbl{font-size:calc(11.5px * var(--fs,1));opacity:.72;line-height:1.7}
.pc-val{font-weight:700;font-size:calc(16px * var(--fs,1));direction:ltr;unicode-bidi:plaintext;letter-spacing:.4px;word-break:break-all;text-align:start}
.pc-cp{flex-shrink:0;border:0;border-radius:9px;padding:7px 12px;font-size:calc(12px * var(--fs,1));font-weight:700;color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--ac1),var(--ac3));font-family:inherit}
.pc-in{width:100%;box-sizing:border-box;margin:5px 0 9px;padding:11px;border-radius:11px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.3);color:#fff;font-size:calc(16px * var(--fs,1));direction:ltr;text-align:center;font-family:inherit}
.pc-go{display:block;width:100%;margin-top:10px;border:0;border-radius:14px;padding:13px;font-size:calc(15px * var(--fs,1));font-weight:700;color:#fff;cursor:pointer;font-family:inherit;background:linear-gradient(135deg,var(--ac1),var(--ac3))}
.pc-go.pc-gh{background:rgba(255,255,255,.13);font-weight:700}
.pc-go[disabled]{opacity:.6}
.pc-note{margin-top:12px;font-size:calc(11.5px * var(--fs,1));opacity:.62;text-align:center;line-height:1.8}`;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

    const toast = (msg, ms = 3500) => {
      const d = document.createElement("div"); d.className = "plus-toast"; d.textContent = msg;
      document.body.appendChild(d); setTimeout(() => d.remove(), ms);
    };

    /* ---------- کادر سایدبار ---------- */
    let box = null;
    const packList = () => (Array.isArray(state.packs) ? state.packs : []).filter((k) => k && /^c\d+$/.test(String(k.key)) && Number(k.price) > 0 && Number(k.credits) > 0);
    const isPackOrder = (o) => !!o && /^c\d+$/.test(String(o.plan || ""));
    function renderBox() {
      const foot = document.getElementById("sidebarFooter");
      if (!foot) return;
      if (!box || !box.isConnected) {
        box = document.createElement("button"); box.type = "button"; box.className = "plus-box"; box.id = "plusPromoBox";
        box.addEventListener("click", openPage);
        foot.insertBefore(box, foot.firstChild);
      }
      if (isPlus()) {
        const d = Math.max(1, Math.ceil((state.expiresAt - Date.now()) / 864e5));
        const pkm = state.planKey === "pk";
        const go = pkm ? t("افزودن", "Add") : state.planKey === "p7" ? t("ارتقا", "Upgrade") : t("تمدید", "Renew");
        box.innerHTML = `<span class="pb-ic">✨</span><span><div class="pb-t">${esc(planLabel())}</div><div class="pb-s">${pkm ? t(num(state.creditToman || 0) + " اعتبار · " + num(d) + " روز مانده", num(state.creditToman || 0) + " credits · " + d + " days left") : t("فعال · " + num(d) + " روز مانده", "Active · " + d + " days left")}</div></span><span class="pb-go">${go}</span>`;
      } else {
        const p7 = (state.plans && state.plans.p7) || {};
        let sub = p7.price ? t("پلن‌ها از " + num(p7.price) + " تومان", "Plans from " + num(p7.price) + " Toman") : t("جواب‌ها و تصویرهای بهتر", "Better answers & images");
        const pks = packList(); if (p7.price && pks.length) { const mp = Math.min(...pks.map((k) => Number(k.price))); sub += t(" · اعتبار از " + num(mp), " · credit from " + num(mp)); }
        const oc = isIap() ? null : state.cardOrder; let go = t("ارتقا", "Upgrade");
        if (oc && oc.status === "submitted") { sub = t("پرداختت منتظر تأییده ⏳", "Payment awaiting confirmation ⏳"); go = t("مشاهده", "View"); }
        else if (oc && oc.status === "awaiting") { sub = t("یه سفارش پرداخت باز داری", "You have an open payment order"); go = t("ادامه", "Continue"); }
        box.innerHTML = `<span class="pb-ic">✨</span><span><div class="pb-t">Suvreno Plus</div><div class="pb-s">${sub}</div></span><span class="pb-go">${go}</span>`;
      }
    }
    function renderPill() {
      const n = document.getElementById("accountChipName");
      if (!n) return;
      const old = n.parentNode.querySelector(".plus-pill");
      if (isPlus() && !old) { const p = document.createElement("span"); p.className = "plus-pill"; p.textContent = planShort(); n.after(p); }
      if (isPlus() && old && old.textContent !== planShort()) old.textContent = planShort();
      if (!isPlus() && old) old.remove();
    }

    /* ---------- صفحه‌ی Plus ---------- */
    let page = null;
    const perDay = (P) => Math.round(Number(P.price) / Math.max(1, Number(P.days)));
    /* ⚠️ منبع حقیقت = backend (/plus-status → plans/free/features). این جدول فقط «fallbackِ سازگاری» است برای وقتی که
       هنوز جوابی از سرور نیومده یا Worker قدیمیه؛ به‌محض اینکه backend مقدار معتبر بده، همیشه همون جایگزین می‌شه. */
    const FB = {
      free: { msg: 30, gen: 5, edit: 5, search: 3, history: 12, note: 8000 },
      p7: { key: "p7", name: "Suvreno Start", price: 38000, days: 7, walletToman: 4700, limits: { msg: 1000, gen: 300, edit: 300, search: 300, pmsg: 100000, premiumImage: 1, history: 18, note: 16000 } },
      p14: { key: "p14", name: "Suvreno Plus", price: 139000, days: 14, walletToman: 9500, limits: { msg: 1000, gen: 300, edit: 300, search: 300, pmsg: 100000, premiumImage: 5, history: 24, note: 24000 } },
      p30: { key: "p30", name: "Suvreno Plus Moon", price: 279000, days: 30, walletToman: 21500, limits: { msg: 1200, gen: 360, edit: 360, search: 360, pmsg: 100000, premiumImage: 12, history: 28, note: 28000 } },
      pro: { key: "pro", name: "Suvreno Pro", price: 990000, days: 30, walletToman: 80000, limits: { msg: 1200, gen: 360, edit: 360, search: 360, pmsg: 100000, premiumImage: 20, history: 28, note: 28000 } },
    };
    const plansOf = () => {
      const pl = state.plans || {};
      /* قیمت Start فقط در نسخه‌ی فروشگاهی (Bazaar/Myket): کمیسیون استور از قیمت کم می‌شود، پس SKU باید در پنل استور دقیقاً همین عدد باشد. */
      const IAP_PRICE = { p7: 49000 };
      const iapAdj = (o, k) => { try { if (isIap() && IAP_PRICE[k]) return { ...o, price: IAP_PRICE[k] }; } catch {} return o; };
      const mk = (k, legacy) => { const b = pl[k] || {}; return { ...FB[k], ...(legacy || {}), ...b, limits: { ...FB[k].limits, ...(b.limits || {}) } }; };
      return {
        p7: iapAdj(mk("p7"), "p7"),
        p14: mk("p14", { price: state.priceToman || FB.p14.price, days: state.days || FB.p14.days }), // priceToman/days = فیلدهای قدیمیِ Worker
        p30: mk("p30"),
        pro: mk("pro"),
      };
    };
    const freeOf = () => ({ ...FB.free, ...(state.free || {}) });
    const refOf = () => ({ days: 14, max: 10, credits: 200, ...(state.referral || {}) }); // fallback = مقادیر پیش‌فرض Worker (CFG.REF_DAYS / REF_MAX)
    // جدول مقایسه‌ی Free | Start | Plus؛ همه‌ی اعداد از backend (plansOf/freeOf) ساخته می‌شن
    function rowsFor(K) {
      const F = state.features || {}, fr = freeOf(), P = plansOf(), L7 = P.p7.limits, L14 = P.p14.limits, L30 = P[K].limits;
      const na = "—", soon = t("به‌زودی", "Soon");
      const walP = P[K].walletToman; /* Worker پیش‌تر همه‌ی پلن‌ها (از جمله Pro) را به واحد اعتبار تبدیل کرده؛ تقسیم دوباره باعث نمایش ۸٬۰۰۰ به‌جای ۸۰٬۰۰۰ می‌شد */ // Pro در کد به تومان نگه‌داری می‌شود (مثل proCard: ÷۱۰ = اعتبار)
      const msgs = (v) => t(num(v) + " پیام", v + " msgs");
      const chars = (v) => t(num(Math.round(v / 1000)) + " هزار کاراکتر", Math.round(v / 1000) + "K chars");
      const toman = (v) => t(num(v) + " تومان", num(v) + " Toman");
      const days = (v) => t(num(v) + " روز", v + " days");
      const smart = t("هوشمند، در هر پیام", "Every message, smart");
      const M = state.models || {}, mStart = M.start || "gemini-2.5-flash-lite", mPlus = M.plus || M.text || "gemini-3.1-flash-lite", mImg = M.premiumImage || M.image || "gemini-2.5-flash-image";
      const pt = !!F.premiumText, pi = !!(F.premiumImage || F.premiumEdit);
      if (F.creditMode) {
        const FC = state.freeCosts || { chat: 10, gen: 40, genQ: 60, edit: 60, search: 7 }, C = state.costs || {}, cr = (v) => t(num(v) + " اعتبار", num(v) + " credits"), ap = (v) => v == null ? na : t("≈ " + num(v) + " اعتبار", "≈ " + num(v) + " credits");
        return [
          [t("قیمت", "Price"), t("رایگان", "Free"), toman(P.p7.price), toman(P.p14.price), toman(P[K].price)],
          [t("مدت اشتراک", "Duration"), na, days(P.p7.days), days(P.p14.days), days(P[K].days)],
          [t("اعتبار (هزینه‌ی هر کار از اون کم می‌شه)", "Credit (every action spends it)"), t(num((fr.credits != null ? fr.credits : Math.round((fr.msg || 0) * 10))) + " اعتبار، هر روز شارژ", num((fr.credits != null ? fr.credits : Math.round((fr.msg || 0) * 10))) + " credits, refilled daily"), cr(P.p7.walletToman), cr(P.p14.walletToman), cr(walP)],
          [t("هر پیام چت (بسته به طول و سختی پیام)", "Each chat message (by length & difficulty)"), ap(FC.chat), ap(C.chat), ap(C.chat), ap(C.chat)],
          [t("ساخت تصویر", "Image creation"), ap(FC.gen), ap(C.gen), ap(C.gen), ap(C.gen)],
          [t("ساخت تصویر با کیفیت بالا", "High-quality image"), ap(FC.genQ), ap(C.genQ), ap(C.genQ), ap(C.genQ)],
          [t("ویرایش تصویر", "Image edit"), ap(FC.edit), ap(pi ? C.premiumImg : C.edit), ap(pi ? C.premiumImg : C.edit), ap(pi ? C.premiumImg : C.edit)],
          [t("جست‌وجوی وب (هر بار، جدا از هزینه‌ی پیام)", "Web search (each, besides message cost)"), ap(FC.search), ap(C.search), ap(C.search), ap(C.search)],
          [t("اعتبار مصرف‌نشده با تمدید", "Unused credit on renewal"), na, t("منتقل می‌شه", "Carries over"), t("منتقل می‌شه", "Carries over"), t("منتقل می‌شه", "Carries over")],
          [t("حافظه‌ی گفتگو", "Chat context"), msgs(fr.history), msgs(L7.history), msgs(L14.history), msgs(L30.history)],
          [t("حافظه‌ی بلندمدت", "Long-term memory"), chars(fr.note), chars(L7.note), chars(L14.note), chars(L30.note)],
          [t("دسترسی به چت‌های قبلی", "Past-chat recall"), t("فقط ابتدای گفتگو", "Start of chat only"), smart, smart, smart],
        ];
      }
      return [
        [t("قیمت", "Price"), t("رایگان", "Free"), toman(P.p7.price), toman(P.p14.price), toman(P[K].price)],
        [t("مدت اشتراک", "Duration"), na, days(P.p7.days), days(P.p14.days), days(P[K].days)],
        [t("پیام در روز", "Messages / day"), num(fr.msg), num(L7.msg), num(L14.msg), num(L30.msg)],
        [t("ساخت تصویر در روز", "Images / day"), num(fr.gen), num(L7.gen), num(L14.gen), num(L30.gen)],
        [t("ویرایش تصویر در روز", "Edits / day"), num(fr.edit), num(L7.edit), num(L14.edit), num(L30.edit)],
        [t("جست‌وجوی وب در روز (بدون کسر از اعتبار)", "Web searches / day (no wallet cost)"), num(fr.search), num(L7.search), num(L14.search), num(L30.search)],
        [t("پیام پریمیوم در روز (جزو پیام‌های روزانه)", "Premium text msgs / day (part of daily msgs)"), na, pt ? num(L7.pmsg) : soon, pt ? num(L14.pmsg) : soon, pt ? num(L30.pmsg) : soon],
        // یک سهمیه‌ی مشترک برای «ساخت کیفیت بالا» و «ویرایش»، برای کل دوره‌ی اشتراک (روزانه صفر نمی‌شه)
        [t("تصویر پریمیوم در کل دوره، نه روزانه (ساخت «کیفیت بالا» + ویرایش)", "Premium images per whole period, not daily (high-quality create + edit)"), na, pi ? num(L7.premiumImage) : soon, pi ? num(L14.premiumImage) : soon, pi ? num(L30.premiumImage) : soon],
        [t("اعتبار کیف پول (متن/تصویر پریمیوم، ساخت و ویرایش)", "Wallet credit (premium text/images, create & edit)"), na, toman(P.p7.walletToman), toman(P.p14.walletToman), toman(walP)],
        [t("حافظه‌ی گفتگو", "Chat context"), msgs(fr.history), msgs(L7.history), msgs(L14.history), msgs(L30.history)],
        [t("حافظه‌ی بلندمدت", "Long-term memory"), chars(fr.note), chars(L7.note), chars(L14.note), chars(L30.note)],
        [t("دسترسی به چت‌های قبلی", "Past-chat recall"), t("فقط ابتدای گفتگو", "Start of chat only"), smart, smart, smart],
        [t("مدل پاسخ‌ها", "Answer model"), "Suvreno Nova", mStart, mPlus, mPlus],
        [t("ساخت تصویر (بدون سهمیه‌ی پریمیوم)", "Image creation (non-premium)"), t("سرویس رایگان", "Free service"), "FLUX", "FLUX", "FLUX"],
        [t("مدل تصویر پریمیوم", "Premium image model"), na, pi ? mImg : soon, pi ? mImg : soon, pi ? mImg : soon],
      ];
    }
    function rows() {
      const A = rowsFor("p30"), B = rowsFor("pro");
      return A.map((r, i) => {
        let pr = B[i] ? B[i][4] : "—";
        if (/مدل پاسخ‌ها|Answer model/.test(String(r[0]))) pr = t("انتخاب آزاد بین ۱۰ مدل قوی", "Choose from 10 strong models");
        return r.concat([pr]);
      });
    }
    /* =====================================================================
       نقشه‌راه فروش: تخفیف و کد تخفیف، «اشتراک من»، بازخورد، گالری مقایسه‌ی کیفیت Free و Plus
       ===================================================================== */
    let discCode = "", discPrev = {}, acctData = null, cmpList = null, cmpKind = "gen", cmpCat = "", cmpSel = "";
    const cmpImgs = new Map();
    const faDate = (ms) => { try { return new Date(ms).toLocaleDateString(isEn() ? "en-GB" : "fa-IR", { year: "numeric", month: "2-digit", day: "2-digit" }); } catch { return ""; } };
    function promoFor(key) {
      if (isIap() || !(key === "p7" || key === "p14" || key === "p30")) return null;
      const d = discPrev[key]; if (d && d.price < d.base) return { price: d.price, base: d.base, percent: d.percent, label: t("کد " + discCode, "Code " + discCode) };
      const p = (state.promo || {})[key]; if (p && p.price < p.base) return { price: p.price, base: p.base, percent: p.percent, label: p.banner || p.title || t("تخفیف ویژه", "Special offer") };
      return null;
    }
    function salesCss() {
      if (document.getElementById("plusSalesCss")) return;
      const st = document.createElement("style"); st.id = "plusSalesCss";
      st.textContent = ".pp-old{text-decoration:line-through;opacity:.55;font-size:calc(13px * var(--fs,1));margin-inline-end:6px}.pp-off{display:inline-block;margin-top:4px;padding:2px 9px;border-radius:9px;background:linear-gradient(135deg,#ff9a3c,var(--ac2));color:#fff;font-size:calc(11px * var(--fs,1));font-weight:700}"
        + ".pp-code{display:flex;gap:6px;margin-top:10px}.pp-code input{flex:1;min-width:0;box-sizing:border-box;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.3);color:#fff;padding:9px;font-family:inherit;direction:ltr;text-transform:uppercase}"
        + ".pp-promo{margin-top:14px;padding:12px 14px;border-radius:16px;background:linear-gradient(135deg,rgba(255,154,60,.2),rgba(var(--ac2-rgb),.2));border:1px solid rgba(255,154,60,.5);font-size:calc(13px * var(--fs,1));line-height:1.8}"
        + ".pp-tbl{width:100%;border-collapse:collapse;margin-top:8px;font-size:calc(12px * var(--fs,1))}.pp-tbl td,.pp-tbl th{padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.1);text-align:start}"
        + ".pp-stars button{font-size:calc(20px * var(--fs,1));background:none!important;padding:2px 3px!important;opacity:.45}.pp-stars button.on{opacity:1}"
        + ".pp-sec select,.pp-sec input.pp-in2{width:100%;box-sizing:border-box;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.3);color:#fff;padding:9px;font-family:inherit;margin:6px 0}"
        + ".cmp-tabs,.cmp-cats{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.cmp-tabs button,.cmp-cats button{background:rgba(255,255,255,.12)!important}.cmp-tabs button.on,.cmp-cats button.on{background:linear-gradient(135deg,var(--ac1),var(--ac3))!important}"
        + ".cmp-box{position:relative;direction:ltr;border-radius:14px;overflow:hidden;background:#000;margin-top:8px;user-select:none}.cmp-box img{display:block;width:100%;height:auto}.cmp-box .cmp-top{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cmp-box .cmp-bot{position:relative}"
        + ".cmp-lb{position:absolute;top:8px;padding:2px 9px;border-radius:9px;background:rgba(0,0,0,.6);font-size:calc(11px * var(--fs,1));font-weight:700}.cmp-box input[type=range]{position:absolute;left:0;right:0;bottom:8px;width:92%;margin:0 4%}"
        + ".cmp-orig{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:calc(12px * var(--fs,1))}.cmp-orig img{width:64px;height:64px;object-fit:cover;border-radius:8px}";
      document.head.appendChild(st);
    }
    function renderPromoBox() {
      const el = page && page.querySelector("#ppPromo"); if (!el) return;
      if (isIap()) { el.innerHTML = ""; return; }
      const ps = state.promo || {}, any = ps.p7 || ps.p14 || ps.p30;
      let h = "";
      if (any) h += `<div class="pp-promo">${esc(any.banner || any.title || t("🎁 تخفیف ویژه", "🎁 Special offer"))} — ${t("قیمت‌های تخفیف‌خورده روی کارت‌های پایین نشان داده شده.", "Discounted prices are shown on the plan cards below.")}</div>`;
      if (findToken()) h += `<div class="pp-sec"><h3>${t("کد تخفیف داری؟", "Have a discount code?")}</h3><div class="pp-code"><input id="ppCode" maxlength="24" autocomplete="off" placeholder="CODE" value="${esc(discCode)}"><button type="button" id="ppCodeGo">${t("اعمال", "Apply")}</button>${discCode ? `<button type="button" class="gh" id="ppCodeClr">${t("حذف", "Clear")}</button>` : ""}</div><div style="font-size:11.5px;opacity:.75;margin-top:6px">${t("تخفیف‌ها جمع نمی‌شن؛ بهترین تخفیفِ مجاز برات اعمال می‌شه. تخفیف برای پرداخت کارت‌به‌کارت است.", "Discounts don't stack; the best eligible one applies. Discounts apply to card-to-card payments.")}</div></div>`;
      el.innerHTML = h;
      const go = el.querySelector("#ppCodeGo"), inp = el.querySelector("#ppCode"), clr = el.querySelector("#ppCodeClr");
      if (clr) clr.addEventListener("click", () => { discCode = ""; discPrev = {}; renderPromoBox(); fillPlansOnly(); });
      if (go) go.addEventListener("click", async () => {
        const c = String(inp.value || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24);
        if (!c) { toast(t("کد را وارد کن.", "Enter a code.")); return; }
        go.disabled = true;
        try {
          const PK3 = ["p7", "p14", "p30"], rs = await Promise.all(PK3.map((k) => plusCall({ mode: "plus-discount-check", plan: k, code: c })));
          const prev = {}; let msg = "";
          rs.forEach((r, i) => { if (r && r.ok) prev[PK3[i]] = { price: r.price, base: r.base, percent: r.percent }; else if (r && r.message) msg = r.message; });
          if (!Object.keys(prev).length) { toast(msg || t("کد معتبر نیست.", "Invalid code."), 5000); }
          else { discCode = c; discPrev = prev; toast(t("کد تخفیف اعمال شد ✅", "Discount applied ✅")); renderPromoBox(); fillPlansOnly(); }
        } catch { toast(t("بررسی کد انجام نشد؛ دوباره امتحان کن.", "Couldn't check the code; try again.")); }
        go.disabled = false;
      });
    }
    function fillPlansOnly() { if (page) page.querySelector("#ppPlans").innerHTML = planCard("p7", false) + planCard("p14", true) + planCard("p30", false) + proCard(); }
    async function renderAcct() {
      const el = page && page.querySelector("#ppAcct"); if (!el) return;
      if (!findToken()) { el.innerHTML = ""; return; }
      if (!acctData) { try { const r = await plusCall({ mode: "plus-account" }); if (r && r.ok) acctData = r; } catch {} }
      const A = acctData || { payments: [], orders: [] };
      const stName = { awaiting: t("منتظر پرداخت", "Awaiting payment"), submitted: t("در حال بررسی", "Under review"), approved: t("تأیید شد", "Approved"), rejected: t("رد شد", "Rejected"), expired: t("منقضی", "Expired"), cancelled: t("لغو شد", "Cancelled") };
      const mName = { card: t("کارت‌به‌کارت", "Card"), myket: t("مایکت", "Myket"), bazaar: t("بازار", "Bazaar"), gateway: t("درگاه", "Gateway") };
      let h = `<div class="pp-sec"><h3>${t("اشتراک من", "My subscription")}</h3>`;
      if (isPlus()) {
        const d = Math.max(1, Math.ceil((state.expiresAt - Date.now()) / 864e5));
        h += `${esc(planLabel())} · ${t("تا " + faDate(state.expiresAt) + " (" + num(d) + " روز مانده)", "until " + faDate(state.expiresAt) + " (" + d + " days left)")}`;
        if (state.creditToman != null) h += `<br>${t("اعتبار باقی‌مانده: " + num(state.creditToman), "Remaining credit: " + num(state.creditToman))}`;
        if (d <= 3) h += `<br><b>${t("⏰ اشتراکت به‌زودی تموم می‌شه؛ از کارت‌های بالا تمدیدش کن.", "⏰ Your plan ends soon; renew it from the cards above.")}</b>`;
      } else h += t("اشتراک فعالی نداری.", "You have no active plan.");
      const open = (A.orders || []).find((o) => o.status === "awaiting" || o.status === "submitted");
      if (open) h += `<br>${t("پیگیری پرداخت: سفارش " + esc(open.code) + " — " + (stName[open.status] || ""), "Payment tracking: order " + esc(open.code) + " — " + (stName[open.status] || ""))}`;
      h += `</div><div class="pp-sec"><h3>${t("تاریخچه‌ی خرید", "Purchase history")}</h3>`;
      if (!(A.payments || []).length) h += t("هنوز خریدی ثبت نشده.", "No purchases yet.");
      else h += `<table class="pp-tbl"><tr><th>${t("تاریخ", "Date")}</th><th>${t("پلن", "Plan")}</th><th>${t("مبلغ", "Amount")}</th><th>${t("روش", "Method")}</th></tr>${A.payments.map((p) => `<tr><td>${faDate(p.at)}</td><td>${esc(p.planName)}</td><td>${p.base > p.amount ? `<s style="opacity:.55">${num(p.base)}</s> ` : ""}${num(p.amount)}${p.status === "refund_requested" ? " ↩︎" : ""}</td><td>${mName[p.method] || ""}</td></tr>`).join("")}</table>`;
      const bad = (A.orders || []).filter((o) => o.status === "rejected");
      h += `<div style="margin-top:8px;font-size:12px;opacity:.85">${t("مشکل در پرداخت؟ ", "Payment problem? ")}<a href="mailto:suvreno.ir@gmail.com?subject=${encodeURIComponent("Suvreno " + (open ? open.code : bad[0] ? bad[0].code : ""))}" style="color:var(--ac-soft)">${t("پیام به پشتیبانی", "Contact support")}</a></div></div>`;
      el.innerHTML = h;
    }
    function renderFeedback() {
      const el = document.getElementById("fbBody"); if (!el) return;
      if (!findToken()) { el.innerHTML = `<div class="pp-sec" style="text-align:center">${t("برای فرستادن نظر اول وارد Suvreno شو 🔒", "Please sign in to send feedback 🔒")}</div>`; return; }
      el.innerHTML = `<div class="pp-sec"><h3>${t("نظرت درباره‌ی Suvreno", "Your feedback")}</h3>
        <select id="fbKind"><option value="praise">${t("چه چیزی خوب بود؟", "What did you like?")}</option><option value="weakness">${t("چه چیزی باید بهتر بشه؟", "What should improve?")}</option><option value="idea">${t("قابلیت پیشنهادی", "Feature suggestion")}</option><option value="bug">${t("گزارش مشکل", "Report a problem")}</option></select>
        <div class="pp-stars" id="fbStars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-n="${n}">⭐</button>`).join("")}</div>
        <textarea id="fbText" maxlength="800" placeholder="${t("نظرت رو بنویس…", "Write your feedback…")}"></textarea>
        <label style="display:block;font-size:12px;margin:6px 0" id="fbPubL"><input type="checkbox" id="fbPub"> ${t("اجازه می‌دم این نظر (فقط با اسم کوچک) در سایت و اپ نمایش داده بشه", "I allow this to be shown publicly (first name only)")}</label>
        <input class="pp-in2" id="fbName" maxlength="30" placeholder="${t("نام نمایشی (اختیاری)", "Display name (optional)")}">
        <button type="button" id="fbSend">${t("ارسال", "Send")}</button></div>`;
      let rating = 0;
      const stars = el.querySelector("#fbStars");
      stars.addEventListener("click", (e) => { const b = e.target.closest("button[data-n]"); if (!b) return; rating = Number(b.getAttribute("data-n")); stars.querySelectorAll("button").forEach((x) => x.classList.toggle("on", Number(x.getAttribute("data-n")) <= rating)); });
      const kind = el.querySelector("#fbKind"), pubL = el.querySelector("#fbPubL");
      kind.addEventListener("change", () => { pubL.style.display = kind.value === "praise" ? "block" : "none"; }); pubL.style.display = "block";
      el.querySelector("#fbSend").addEventListener("click", async (ev) => {
        const b = ev.currentTarget, text = el.querySelector("#fbText").value.trim();
        if (text.length < 10) { toast(t("متن رو کمی کامل‌تر بنویس.", "Please write a bit more.")); return; }
        b.disabled = true;
        try {
          const r = await plusCall({ mode: "plus-feedback-send", kind: kind.value, rating, text, allowPublic: !!el.querySelector("#fbPub").checked && kind.value === "praise", displayName: el.querySelector("#fbName").value.trim() });
          if (r && r.ok) { toast(t("ممنون از نظرت 💙", "Thanks for your feedback 💙"), 4500); el.querySelector("#fbText").value = ""; closeFbModal(); } else toast((r && r.message) || t("ارسال نشد.", "Not sent."), 5000);
        } catch { toast(t("ارسال نشد؛ دوباره امتحان کن.", "Not sent; try again.")); }
        b.disabled = false;
      });
    }
    async function cmpImg(id, side) {
      const k = id + ":" + side; if (cmpImgs.has(k)) return cmpImgs.get(k);
      try { const r = await plusCall({ mode: "plus-compare-image", id, side }, 20000); if (r && r.ok && r.image) { cmpImgs.set(k, r.image); return r.image; } } catch {}
      return "";
    }
    async function renderCompare() {
      const el = page && page.querySelector("#ppCompare"); if (!el) return;
      if (!cmpList) { try { const r = await plusCall({ mode: "plus-compare-list" }); cmpList = r && r.ok ? (r.items || []) : []; } catch { cmpList = []; } }
      if (!cmpList.length) { el.innerHTML = ""; return; }
      const kinds = ["gen", "edit"].filter((k) => cmpList.some((i) => i.kind === k));
      if (!kinds.includes(cmpKind)) cmpKind = kinds[0];
      const ofKind = cmpList.filter((i) => i.kind === cmpKind), cats = [...new Set(ofKind.map((i) => i.cat).filter(Boolean))];
      if (cmpCat && !cats.includes(cmpCat)) cmpCat = "";
      const items = ofKind.filter((i) => !cmpCat || i.cat === cmpCat);
      if (!items.some((i) => i.id === cmpSel)) cmpSel = items[0] ? items[0].id : "";
      const cur = items.find((i) => i.id === cmpSel);
      el.innerHTML = `<div class="pp-sec"><h3>${t("تفاوت کیفیت رو با چشم خودت ببین", "See the quality difference yourself")}</h3>
        <div style="font-size:12px;opacity:.8">${t("هر دو تصویر با «دقیقاً همون پرامپت» ساخته شدن؛ فقط مدل فرق داره. نوار رو بکش.", "Both images use exactly the same prompt; only the model differs. Drag the slider.")}</div>
        <div class="cmp-tabs">${kinds.map((k) => `<button type="button" data-k="${k}" class="${k === cmpKind ? "on" : ""}">${k === "gen" ? t("ساخت تصویر", "Image creation") : t("ویرایش تصویر", "Image editing")}</button>`).join("")}</div>
        <div class="cmp-cats">${cats.map((c) => `<button type="button" data-c="${esc(c)}" class="${c === cmpCat ? "on" : ""}">${esc(c)}</button>`).join("")}</div>
        <div class="cmp-cats">${items.map((i, n) => `<button type="button" data-i="${esc(i.id)}" class="${i.id === cmpSel ? "on" : ""}">${esc(i.title || String(n + 1))}</button>`).join("")}</div>
        <div id="cmpView"></div>
        <button type="button" id="cmpGo" style="margin-top:10px">${t("تجربه‌ی کیفیت بالاتر با Suvreno Plus", "Try higher quality with Suvreno Plus")}</button></div>`;
      el.onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.id === "cmpGo") { const pl = page.querySelector("#ppPlans"); if (pl) pl.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
        if (b.dataset.k) { cmpKind = b.dataset.k; cmpCat = ""; cmpSel = ""; renderCompare(); }
        else if (b.dataset.c !== undefined) { cmpCat = cmpCat === b.dataset.c ? "" : b.dataset.c; cmpSel = ""; renderCompare(); }
        else if (b.dataset.i) { cmpSel = b.dataset.i; renderCompare(); }
      };
      const v = el.querySelector("#cmpView"); if (!cur) { v.innerHTML = ""; return; }
      v.innerHTML = `<div class="loadingc" style="padding:20px;text-align:center;opacity:.7">…</div>`;
      const want = cur.id, [fr, pl, og] = await Promise.all([cmpImg(cur.id, "free"), cmpImg(cur.id, "plus"), cur.hasOrig ? cmpImg(cur.id, "orig") : Promise.resolve("")]);
      if (cmpSel !== want || !el.contains(v)) return;
      if (!fr || !pl) { v.innerHTML = `<div style="opacity:.7;padding:10px">${t("بارگذاری تصویر انجام نشد.", "Couldn't load the images.")}</div>`; return; }
      v.innerHTML = `${og ? `<div class="cmp-orig"><img src="${og}" alt=""><span>${t("عکس اصلیِ آپلودشده", "Original photo")}</span></div>` : ""}
        <div class="cmp-box"><img class="cmp-bot" src="${fr}" alt="Free"><img class="cmp-top" src="${pl}" alt="Plus" style="clip-path:inset(0 0 0 50%)"><span class="cmp-lb" style="left:8px">${t("رایگان", "Free")}</span><span class="cmp-lb" style="right:8px">Plus</span><input type="range" min="0" max="100" value="50" aria-label="compare"></div>
        ${cur.prompt ? `<div style="font-size:12px;opacity:.8;margin-top:6px">${t("پرامپت: ", "Prompt: ")}${esc(cur.prompt)}</div>` : ""}`;
      const rg = v.querySelector("input"), top = v.querySelector(".cmp-top");
      rg.addEventListener("input", () => { top.style.clipPath = "inset(0 0 0 " + rg.value + "%)"; });
    }
    /* ---------- ایجنت Suvreno (افزونه‌ی Chrome): کد اتصال ---------- */
    let agentCode = null, agentBusy = false;
    function renderAgent() {
      const x = document.getElementById("ppAgent"); if (!x) return;
      const live = agentCode && agentCode.until > Date.now();
      x.innerHTML = `<div class="pp-sec"><h3>🤖 ${t("ایجنت Suvreno (افزونه‌ی Chrome)", "Suvreno Agent (Chrome extension)")}</h3>
        <div>${t("با افزونه‌ی Chrome، ایجنت با اجازه‌ی خودت توی مرورگر کامپیوترت کار می‌کنه: جست‌وجو، افزودن به سبد خرید و نوشتن مقاله. قبل از خرید، انتشار و ارسال حتماً ازت تأیید می‌گیره و پرداخت نهایی با خودته.", "With the Chrome extension, the agent works in your desktop browser with your permission: searching, adding to cart and writing articles. It asks before buying, publishing or sending, and the final payment is always yours.")}</div>
        <div class="pp-mut" style="margin-top:6px">${t("رایگان: ۳ کار در هفته با مدل ساده و مرحله‌های محدود. پلن‌ها (Start و Plus): مدل قوی‌تر، مرحله‌ها و سهمیه‌ی روزانه‌ی خیلی بیشتر؛ اعتبار جداگانه هم کار می‌کند ولی سقفش از پلن‌ها کمتر است (هر مرحله از اعتبار کم می‌شه).", "Free: 3 tasks per week with the basic model and few steps. Plans (Start and Plus): a stronger model and much higher step and daily limits; separate credit packs work too but with lower limits than plans (each step uses credit).")}</div>
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" data-ag="code">${t("ساخت کد اتصال", "Create connect code")}</button>
          <a class="pp-agdl" href="suvreno-agent.zip" download style="align-self:center">⬇ ${t("دانلود افزونه", "Download extension")}</a>
        </div>
        <div id="ppAgOut">${live ? `<div style="margin-top:10px;font-size:26px;font-weight:800;letter-spacing:3px;direction:ltr;text-align:center">${esc(agentCode.code)}</div><div class="pp-mut" style="text-align:center">${esc(agentCode.note)}</div>` : ""}</div>
        <div style="margin-top:8px"><button type="button" data-ag="revoke" class="gh">${t("قطع اتصال همه‌ی افزونه‌ها", "Disconnect all extensions")}</button></div></div>`;
      x.onclick = async (e) => {
        const b = e.target && e.target.closest ? e.target.closest("button[data-ag]") : null; if (!b || agentBusy) return;
        if (!findToken()) { toast(t("اول وارد حساب Suvreno شو 🔒", "Sign in to Suvreno first 🔒")); return; }
        agentBusy = true; b.disabled = true;
        try {
          if (b.getAttribute("data-ag") === "code") {
            const r = await plusCall({ mode: "agent-pair-create", device: "web" }, 20000);
            if (r && r.ok) {
              const q = r.quota || {};
              agentCode = { code: r.code, until: Date.now() + 9 * 60000, note: t("این کد رو توی افزونه بنویس (۱۰ دقیقه اعتبار داره). سطح فعلی: ", "Enter this in the extension (valid 10 minutes). Current level: ") + (r.tierLabel || "") + (r.tier === "free" ? " — " + num(q.left) + "/" + num(q.cap) + t(" کار این هفته", " tasks this week") : "") };
            } else toast((r && r.message) || t("ساخت کد انجام نشد.", "Couldn't create the code."), 5000);
          } else {
            const r = await plusCall({ mode: "agent-revoke" }, 20000);
            agentCode = null; toast((r && r.message) || t("انجام نشد.", "Failed."));
          }
        } catch { toast(t("اتصال برقرار نشد؛ دوباره امتحان کن.", "Connection failed; try again.")); }
        agentBusy = false; renderAgent();
      };
    }
    /* ---------- ایجنت گوشی (اپ اندروید با سرویس دسترسی‌پذیری؛ فقط در ساخت‌های مخصوص دیده می‌شود) ---------- */
    let phLog = [], phRunning = false;
    const phNative = () => (window.SuvrenoNative && typeof window.SuvrenoNative.agentAvailable === "function" && window.SuvrenoNative.agentAvailable()) ? window.SuvrenoNative : null;
    window.amAgentEvent = (json) => {
      let o; try { o = JSON.parse(json); } catch { return; }
      phLog.push(o); if (phLog.length > 40) phLog.shift();
      if (o.type === "done" || o.type === "error" || o.type === "stopped") phRunning = false;
      if (o.type === "started") phRunning = true;
      try { renderPhoneAgent(); } catch {}
      try { renderDesktopAgent(); } catch {}
      try { chatAgentEvent(o); } catch {}
      try { agWidget(o); } catch {}
    };

    /* ---------- ویجت وضعیت ایجنت: مربع کوچک بالای نوار پیام (سمت چپ) + پنل زنده؛ فقط داخل اپ ---------- */
    let wgSteps = [], wgState = "idle", wgHide = 0, wgOpen = false;
    const wgStop = () => { try { const N = phNative(), D = dsk(); if (N) N.agentStop(); else if (D) D.agentStop(); } catch {} };
    function wgCss() {
      if (document.getElementById("agWgCss")) return;
      const st = document.createElement("style"); st.id = "agWgCss";
      st.textContent = "#agChip{align-self:flex-start;width:44px;height:44px;border-radius:12px;border:1px solid rgba(var(--ac1-rgb),.55);background:var(--surface,#10151c);color:var(--text,#fff);font-size:20px;display:none;align-items:center;justify-content:center;cursor:pointer;padding:0;position:relative;direction:ltr}#agChip.on{display:flex}#agChip.run::after{content:'';position:absolute;top:5px;right:5px;width:8px;height:8px;border-radius:50%;background:#2ecc71;animation:agPulse 1.2s infinite}#agChip.ask{border-color:#f5a623}#agChip.err{border-color:#c0392b}@keyframes agPulse{50%{opacity:.25}}"
        + ".agw-row{padding:7px 10px;margin-top:6px;border-radius:10px;background:rgba(0,0,0,.25);font-size:14px;line-height:1.7}.agw-h{display:flex;justify-content:space-between;align-items:center;gap:8px}.agw-btns{display:flex;gap:10px;margin-top:14px;position:sticky;bottom:-18px;padding:10px 0 18px;margin-bottom:-18px;background:var(--surface,#10151c)}.agw-btns button{flex:1;min-height:46px;border-radius:14px;border:1px solid rgba(127,127,127,.5);font:inherit;font-size:15px;font-weight:700;cursor:pointer;-webkit-appearance:none;appearance:none}.agw-btns button[data-w=stop]{background:#c0392b!important;border-color:#c0392b;color:#fff!important}.agw-btns button[data-w=close]{background:#3a4352!important;border-color:#566175;color:#fff!important}";
      document.head.appendChild(st);
    }
    function wgChip() {
      wgCss();
      let c = document.getElementById("agChip");
      if (!c) {
        const wrap = document.querySelector(".composer-wrap"); if (!wrap) return null;
        c = document.createElement("button"); c.type = "button"; c.id = "agChip"; c.setAttribute("aria-label", t("وضعیت ایجنت", "Agent status"));
        c.addEventListener("click", () => wgPanel(true));
        wrap.insertBefore(c, wrap.firstChild);
      }
      return c;
    }
    function wgRender() {
      const c = wgChip(); if (c) {
        const on = wgState !== "idle";
        c.className = on ? "on " + (wgState === "run" ? "run" : wgState === "ask" ? "ask" : wgState === "err" ? "err" : "") : "";
        c.textContent = wgState === "done" ? "✅" : wgState === "err" ? "⚠️" : wgState === "stop" ? "⏹" : wgState === "ask" ? "❓" : "🤖";
      }
      if (wgOpen) wgPanel(false);
    }
    function wgPanel(open) {
      const old = document.getElementById("agWgPanel");
      if (!open && !wgOpen) return;
      wgOpen = true; if (old) old.remove();
      wgCss(); agCss();
      const ov = document.createElement("div"); ov.id = "agWgPanel"; ov.className = "ag-ov";
      const running = wgState === "run" || wgState === "ask";
      const title = running ? t("ایجنت در حال کار است…", "The agent is working…") : wgState === "done" ? t("کار تموم شد", "Finished") : wgState === "err" ? t("ایجنت متوقف شد", "The agent stopped") : t("آخرین کار ایجنت", "Last agent run");
      const rows = wgSteps.length ? wgSteps.slice(-30).map((o) => `<div class="agw-row">${o.type === "done" ? "✅" : o.type === "error" ? "⚠️" : o.type === "stopped" ? "⏹" : o.type === "ask" ? "❓" : "•"} ${esc(o.text || "")}</div>`).join("") : `<div class="pp-mut">${t("هنوز کاری شروع نشده.", "Nothing yet.")}</div>`;
      ov.innerHTML = `<div class="ag-box"><div class="agw-h"><b>🤖 ${title}</b></div>${rows}<div class="agw-btns">${running ? `<button type="button" data-w="stop">${t("توقف", "Stop")}</button>` : ""}<button type="button" class="gh" data-w="close">${t("بستن", "Close")}</button></div></div>`;
      ov.addEventListener("click", (e) => {
        const b = e.target.closest && e.target.closest("button[data-w]");
        if (b && b.getAttribute("data-w") === "stop") { wgStop(); return; }
        if ((b && b.getAttribute("data-w") === "close") || e.target === ov) { wgOpen = false; ov.remove(); }
      });
      document.body.appendChild(ov);
      const box = ov.querySelector(".ag-box"); if (box) box.scrollTop = box.scrollHeight;
    }
    function agWidget(o) {
      if (!phNative() && !dsk()) return;
      clearTimeout(wgHide);
      if (o.type === "started") { wgSteps = []; wgState = "run"; }
      else if (o.type === "ask") wgState = "ask";
      else if (o.type === "step") { if (wgState !== "run") wgState = "run"; }
      else if (o.type === "done") wgState = "done";
      else if (o.type === "error") wgState = "err";
      else if (o.type === "stopped") wgState = "stop";
      if (o.text) wgSteps.push(o);
      if (wgSteps.length > 60) wgSteps.shift();
      wgRender();
      if (wgState === "done" || wgState === "stop" || wgState === "err") wgHide = setTimeout(() => { if (!wgOpen) { wgState = "idle"; wgRender(); } }, 15000);
    }
    function renderPhoneAgent() {
      const x = document.getElementById("ppAgentPhone"); if (!x) return;
      const N = phNative(); if (!N) { x.innerHTML = ""; return; }
      const on = N.agentEnabled(); phRunning = phRunning || N.agentRunning();
      const icon = { started: "▶️", step: "•", done: "✅", error: "⚠️", stopped: "⏹" };
      const log = phLog.slice(-8).map((o) => `<div class="pp-mut" style="margin-top:3px">${icon[o.type] || "•"} ${esc(o.text || "")}</div>`).join("");
      x.innerHTML = `<div class="pp-sec"><h3>🤖 ${t("ایجنت گوشی (آزمایشی)", "Phone agent (beta)")}</h3>
        <div>${t("به ایجنت بگو چه کاری روی گوشی انجام بدهد (مثلاً «برنامه‌ی ساعت را باز کن و آلارم ۷ صبح بگذار»). خودت هر لحظه می‌توانی متوقفش کنی.", "Tell the agent what to do on your phone. You can stop it any time.")}</div>
        <div class="pp-mut" style="margin-top:6px">${t("امنیت: رمزها خوانده یا تایپ نمی‌شوند، در اپ‌های بانکی/پرداخت کار نمی‌کند و هر خرید، ارسال، حذف و تماس فقط با تأیید تو انجام می‌شود. سهمیه‌اش جدا از افزونه‌ی Chrome و کمی محدودتر است (رایگان: ۳ کار در هفته؛ پلن‌ها: سقف روزانه‌ی بیشتر).", "Safety: passwords are never read or typed, it won't work in banking/payment apps, and any purchase, send, delete or call needs your approval. Its quota is separate from the Chrome extension and a bit tighter (free: 3 tasks a week; plans: higher daily limits).")}</div>
        ${on ? `<textarea id="phTask" maxlength="600" ${phRunning ? "disabled" : ""} placeholder="${t("کار را بنویس…", "Describe the task…")}" style="margin-top:10px;min-height:70px"></textarea>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">${phRunning ? `<button type="button" data-ph="stop" class="gh">${t("توقف", "Stop")}</button>` : `<button type="button" data-ph="start">${t("شروع", "Start")}</button>`}<button type="button" data-ph="forget" class="gh">${t("قطع اتصال این گوشی", "Disconnect this phone")}</button></div>`
        : `<div style="margin-top:10px"><button type="button" data-ph="enable">${t("روشن‌کردن سرویس ایجنت گوشی", "Turn on the phone agent service")}</button></div>`}
        <div id="phLog">${log}</div></div>`;
      x.onclick = async (e) => {
        const b = e.target && e.target.closest ? e.target.closest("button[data-ph]") : null; if (!b) return;
        const act = b.getAttribute("data-ph");
        if (act === "enable") {
          if (!confirm(t("برای کار ایجنت، Android باید «سرویس دسترسی‌پذیری» را برای Suvreno روشن کند. این سرویس فقط وقتی تو یک کار را شروع می‌کنی، متن‌ها و دکمه‌های روی صفحه‌ی گوشی را (بدون رمزها) برای هوش مصنوعی Suvreno می‌فرستد تا بتواند کلیک و تایپ کند. هر لحظه می‌توانی خاموشش کنی. ادامه می‌دهی؟", "Android must enable an Accessibility service for Suvreno. It sends on-screen texts and buttons (never passwords) to Suvreno's AI only while a task you started is running, so it can tap and type. You can turn it off any time. Continue?"))) return;
          N.agentOpenSettings(); toast(t("«ایجنت گوشی Suvreno» را روشن کن و برگرد.", "Turn on “Suvreno phone agent”, then come back."), 6000); return;
        }
        if (act === "stop") { N.agentStop(); return; }
        if (act === "forget") { N.agentForget(); toast(t("اتصال این گوشی قطع شد.", "This phone was disconnected.")); return; }
        if (act === "start") {
          const task = String((x.querySelector("#phTask") || {}).value || "").trim();
          if (task.length < 5) { toast(t("کار را کامل‌تر بنویس.", "Describe the task in more detail.")); return; }
          if (!findToken()) { toast(t("اول وارد حساب Suvreno شو 🔒", "Sign in to Suvreno first 🔒")); return; }
          b.disabled = true;
          try {
            let code = "";
            { /* همیشه با حسابِ واردشده‌ی همین لحظه جفت می‌شود (توکن قدیمیِ حسابِ قبلی استفاده نشود) */
              const r = await plusCall({ mode: "agent-pair-create", device: "phone" }, 20000);
              if (!r || !r.ok) { toast((r && r.message) || t("اتصال برقرار نشد.", "Couldn't connect."), 5000); b.disabled = false; return; }
              code = String(r.code || "").replace(/-/g, "");
            }
            const out = JSON.parse(N.agentStart(code, task));
            if (!out.ok) { toast(out.message || t("شروع نشد.", "Couldn't start."), 6000); b.disabled = false; return; }
            phLog = []; phRunning = true; toast(t("ایجنت شروع کرد. وضعیتش را با مربع 🤖 بالای نوار پیام ببین.", "Agent started. See its status in the 🤖 square above the composer."), 4000);
          } catch { toast(t("شروع نشد؛ دوباره امتحان کن.", "Couldn't start; try again.")); }
          renderPhoneAgent();
        }
      };
    }
    /* ---------- ایجنت دسکتاپ (فقط داخل اپ ویندوز Suvreno Desktop) ---------- */
    let dkDraft = "", dkBusy = false;
    async function renderDesktopAgent() {
      const x = document.getElementById("ppAgentDesk"); if (!x) return;
      const D = dsk(); if (!D) { x.innerHTML = ""; return; }
      const old = x.querySelector("#dkTask"); if (old) dkDraft = old.value;
      let s = {}; try { s = (await D.agentState()) || {}; } catch {}
      const running = !!s.running, icon = { started: "▶️", step: "•", done: "✅", error: "⚠️", stopped: "⏹", ask: "❓" };
      const log = phLog.slice(-8).map((o) => `<div class="pp-mut" style="margin-top:3px">${icon[o.type] || "•"} ${esc(o.text || "")}</div>`).join("");
      x.innerHTML = `<div class="pp-sec"><h3>🖥 ${t("ایجنت دسکتاپ (ویندوز)", "Desktop agent (Windows)")}</h3>
        <div>${t("به ایجنت بگو با فایل‌های یک پوشه چه کار کند (ساختن، خواندن، ویرایش، مرتب‌کردن، حذف) یا سایت و برنامه‌ای را باز کند. هر لحظه می‌توانی متوقفش کنی.", "Tell the agent what to do with the files of a folder (create, read, edit, organize, delete) or to open a site or program. You can stop it any time.")}</div>
        <div class="pp-mut" style="margin-top:6px">${t("امنیت: فقط داخل پوشه‌ی کاری که خودت انتخاب می‌کنی فایل می‌خواند/می‌نویسد؛ حذف همیشه «انتقال به سطل زباله» است و حذف، جایگزین‌کردن فایل و باز کردن برنامه با پنجره‌ی تأیید سیستم از تو پرسیده می‌شود. داخل صفحه‌ی سایت‌ها کار نمی‌کند (آن با افزونه‌ی Chrome است). سقف مرحله‌ها و تعداد کار در هر پلن جداست.", "Safety: it only touches files inside the work folder you choose; deleting always means moving to the Recycle Bin, and deleting, overwriting and opening programs ask you in a system dialog. It does not operate inside websites (that is the Chrome extension). Step and task limits depend on your plan.")}</div>
        <div class="pp-mut" style="margin-top:8px">📁 ${s.workspace ? esc(s.workspace) : t("هنوز پوشه‌ی کاری انتخاب نشده", "No work folder chosen yet")}</div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-dk="pick" class="gh" ${running ? "disabled" : ""}>📁 ${t("انتخاب/تغییر پوشه‌ی کاری", "Choose / change work folder")}</button>${s.hasToken ? `<button type="button" data-dk="forget" class="gh">${t("قطع اتصال این کامپیوتر", "Disconnect this computer")}</button>` : ""}</div>
        <textarea id="dkTask" maxlength="600" ${running ? "disabled" : ""} placeholder="${t("کار را بنویس… مثلاً «یک فایل notes.md بساز و خلاصه‌ی این هفته را بنویس»", "Describe the task…")}" style="margin-top:10px;min-height:70px">${esc(dkDraft)}</textarea>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">${running ? `<button type="button" data-dk="stop" class="gh">${t("توقف", "Stop")}</button>` : `<button type="button" data-dk="start">${t("شروع", "Start")}</button>`}</div>
        <div>${log}</div></div>`;
      x.onclick = async (e) => {
        const b = e.target && e.target.closest ? e.target.closest("button[data-dk]") : null; if (!b || dkBusy) return;
        const act = b.getAttribute("data-dk");
        if (act === "stop") { await D.agentStop(); return; }
        if (act === "forget") { await D.agentForget(); toast(t("اتصال این کامپیوتر قطع شد.", "This computer was disconnected.")); renderDesktopAgent(); return; }
        if (act === "pick") { const r = await D.pickWorkspace(); if (r && r.message && !r.ok) toast(r.message, 5000); renderDesktopAgent(); return; }
        if (act === "start") {
          const task = String((x.querySelector("#dkTask") || {}).value || "").trim();
          if (task.length < 5) { toast(t("کار را کامل‌تر بنویس.", "Describe the task in more detail.")); return; }
          if (!findToken()) { toast(t("اول وارد حساب Suvreno شو 🔒", "Sign in to Suvreno first 🔒")); return; }
          dkBusy = true; b.disabled = true;
          try {
            const out = await deskStart(D, task);
            if (!out || !out.ok) toast((out && out.message) || t("شروع نشد.", "Couldn't start."), 6000);
            else { phLog = []; dkDraft = ""; }
          } catch { toast(t("شروع نشد؛ دوباره امتحان کن.", "Couldn't start; try again.")); }
          dkBusy = false; renderDesktopAgent();
        }
      };
    }
    /* =====================================================================
       ایجنت داخل چت اصلی: Suvreno خودش می‌فهمد پیام «کار ایجنت» است یا «ابزار آماده‌ی گوشی» یا فقط گفتگو.
       اگر مردد بود، پنجره‌ی گزینه‌ها باز می‌شود. اجرای ایجنت همیشه با یک کارت «اجرا» (تأیید خود کاربر) شروع می‌شود.
       ===================================================================== */
    const dsk = () => (window.SuvrenoDesktop && typeof window.SuvrenoDesktop.agentAvailable === "function" && window.SuvrenoDesktop.agentAvailable()) ? window.SuvrenoDesktop : null;
    const agDevice = () => phNative() ? "phone_app" : dsk() ? "desktop_app" : (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || "") ? "phone_web" : "desktop");
    /* فیلتر اولیه (فقط «ممکن است درخواستِ انجام کاری باشد؟»)؛ تشخیص نهایی همیشه با سرور و بر اساس معنی جمله است */
    const AG_LOOKS = /(دیجی ?کالا|digikala|دیوار|divar|اسنپ|snapp|تپسی|(?:^| )ترب(?=[ .!؟?،,]|$)|torob|باسلام|basalam|ایمالز|دیجی ?استایل|تکنو ?لایف|اوکالا|علی ?بابا|آپارات|یوتیوب|youtube|اینستا|instagram|تلگرام|telegram|روبیکا|لینکدین|توییتر|گوگل|google|سایت|website|\b[a-z0-9-]+\.(?:com|ir|org|net|io)\b|آمازون|amazon|علی ?اکسپرس|کروم|chrome|مرورگر|سبد|بخر|خرید|سفارش|رزرو|بلیط|بلیت|ثبت ?نام|فرم|پر ?کن|جستجو|جست و جو|سرچ|بگرد|پیدا ?کن|چک ?کن|(?:^| )برو(?: |$)|باز ?کن|وارد|لاگین|دانلود|آپلود|نصب کن|لغو کن|پرداخت|لایک|فالو|کامنت|منتشر|پست ?کن|اضافه ?کن|بفرست|ارسال کن|پیام|ایجنت|\bagent\b|فایل|پوشه|فولدر|\bfolders?\b|\bfiles?\b|add to cart|\bbuy\b|\border\b|\bbook\b|sign ?up|log ?in|search for|\bopen\b|go to)/i;
    const agNormC = (s) => String(s || "").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[‌-‏]/g, " ").replace(/\s+/g, " ").trim();
    let extSeen = !!document.documentElement.getAttribute("data-suv-agent-ext"), extAck = null;
    window.addEventListener("message", (e) => {
      if (e.source !== window || !e.data || e.data.source !== "suvreno-agent-ext") return;
      if (e.data.type === "ready") extSeen = true;
      if (e.data.type === "run-ack" && extAck) { const f = extAck; extAck = null; f(e.data); }
    });
    const say = (txt) => { try { if (window.__suvSay) window.__suvSay(txt); } catch {} };
    function agCss() {
      if (document.getElementById("agChatCss")) return;
      const st = document.createElement("style"); st.id = "agChatCss";
      st.textContent = ".ag-card{border:1px solid rgba(var(--ac1-rgb),.45)!important;background:linear-gradient(135deg,rgba(var(--ac1-rgb),.12),rgba(var(--ac1-rgb),.12))!important}.ag-card b{display:block;margin-bottom:6px}.ag-task{padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.25);margin:6px 0;line-height:1.8}.ag-mut{opacity:.78;font-size:12.5px;line-height:1.8;margin-top:6px}.ag-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.ag-actions button{border:0;border-radius:12px;padding:9px 16px;font:inherit;font-weight:700;cursor:pointer;color:#04141a;background:linear-gradient(135deg,#2de2c8,var(--ac1))}.ag-actions button.gh{background:rgba(127,127,127,.35);color:inherit}"
        + ".ag-ov{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;padding:12px}.ag-box{width:min(460px,100%);max-height:88vh;overflow:auto;border-radius:20px;padding:18px;background:var(--surface,#10151c);color:var(--text,#fff);border:1px solid rgba(127,127,127,.35);box-shadow:0 10px 40px rgba(0,0,0,.5)}.ag-box h3{margin:0 0 8px;font-size:17px}.ag-opt{display:block;width:100%;text-align:start;margin-top:8px;padding:12px 14px;border-radius:14px;border:1px solid rgba(127,127,127,.4);background:rgba(127,127,127,.14);color:inherit;font:inherit;cursor:pointer;line-height:1.7}.ag-opt:hover{border-color:#2de2c8}.ag-x{float:left;border:0;background:none;color:inherit;font-size:24px;cursor:pointer}";
      document.head.appendChild(st);
    }
    function chooseRoute(task, options) {
      agCss();
      return new Promise((res) => {
        const ov = document.createElement("div"); ov.className = "ag-ov";
        ov.innerHTML = `<div class="ag-box" dir="${isEn() ? "ltr" : "rtl"}"><h3>${t("منظورت دقیقاً کدام است؟", "What exactly do you mean?")}</h3><div class="ag-task">${esc(task)}</div>${options.map((o) => `<button type="button" class="ag-opt" data-r="${esc(o.id)}">${esc(o.label)}</button>`).join("")}<button type="button" class="ag-opt" data-r="" style="opacity:.8">${t("انصراف", "Cancel")}</button></div>`;
        const done = (v) => { ov.remove(); res(v); };
        ov.addEventListener("click", (e) => { const b = e.target.closest ? e.target.closest("button[data-r]") : null; if (b) done(b.getAttribute("data-r") || null); else if (e.target === ov) done(null); });
        document.body.appendChild(ov);
      });
    }
    function addCard(build) {
      agCss();
      const w = document.getElementById("messages"); if (!w) return null;
      const row = document.createElement("div"); row.className = "message ai";
      const col = document.createElement("div"); col.className = "bubble-col";
      const card = document.createElement("div"); card.className = "bubble ag-card";
      build(card); col.appendChild(card); row.appendChild(col); w.appendChild(row); w.scrollTop = w.scrollHeight;
      return card;
    }
    let chatRun = null;
    async function startChatAgent(task, card, note, btns) {
      const dev = agDevice(), setNote = (txt) => { note.textContent = txt; };
      btns.forEach((b) => { b.disabled = true; });
    const sid = String(window.AM_AI_SESSION_ID || "");
    if (sid.startsWith("agt-")) {
      const a = apBySid(sid);
      if (apLocked) { setNote(apLockMsg()); return; }
      if (!a || a.paused || apPend(a.id)?.del || apPend(a.id)?.update?.paused) { setNote(t("این ایجنت متوقف است.", "This agent is paused.")); return; }
      if (apWantsBattery) {
        jobCss();
        if (!(await jbBatteryGate(btns[0]))) { btns.forEach((b) => { b.disabled = false; }); setNote(t("معافیت فعال شد؛ دوباره «شروع» را بزن.", "Exemption is on; tap Start again.")); return; }
        btns[0].disabled = true;
      }
    }
      try {
        if (dev === "desktop_app") {
          const out = await deskStart(dsk(), task);
          if (!out || !out.ok) { setNote((out && out.message) || t("شروع نشد.", "Couldn't start.")); btns[1] && (btns[1].disabled = false); return; }
          chatRun = { note: setNote, task, sid };
          setNote(t("ایجنت شروع کرد. پیشرفت همین‌جا نشان داده می‌شود؛ حذف، جایگزین‌کردن فایل و باز کردن برنامه با پنجره‌ی تأیید از تو پرسیده می‌شود.", "The agent started. Progress shows here; deleting, overwriting files and opening programs ask you in a system dialog."));
          return;
        }
        let code = "";
        { const r = await plusCall({ mode: "agent-pair-create", device: dev === "phone_app" ? "phone" : "web" }, 20000); if (!r || !r.ok) { setNote((r && r.message) || t("اتصال ایجنت برقرار نشد.", "Couldn't connect the agent.")); return; } code = String(r.code || "").replace(/-/g, ""); }
        if (dev === "phone_app") {
          const out = JSON.parse(phNative().agentStart(code, task));
          if (!out.ok) { setNote(out.message || t("شروع نشد.", "Couldn't start.")); btns[1] && (btns[1].disabled = false); return; }
          chatRun = { note: setNote, task, sid };
          setNote(t("ایجنت شروع کرد. با مربع 🤖 بالای نوار پیام ببین چه می‌کند و هر لحظه می‌توانی متوقفش کنی.", "The agent started. Tap the 🤖 square above the composer to watch it or stop it any time."));
        } else {
          const ack = await new Promise((res) => { extAck = res; setTimeout(() => { if (extAck) { extAck = null; res({ ok: false, error: "timeout" }); } }, 5000); window.postMessage({ source: "suvreno-chat", type: "run", task, code }, location.origin); });
          if (!ack.ok) { setNote(t("افزونه جواب نداد. آن را باز کن (آیکن Suvreno Agent) و دوباره امتحان کن.", "The extension didn't answer. Open it (Suvreno Agent icon) and try again.")); return; }
          setNote(t("یک تب تازه باز شد و ایجنت همان‌جا کار می‌کند؛ پیشرفت و تأییدها در پنل کناریِ افزونه است.", "A new tab opened and the agent works there; progress and approvals are in the extension's side panel.") + (ack.opened ? "" : t(" اگر پنل باز نشد، روی آیکن افزونه کلیک کن.", " If the panel didn't open, click the extension icon.")));
        }
      } catch { setNote(t("شروع نشد؛ دوباره امتحان کن.", "Couldn't start; try again.")); }
    }
    async function deskStart(D, task) {
      const stt = await D.agentState();
      const pair = async () => { const r = await plusCall({ mode: "agent-pair-create", device: "desktop" }, 20000); if (!r || !r.ok) throw new Error((r && r.message) || t("اتصال ایجنت برقرار نشد.", "Couldn't connect the agent.")); return String(r.code || "").replace(/-/g, ""); };
      try {
        let code = await pair();   /* همیشه با حسابِ فعلی جفت می‌شود */
        let out = await D.agentStart(code, task);
        if (out && !out.ok && out.needPair && !code) { code = await pair(); out = await D.agentStart(code, task); }
        return out;
      } catch (e) { return { ok: false, message: (e && e.message) || t("شروع نشد.", "Couldn't start.") }; }
    }
    function offerDesktop(task, target, kind) {
      const D = dsk(), isFiles = kind === "files";
      if (!isFiles && target && target.mode === "site" && target.url) {
        addCard((card) => {
          card.innerHTML = `<b>🌐 ${t("کار روی سایت‌ها با افزونه‌ی Chrome انجام می‌شود", "Working inside websites uses the Chrome extension")}</b><div class="ag-task">${esc(task)}</div><div class="ag-mut">${t("اپ دسکتاپ می‌تواند فایل‌های یک پوشه‌ی انتخابی را مدیریت کند و سایت یا برنامه باز کند، اما داخل صفحه‌ی سایت‌ها کلیک و تایپ نمی‌کند. برای «" + (target.name || "سایت") + "» همین حالا سایت را در مرورگر باز می‌کنم؛ برای انجام خودکار کار روی سایت، افزونه‌ی Suvreno Agent را در Chrome نصب کن.", "The desktop app manages files in a folder you pick and can open sites or programs, but it can't click or type inside web pages. I can open the site in your browser now; install the Suvreno Agent Chrome extension to automate work inside sites.")}</div><div class="ag-actions"><button type="button" data-a="open">🌐 ${t("باز کردن سایت", "Open the site")}</button><a href="suvreno-agent.zip" download><button type="button" class="gh">⬇ ${t("دانلود افزونه", "Download extension")}</button></a></div><div class="ag-mut" data-a="note"></div>`;
          const note = card.querySelector("[data-a=note]");
          card.querySelector("[data-a=open]").addEventListener("click", async () => { const ok = await D.openUrl(target.url); note.textContent = ok ? t("سایت در مرورگر باز شد.", "Opened in your browser.") : t("باز نشد.", "Couldn't open."); });
        });
        return;
      }
      addCard((card) => {
        card.innerHTML = `<b>🖥 ${t("ایجنت دسکتاپ آماده است", "Desktop agent ready")}</b><div class="ag-task">${esc(task)}</div><div class="ag-mut" data-a="ws"></div><div class="ag-mut">${t("روی همین کامپیوتر اجرا می‌شود و فقط داخل پوشه‌ی کاری که خودت انتخاب می‌کنی فایل می‌خواند و می‌نویسد. حذف (به سطل زباله)، جایگزین‌کردن فایل و باز کردن برنامه‌ها همیشه با پنجره‌ی تأیید از تو پرسیده می‌شود.", "It runs on this computer and only reads/writes files inside the work folder you choose. Deleting (to the Recycle Bin), overwriting files and opening programs always ask you in a system dialog.")}</div><div class="ag-actions"><button type="button" data-a="go">▶ ${t("اجرا", "Run")}</button><button type="button" class="gh" data-a="pick">📁 ${t("انتخاب پوشه‌ی کاری", "Choose work folder")}</button><button type="button" class="gh" data-a="no">${t("انصراف", "Cancel")}</button></div><div class="ag-mut" data-a="note"></div>`;
        const go = card.querySelector("[data-a=go]"), no = card.querySelector("[data-a=no]"), pick = card.querySelector("[data-a=pick]"), note = card.querySelector("[data-a=note]"), wsEl = card.querySelector("[data-a=ws]");
        const showWs = async () => { try { const s = await D.agentState(); wsEl.textContent = s && s.workspace ? "📁 " + t("پوشه‌ی کاری: ", "Work folder: ") + s.workspace : "📁 " + t("هنوز پوشه‌ی کاری انتخاب نشده (هنگام نیاز از تو می‌پرسد).", "No work folder chosen yet (it asks when needed)."); } catch {} };
        showWs();
        pick.addEventListener("click", async () => { const r = await D.pickWorkspace(); if (r && r.ok) showWs(); else if (r && r.message) note.textContent = r.message; });
        go.addEventListener("click", () => { go.disabled = true; no.disabled = true; pick.disabled = true; startChatAgent(task, card, note, [go, no]); });
        no.addEventListener("click", () => { go.disabled = true; no.disabled = true; pick.disabled = true; note.textContent = t("لغو شد.", "Cancelled."); });
      });
    }
    async function offerAgent(task, target, kind) {
      const dev = agDevice();
      if (dev === "desktop_app") { offerDesktop(task, target, kind); return; }
      if (dev === "phone_web") { say(t("ایجنت روی گوشی فقط داخل اپ اندروید Suvreno (نسخه‌ی سایت) کار می‌کند. روی کامپیوتر هم با افزونه‌ی Chrome می‌شود: «تنظیمات ← ایجنت».", "The phone agent only works inside the Suvreno Android app (site build). On a computer use the Chrome extension: Settings → Agent.")); return; }
      if (dev === "phone_app") {
        const N = phNative();
        if (!N) { say(t("ایجنت گوشی در این نسخه‌ی اپ فعال نیست. نسخه‌ی سایت اپ را نصب کن (از «تنظیمات ← ایجنت» ببین)، یا از کامپیوتر با افزونه‌ی Chrome استفاده کن.", "The phone agent isn't available in this app build. Install the site build of the app, or use the Chrome extension on a computer.")); return; }
        if (!N.agentEnabled()) {
          const c = addCard((card) => { card.innerHTML = `<b>🤖 ${t("برای این کار ایجنت لازم است", "This needs the agent")}</b><div class="ag-task">${esc(task)}</div><div class="ag-mut">${t("اول «سرویس ایجنت گوشی» را در تنظیمات دسترسی‌پذیری اندروید روشن کن؛ بعد همین پیام را دوباره بفرست.", "First turn on the phone agent service in Android accessibility settings, then send this message again.")}</div><div class="ag-actions"><button type="button" data-a="on">${t("روشن‌کردن سرویس", "Turn it on")}</button></div>`; });
          if (c) c.querySelector("[data-a=on]").addEventListener("click", () => openAgentSheet());
          return;
        }
      } else if (!extSeen) {
        window.postMessage({ source: "suvreno-chat", type: "ping" }, location.origin);
        await new Promise((r) => setTimeout(r, 350));
        if (!extSeen && !document.documentElement.getAttribute("data-suv-agent-ext")) {
          const c = addCard((card) => { card.innerHTML = `<b>🤖 ${t("این کار با ایجنت انجام می‌شود", "This is a job for the agent")}</b><div class="ag-task">${esc(task)}</div><div class="ag-mut">${t("روی کامپیوتر، ایجنت با افزونه‌ی Chrome کار می‌کند و هنوز نصب نشده. بعد از نصب، همین پیام را دوباره بفرست.", "On a computer the agent runs through the Chrome extension, which isn't installed yet. Install it, then send this message again.")}</div><div class="ag-actions"><a href="suvreno-agent.zip" download><button type="button">⬇ ${t("دانلود افزونه", "Download extension")}</button></a><button type="button" class="gh" data-a="how">${t("راهنمای نصب", "How to install")}</button></div>`; });
          if (c) c.querySelector("[data-a=how]").addEventListener("click", () => openAgentSheet());
          return;
        }
      }
      const where = dev === "phone_app" ? t("روی همین گوشی", "on this phone") : t("در یک تب تازه‌ی Chrome", "in a new Chrome tab");
      addCard((card) => {
        const tg = target && target.name ? `<div class="ag-mut">${target.mode === "app" ? "📱 " + t("برنامه", "App") : "🌐 " + t("سایت", "Site")}: <b style="display:inline">${esc(target.name)}</b>${target.mode === "site" && target.url ? " <span dir=\"ltr\">(" + esc(String(target.url).replace(/^https?:\/\/(www\.)?/, "")) + ")</span>" : ""}</div>` : "";
        card.innerHTML = `<b>🤖 ${t("ایجنت آماده است", "Agent ready")}</b><div class="ag-task">${esc(task)}</div>${tg}<div class="ag-mut">${t("اجرا می‌شود " + where + ". قبل از خرید، پرداخت، ارسال، انتشار و حذف از تو تأیید می‌گیرد؛ رمزها را هرگز نمی‌خواند یا نمی‌نویسد و پرداخت نهایی با خودته.", "It runs " + where + ". It asks before buying, paying, sending, publishing or deleting; it never reads or types passwords and the final payment is yours.")}</div><div class="ag-actions"><button type="button" data-a="go">▶ ${t("اجرا", "Run")}</button><button type="button" class="gh" data-a="no">${t("انصراف", "Cancel")}</button></div><div class="ag-mut" data-a="note"></div>`;
        const go = card.querySelector("[data-a=go]"), no = card.querySelector("[data-a=no]"), note = card.querySelector("[data-a=note]");
        go.addEventListener("click", () => { go.disabled = true; no.disabled = true; startChatAgent(task, card, note, [go, no]); });
        no.addEventListener("click", () => { go.disabled = true; no.disabled = true; note.textContent = t("لغو شد.", "Cancelled."); });
      });
    }
    /* چند ابزار پشت‌سرهم (هوا + پیام/آلارم/جستجو، یا پیام/تماس + آلارم): کار ایجنت است؛ فقط برای فیلتر اولیه، تصمیم نهایی با سرور */
    function agChainLooks(s) {
      s = String(s || "");
      const w = /(آب\s*و\s*هوا|(?:^|\s)هوا(?:ی|\s|$)|بارون|باران|آفتابی|دمای|weather)/i.test(s), m = /(پیام\s*(?:بده|بفرست|بزن|بذار)|پیامک|اس\s*ام\s*اس|\bsms\b|زنگ\s*بزن|تماس\s*بگیر|بگو\s*به|خبر\s*بده)/i.test(s), a = /(آلارم|الارم|یادآور|alarm)/i.test(s), q = /(جستجو\s*کن|سرچ\s*کن|بگرد|search)/i.test(s);
      return (w && (m || a || q)) || (m && a) || (q && (m || a));
    }
    async function agentRoute(text) {
      try {
        if (!findToken()) return false;
        const task = String(text || "").trim();
        if (task.length < 4 || task.length > 500 || !(AG_LOOKS.test(agNormC(task)) || agChainLooks(agNormC(task)))) return false;
        const r = await plusCall({ mode: "plus-intent", text: task, device: agDevice() }, 15000);
        if (!r || !r.ok) return false;
        let route = r.route;
        if (route === "ambiguous") { route = await chooseRoute(task, r.options || []); if (route === null) return true; }
        if (route === "agent") { await offerAgent(task, r.target, r.kind); return true; }
        if (route === "phone_tool") return "phone";
        return false;
      } catch { return false; }
    }
    window.SuvAgentChat = { route: agentRoute };

    /* ================= چت اختصاصی ایجنت (فاز ب) ================= */
    /* هر کاراکتر: شناسه و نام؛ تصویر در assets/characters و حرکت در style.css */
    const AP_CHARS = [["robot", "ربات", "Robot"], ["fox", "روباه", "Fox"], ["cat", "گربه", "Cat"], ["owl", "جغد", "Owl"], ["star", "ستاره", "Star"], ["penguin", "پنگوئن", "Penguin"]].map(([id, fa, en]) => ({ id, fa, en }));
    const apChar = (id) => AP_CHARS.find((c) => c.id === id) || AP_CHARS[0];
    /* لایه‌ی دوم: فقط برای جزئی که جدا حرکت می‌کند (آنتن، چشمک، خمیازه، بال، دست) */
    const apFig = (id, live, big) => {
      const c = apChar(id).id, src = `assets/characters/char_${c}_${big ? 384 : 256}.webp`, img = (k) => `<img${k ? ` class="${k}"` : ""} src="${src}" alt="" draggable="false" decoding="async">`;
      const part = c === "owl" || c === "penguin" || c === "robot" ? img("ch-p") : c === "cat" ? `<i class="ch-mouth"></i>` : "";
      return `<span class="ap-fig ch ch-${c}${live ? " ch-live go" : ""}"><span class="ch-m">${img("")}${part}${c === "robot" ? `<i class="ch-lid l"></i><i class="ch-lid r"></i>` : ""}</span></span>`;
    };
    function apPlay(e) {
      const f = e.target.closest?.(".ap-pick")?.querySelector(".ch");
      f?.classList.add("go");
    }
    function apPlayEnd(e) { if (e.target.classList?.contains("ch-m")) { const f = e.target.parentElement; if (!f.classList.contains("ch-live")) f.classList.remove("go"); } }
    /* گوشی ضعیف: حرکت سبک‌تر؛ برنامه در پس‌زمینه: توقف */
    if ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4) document.documentElement.classList.add("ch-lite");
    document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("ch-paused", document.hidden));

    /* ---------- داده: سرور منبع اصلی است؛ localStorage فقط کپی نمایش + صف تلاش دوباره (جدا برای هر حساب) ---------- */
    let apList = [], apOwner = "", apMode = "", apPick = "robot", apEditId = "", apWantsBattery = false, apLocked = false;
    let apNote = "", apOffCode = "", apCreating = false, apTimer = 0, apDelay = 30000, apChain = Promise.resolve();
    const apChat = () => window.SuvChat || null;
    const apJson = (k, d) => { try { const x = JSON.parse(localStorage.getItem(k)); return x ?? d; } catch { return d; } };
    const apPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
    /* شناسه‌ی حساب؛ در حالت آفلاین (وقتی هنوز «me» نیامده) فقط برای همان نشست از آخرین مقدار استفاده می‌شود */
    const apUid = () => {
      if (!findToken()) return "";
      const tag = tokTag(), live = (apChat() && String(apChat().uid() || "")) || "", m = apJson("SUV_AP_UID", null);
      if (live) { if (!m || m.tag !== tag || m.uid !== live) apPut("SUV_AP_UID", { tag, uid: live }); return live; }
      return m && m.tag === tag ? String(m.uid || "") : "";
    };
    const apRead = (u) => { const x = apJson("SUV_AP_" + u, []); return Array.isArray(x) ? x : []; };
    const apWrite = () => { if (apOwner) apPut("SUV_AP_" + apOwner, apList); };
    const apSid = (a) => "agt-" + a.id;
    const apLockMsg = () => t("پلن تو تمام شده و ایجنت‌ها غیرفعال‌اند. با تمدید یا خرید پلن دوباره خودکار فعال می‌شوند.", "Your plan has ended, so your agents are disabled. They turn back on when you renew or buy a plan.");
    /* آخرین وضعیت قفلی که سرور گفته؛ تا در حالت قطعی ارتباط قفل باز نشود */
    const apSetLock = (u, on) => { apLocked = on; try { if (on) localStorage.setItem("SUV_AP_LOCK_" + u, "1"); else localStorage.removeItem("SUV_AP_LOCK_" + u); } catch { } if (on && chatRun && String(chatRun.sid || "").startsWith("agt-")) wgStop(); };
    const apBySid = (sid) => (apOwner && apOwner === apUid() ? apList.find((a) => apSid(a) === sid) : null) || null;

    /* ---------- صف تلاش دوباره: برای هر ایجنت یک ردیف {id, create?, update?, del?, blocked?} ---------- */
    const apQMem = {}; // فقط وقتی حافظه‌ی مرورگر پر است
    const apQRead = (u) => { if (apQMem[u]) return apQMem[u]; const x = apJson("SUV_AP_Q_" + u, []); return Array.isArray(x) ? x : []; };
    const apQWrite = (u, q) => { const ok = apPut("SUV_AP_Q_" + u, q); if (ok) delete apQMem[u]; else apQMem[u] = q; return ok; };
    const apQSet = (u, id, e) => apQWrite(u, apQRead(u).map((x) => (x.id === id ? e : x)).filter(Boolean));
    const apPend = (id) => (apOwner ? apQRead(apOwner).find((e) => e.id === id) : null) || null;
    function apQAdd(u, op, id, data) {
      const q = apQRead(u).map((x) => ({ ...x }));
      let e = q.find((x) => x.id === id);
      if (!e) { e = { id }; q.push(e); }
      delete e.blocked;
      if (op === "delete") { delete e.create; delete e.update; e.del = true; } // حذف، ساختِ معلق را باطل می‌کند
      else if (!e.del) { if (op === "create") e.create = data; else e.update = { ...e.update, ...data }; }
      return apQWrite(u, q);
    }
    /* همه‌ی درخواست‌ها پشت سر هم (بین تب‌ها هم، اگر مرورگر اجازه بدهد) تا ساخت و حذف روی هم نیفتند */
    function apLock(fn) {
      if (navigator.locks && navigator.locks.request) return navigator.locks.request("suv-ap", fn);
      const p = apChain.then(fn); apChain = p.catch(() => { }); return p;
    }
    async function apCall(u, payload) {
      if (apUid() !== u) return { error: "SWITCHED" };
      try { return (await plusCall(payload, 12000)) || { error: "NET" }; } catch { return { error: "NET" }; } // شبکه، timeout، پاسخ خراب ۵xx
    }
    /* فقط بعد از «موفق» سرور */
    function apApply(u, op, id, data) {
      if (apOwner !== u) return;
      if (op === "delete") { apList = apList.filter((x) => x.id !== id); apChat() && apChat().drop("agt-" + id); }
      else {
        const a = apList.find((x) => x.id === id);
        if (a) Object.assign(a, data); else if (op === "create") apList.push({ id, ...data });
      }
      apWrite();
    }
    async function apFlushOne(u, id) {
      for (;;) {
        const e = apQRead(u).find((x) => x.id === id);
        if (!e) return { ok: true };
        const op = e.del ? "delete" : e.create ? "create" : e.update ? "update" : "";
        if (!op) { apQSet(u, id, null); return { ok: true }; }
        const data = op === "create" ? e.create : op === "update" ? e.update : {};
        const r = await apCall(u, { mode: "plus-persona-" + op, id, ...data });
        if (!r.ok) return { ok: false, op, r };
        apApply(u, op, id, data);
        const n = { ...e }; delete n[op];
        apQSet(u, id, op !== "delete" && (n.create || n.update) ? n : null);
      }
    }
    /* direct = کاربر همین الان زده؛ ردِ قطعیِ سرور از صف پاک می‌شود. در ارسال پس‌زمینه نگه داشته می‌شود تا ایجنت گم نشود */
    function apSettle(u, id, r, direct) {
      const code = r.error, refused = ["PERSONA_LIMIT", "PERSONA_LOCKED", "FEATURE_BLOCKED", "ACCOUNT_BLOCKED"].includes(code);
      if (code === "PERSONA_LOCKED") apSetLock(u, true);
      if (code === "BAD_INPUT" || code === "NOT_FOUND" || (direct && refused)) apQSet(u, id, null);
      else if (refused) { const e = apQRead(u).find((x) => x.id === id); if (e) apQSet(u, id, { ...e, blocked: code }); }
    }
    async function apFlush(u) {
      for (const { id } of apQRead(u).slice()) {
        const res = await apFlushOne(u, id);
        if (res.ok) continue;
        apSettle(u, id, res.r, false);
        if (!["BAD_INPUT", "NOT_FOUND", "PERSONA_LIMIT"].includes(res.r.error)) return; // سرور در دسترس نیست
      }
    }
    function apFailMsg(op, r, queued) {
      const code = r.error;
      if (code === "PERSONA_LOCKED") return apLockMsg();
      if (code === "PERSONA_LIMIT") return isEn() ? "Not saved: agent limit reached." : (r.message || "ذخیره نشد: به سقف ایجنت رسیده‌ای.");
      if (code === "NOT_AUTHENTICATED") return t("ذخیره نشد: نشست تمام شده؛ دوباره وارد حساب شو.", "Not saved: your session ended. Sign in again.");
      if (["BAD_INPUT", "NOT_FOUND", "FEATURE_BLOCKED", "ACCOUNT_BLOCKED"].includes(code)) return (!isEn() && r.message) || t("ذخیره نشد؛ سرور درخواست را نپذیرفت.", "Not saved: the server refused the request.");
      const head = op === "delete" ? t("حذف نشد", "Not deleted") : t("ذخیره نشد", "Not saved");
      return head + t("، اینترنت یا سرور مشکل دارد. ", ": internet or server problem. ") + (queued ? t("در صف ماند و دوباره فرستاده می‌شود.", "Queued; it will be sent again.") : t("دوباره امتحان کن.", "Try again."));
    }
    const apSay = (m) => { apNote = m; toast(m, 5000); };
    /* هر تغییر: اول در صف (تا با بستن برنامه گم نشود)، بعد سرور؛ کپی محلی فقط با موفقیت سرور عوض می‌شود */
    async function apAct(op, id, data) {
      const u = apOwner;
      if (!u || apUid() !== u) return { ok: false, queued: false, r: {} };
      return apLock(async () => {
        const stored = apQAdd(u, op, id, data);
        const res = await apFlushOne(u, id);
        if (res.ok) { apNote = ""; return { ok: true }; }
        apSettle(u, id, res.r, true);
        const queued = !!apQRead(u).find((x) => x.id === id);
        apSay(apFailMsg(op, res.r, queued && stored));
        apSchedule();
        return { ok: false, queued, r: res.r };
      });
    }
    /* ایجنت‌های نسخه‌ی قبل که فقط روی دستگاه مانده بودند ← صف ساخت */
    function apMigrate(u) {
      const cache = apRead(u), wait = apJson("SUV_AP_WAIT_" + u, []);
      const old = (Array.isArray(wait) ? wait : []).concat(cache.filter((a) => a.local));
      let ok = true;
      for (const a of old) ok = apQAdd(u, "create", a.id, { name: a.name, character: a.character, createdAt: a.createdAt, paused: !!a.paused }) && ok;
      if (!ok) return;
      try { localStorage.removeItem("SUV_AP_WAIT_" + u); } catch { }
      if (old.length) { apPut("SUV_AP_" + u, cache.filter((a) => !a.local)); apList = apList.filter((a) => !a.local); }
    }
    async function apLoad() {
      const u = apUid();
      if (!u) { apList = []; apOwner = ""; apMode = ""; apNote = ""; apLocked = false; return false; }
      if (apOwner !== u) { apOwner = u; apList = apRead(u); apMode = ""; apNote = ""; apLocked = apJson("SUV_AP_LOCK_" + u, 0) === 1; }
      return apLock(async () => {
        if (apUid() !== u) return false;
        apMigrate(u);
        const had = apQRead(u).length;
        await apFlush(u);
        const r = await apCall(u, { mode: "plus-persona-list" });
        if (apUid() !== u) return false;
        if (r.ok && Array.isArray(r.personas)) {
          apMode = "server"; apOffCode = "";
          apSetLock(u, !!r.locked);
          apList = r.personas; apWrite();
          if (had && !apQRead(u).length) { apNote = ""; toast(t("تغییرهای در صف فرستاده شد.", "Queued changes were sent."), 3000); }
        } else { apMode = "offline"; apOffCode = r.error || ""; apList = apRead(u); }
        apSchedule();
        return true;
      });
    }
    /* تلاش دوباره: با وصل شدن اینترنت، برگشتن به برنامه، و با فاصله‌ی ۳۰ ثانیه تا ۵ دقیقه */
    const apDue = () => { const u = apUid(); return !!u && apQRead(u).some((e) => !e.blocked); };
    function apSchedule() {
      if (!apDue()) { clearTimeout(apTimer); apTimer = 0; apDelay = 30000; return; }
      if (apTimer) return;
      apTimer = setTimeout(() => { apTimer = 0; apDelay = Math.min(apDelay * 2, 300000); apSync(); }, apDelay);
    }
    function apRepaint() {
      const sh = document.getElementById("apSheet");
      if (sh && sh.isConnected) apRender();
      if (document.body.classList.contains("ap-room")) apView();
    }
    async function apSync() { await apLoad(); apRepaint(); }

    /* ---------- پیشنهادهای بالای نوار پیام (فهرست ثابت، بدون مدل) ---------- */
    const AP_SUGS = [
      [/یادآور|یادم|آلارم|الارم|تایمر|remind|alarm|timer/i, ["آلارم ساعت ۷ صبح بگذار", "فردا ساعت ۹ یادم بینداز ", "تایمر ۱۰ دقیقه بگذار"]],
      [/پیامک|پیام|اس ?ام ?اس|sms/i, ["پیامک بده به ", "به او پیامک بده که کمی دیر می‌رسم", "هر روز ساعت ۸ پیامک بده به "]],
      [/تماس|زنگ|call/i, ["زنگ بزن به ", "ساعت ۵ یادم بینداز زنگ بزنم به ", "شماره را بگیر: "]],
      [/آب ?و ?هوا|هوا|باران|weather/i, ["هوای فردا چطور است؟", "هوای امروز را بگو و اگر بارانی بود آلارم بگذار"]],
      [/جستجو|پیدا کن|قیمت|خبر|search/i, ["جستجو کن: ", "قیمت این را در دیجی‌کالا پیدا کن: ", "خبرهای امروز را خلاصه کن"]],
    ];
    const AP_SUG_DEF = ["یادآوری بگذار", "پیامک بده به ", "زنگ بزن به ", "هوای امروز چطور است؟"];
    function apChips(text) {
      const box = document.getElementById("agSugs"); if (!box) return;
      const hit = AP_SUGS.find((x) => x[0].test(String(text || "")));
      box.textContent = "";
      (hit ? hit[1] : AP_SUG_DEF).forEach((s) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "ap-sug"; b.textContent = s.trim();
        b.onclick = () => { const i = document.getElementById("messageInput"); if (!i) return; i.value = s; i.dispatchEvent(new Event("input", { bubbles: true })); i.focus(); };
        box.appendChild(b);
      });
    }

    /* ---------- نمای چت: همان نمای اصلی، فقط با وضعیت «ایجنت» ---------- */
    let apViewSid = "";
    function apView() {
      const sid = String(window.AM_AI_SESSION_ID || ""), room = sid.startsWith("agt-"), a = room ? apBySid(sid) : null;
      const input = document.getElementById("messageInput"), back = document.getElementById("agBackBtn"), sugs = document.getElementById("agSugs"), msgs = document.getElementById("messages");
      const old = document.getElementById("agHero");
      const key = room && a && msgs && !msgs.querySelector(".message") ? [sid, a.character, a.name, apMode].join("|") : "";
      if (old && old.dataset.k !== key) old.remove();
      if (back) back.hidden = !room;
      if (sugs) sugs.hidden = !room;
      document.body.classList.toggle("ap-room", room);
      if (input) {
        if (room) {
          input.removeAttribute("data-i18n-placeholder");
          const name = (a ? a.name : t("ایجنت", "agent")) + (apMode === "offline" ? t(" (آفلاین)", " (offline)") : "");
          input.placeholder = apLocked ? t("ایجنت غیرفعال است", "Agent is disabled") : t("از " + name + " بپرس…", "Ask " + name + "…");
        } else if (!input.hasAttribute("data-i18n-placeholder")) {
          input.setAttribute("data-i18n-placeholder", "chat.composerPlaceholder");
          input.placeholder = (apChat() && apChat().tr("chat.composerPlaceholder")) || t("از سوورنو بپرس...", "Ask Suvreno...");
        }
      }
      if (key && !document.getElementById("agHero")) {
        const h = document.createElement("div"); h.id = "agHero"; h.className = "ap-hero"; h.dataset.k = key;
        h.innerHTML = apFig(a.character, true, true) + `<b>${esc(a.name)}</b>` + (apMode === "offline" ? `<div class="ag-mut">📴 ${t("آفلاین", "Offline")}</div>` : "");
        msgs.appendChild(h);
      }
      if (room && apViewSid !== sid) apChips((apChat() && apChat().lastUser()) || "");
      apViewSid = room && a ? sid : "";
      apStatus();
      if (room && !apStTimer) apStTimer = setInterval(apStatus, 700);
      else if (!room && apStTimer) { clearInterval(apStTimer); apStTimer = 0; }
    }
    /* وضعیت بالای نوار پیام: فقط وقتی ایجنت در حال کار است و صفحه خالی نیست */
    let apBusy = "", apStTimer = 0;
    function apStatus() {
      const box = document.getElementById("agStatus"); if (!box) return;
      const sid = String(window.AM_AI_SESSION_ID || ""), a = sid.startsWith("agt-") ? apBySid(sid) : null;
      const on = !!a && (apBusy === sid || apRunning(a)) && !!document.querySelector("#messages .message");
      const key = on ? [sid, a.character, a.name, isEn()].join("|") : "";
      if (box.dataset.k === key) return;
      box.dataset.k = key; box.hidden = !on;
      box.innerHTML = on ? apFig(a.character, true) + `<span>${esc(a.name)} ${t("در حال کار…", "is working…")}</span>` : "";
    }
    async function apOpen(a) {
      const c = apChat(); if (!c) return;
      if (!c.open(apSid(a))) { toast(t("صبر کن پیام قبلی تمام شود.", "Wait for the previous message.")); return; }
      window.SuvrenoPages.closeAll();
    }

    /* ---------- ارسال پیام در چت ایجنت: بدون فیلتر AG_LOOKS ---------- */
    async function apSend(text, o) {
      apBusy = String(window.SuvChat?.sid() || ""); apStatus();
      try { await apSendRun(text, o); } finally { apBusy = ""; apStatus(); }
    }
    async function apSendRun(text, o) {
      const c = apChat(), sid = c.sid(), reply = (m) => c.sayTo(sid, m);
      await apLoad(); // هر پیام: وضعیت تازه‌ی پلن
      const a = apBySid(sid);
      apView();
      if (apLocked) { reply(apLockMsg()); return; }
      if (!a) { reply(t("این ایجنت پیدا نشد؛ از دکمه‌ی 🤖 بالا یکی را انتخاب کن.", "This agent wasn't found.")); return; }
      const task = String(text || "").trim();
      apChips(task);
      if (o && o.image) { reply(t("در چت ایجنت فعلاً فقط متن می‌شود فرستاد.", "Agent chat only accepts text for now.")); return; }
      if (apPend(a.id)?.del) { reply(t("حذف این ایجنت هنوز به سرور نرسیده؛ کاری اجرا نشد.", "This agent's deletion hasn't reached the server yet; nothing ran.")); return; }
      if (apMode === "offline") reply(t("📴 ارتباط با سرور نیست؛ وضعیت ایجنت از آخرین کپی این دستگاه است.", "📴 Can't reach the server; using this device's last copy of the agent."));
      if (a.paused || apPend(a.id)?.update?.paused) { reply(t("این ایجنت متوقف است. از دکمه‌ی 🤖 بالا «ادامه» را بزن.", "This agent is paused. Resume it from the 🤖 button.")); return; }
      if (task.length < 5 || task.length > 600) { reply(t("کار را بین ۵ تا ۶۰۰ حرف بنویس.", "Write the task in 5 to 600 characters.")); return; }
      if (/آلارم|الارم|یادآور|یادم|تایمر|هر روز|فردا|امشب|پس ?‌?زمینه|alarm|remind|timer/i.test(task)) apWantsBattery = true;
      let r = null; try { r = await plusCall({ mode: "plus-intent", text: task, device: agDevice() }, 15000); } catch { }
      if (c.sid() !== sid) { reply(t("از چت بیرون رفتی؛ کار شروع نشد. دوباره بفرست.", "You left the chat, so nothing started. Send it again.")); return; }
      if (r && r.ok && r.route === "phone_tool" && await c.phoneTool(task)) return;
      await offerAgent(task, r && r.ok ? r.target : null, r && r.ok ? r.kind : undefined);
    }
    window.SuvRoom = { send: apSend };

    /* ---------- توقف سه‌سطحی ---------- */
    const apRunning = (a) => !!chatRun && chatRun.sid === apSid(a);
    function apStopRun() { if (!chatRun && !phRunning) { toast(t("کاری در حال اجرا نیست.", "Nothing is running.")); return; } wgStop(); }
    async function apPause(a, paused) {
      if (paused && apRunning(a)) wgStop();
      return apAct("update", a.id, { paused });
    }
    async function apStopAll() {
      if (chatRun || phRunning) wgStop();
      let down = false;
      for (const a of apList.filter((x) => !x.paused && !apPend(x.id)?.del)) {
        if (down) { await apLock(async () => apQAdd(apOwner, "update", a.id, { paused: true })); continue; } // سرور قطع است: بقیه فقط در صف
        const res = await apPause(a, true);
        if (!res.ok) { if (!res.queued) break; down = true; }
      }
    }

    /* ---------- برگه‌ی «ایجنت‌ها» (تنظیمات) ---------- */
    async function openTeamSheet() {
      agCss(); jobCss();
      let sh = document.getElementById("apSheet");
      if (!sh) {
        sh = document.createElement("div"); sh.id = "apSheet"; sh.className = "ag-ov";
        sh.innerHTML = `<div class="ag-box"><button type="button" class="ag-x" aria-label="close">×</button><h3>🤖 ${t("ایجنت‌ها", "Agents")}</h3><div id="apBody"></div></div>`;
        sh.addEventListener("click", apClick);
        sh.addEventListener("click", apPlay); sh.addEventListener("pointerover", apPlay); sh.addEventListener("animationend", apPlayEnd);
      }
      sh.firstElementChild.dir = isEn() ? "ltr" : "rtl";
      svHost("pgAgent", sh, "team");
      document.getElementById("apBody").textContent = t("در حال خواندن…", "Loading…");
      const loading = apLoad(); // کپی محلی همین الان آماده است
      if (apList.length) apRender();
      await loading; apRender(); apView();
    }
    function apRender() {
      const body = document.getElementById("apBody"); if (!body) return;
      if (!apUid()) { body.innerHTML = `<div class="ag-mut">${t("اول وارد حساب شو.", "Sign in first.")}</div>`; return; }
      const btn = (act, fa, en, id, sec = true) => `<button type="button" class="jb-b${sec ? " sec" : ""}" data-ap="${act}" data-id="${esc(id || "")}">${t(fa, en)}</button>`;
      const bg = apWantsBattery ? jbBgInfo() : null;
      const oldName = document.getElementById("apName")?.value, oldRename = document.getElementById("apRename")?.value;
      const queue = apOwner ? apQRead(apOwner) : [];
      const pendBadge = (id) => { const p = queue.find((e) => e.id === id); return !p ? "" : `<span class="jb-bd">⏳ ${p.del ? t("حذف در صف", "Delete queued") : t("تغییر در صف", "Change queued")}</span>`; };
      const waiting = queue.filter((e) => e.create && !apList.some((a) => a.id === e.id)).map((e) => `<div class="jb-it">
        <div class="ap-row">${apFig(e.create.character)}<b>${esc(e.create.name)}</b><span class="jb-bd">⚠️ ${e.blocked === "PERSONA_LIMIT" ? t("ذخیره نشده: سقف پر است", "Not saved: limit reached") : t("هنوز ذخیره نشده", "Not saved yet")}</span></div>
        ${apLocked ? "" : `<div class="ag-actions">${btn("cancel", "لغو", "Cancel", e.id)}</div>`}</div>`).join("");
      const rows = apList.map((a) => `<div class="jb-it">
        <div class="ap-row">${apFig(a.character)}<b>${esc(a.name)}</b><span class="jb-bd">${apLocked ? t("غیرفعال", "Disabled") : apRunning(a) ? t("در حال اجرا", "Running") : a.paused ? t("متوقف", "Paused") : t("فعال", "Active")}</span>${pendBadge(a.id)}</div>
        ${!apLocked && apEditId === a.id ? `<input class="jb-f" id="apRename" maxlength="24" value="${esc(a.name)}">` + btn("rename-ok", "ذخیره‌ی نام", "Save name", a.id, false) : ""}
        ${apLocked || queue.find((e) => e.id === a.id)?.del ? "" : `<div class="ag-actions">${btn("open", "گفت‌وگو", "Chat", a.id, false)}${a.paused ? btn("resume", "ادامه", "Resume", a.id) : btn("pause", "توقف این ایجنت", "Stop agent", a.id)}${btn("rename", "تغییر نام", "Rename", a.id)}${btn("del", "حذف", "Delete", a.id)}</div>`}</div>`).join("");
      const picks = AP_CHARS.map((c) => `<button type="button" class="ap-pick${c.id === apPick ? " on" : ""}" data-ap="pick" data-id="${c.id}" aria-pressed="${c.id === apPick}">${apFig(c.id)}<span>${t(c.fa, c.en)}</span></button>`).join("");
      const retry = btn("retry", "تلاش دوباره", "Retry", "");
      body.innerHTML = (apMode === "offline" ? `<div class="jb-it" role="status"><div class="ag-mut">${apOffCode === "NOT_AUTHENTICATED" ? t("نشست تمام شده؛ دوباره وارد حساب شو.", "Your session ended. Sign in again.") : t("📴 آفلاین: ارتباط با سرور نیست؛ آخرین کپی این دستگاه را می‌بینی.", "📴 Offline: showing this device's last copy.")}</div>${retry}</div>` : "")
        + (apNote ? `<div class="jb-it" role="alert"><div class="ag-mut">⚠️ ${esc(apNote)}</div></div>` : "")
        + (queue.length ? `<div class="jb-it"><div class="ag-mut">⏳ ${t("تغییرهایی که هنوز روی سرور ذخیره نشده: ", "Changes not saved on the server yet: ")}${queue.length}</div>${apMode === "offline" ? "" : retry}</div>` : "")
        + (apLocked ? `<div class="jb-it"><div class="ag-mut">${apLockMsg()}</div>${btn("plans", "دیدن پلن‌ها", "See plans", "", false)}</div>` : "")
        + rows + waiting + (rows || waiting || apMode === "offline" ? "" : `<div class="ag-mut">${t("هنوز ایجنتی نساخته‌ای.", "No agents yet.")}</div>`)
        + (apLocked ? "" : `<div class="jb-it"><b>${t("ساخت ایجنت", "New agent")}</b><input class="jb-f" id="apName" maxlength="24" placeholder="${t("نام ایجنت", "Agent name")}"><div class="ap-picks">${picks}</div>${btn("create", "ساخت", "Create", "", false)}<div id="apUp"></div></div>`)
        + (apLocked ? "" : `<div class="jb-it"><b>${t("توقف", "Stop")}</b><div class="ag-actions">${btn("stop-run", "۱. توقف مرحله‌ی جاری", "1. Stop current step")}${btn("stop-all", "۳. توقف کل تیم", "3. Stop the whole team")}</div><div class="ag-mut">${t("مرحله‌ی جاری یعنی کارِ در حال اجرا. ۲ (توقف یک ایجنت) کنار نام هر ایجنت است. کارهای زمان‌بندی‌شده‌ی روزانه از این‌جا متوقف نمی‌شوند.", "The current step is the running task. Level 2 is next to each agent. Daily scheduled tasks aren't stopped here.")}</div></div>`)
        + `<div class="jb-it"><b>${t("مجوزها", "Permissions")}</b><div class="ag-mut">${t("کارهای آزاد (بعد از زدن «شروع»): خواندن صفحه، جستجو، آب‌وهوا، محاسبه و یادداشت.", "Free (after you tap Start): reading pages, search, weather, calculation and notes.")}</div><div class="ag-mut">${t("نیازمند تأیید جدا: خرید، پرداخت، ارسال، تماس، انتشار و حذف.", "Needs its own confirmation: buying, paying, sending, calling, publishing and deleting.")}</div></div>`
        + (bg && bg.ignoring === false ? `<div class="jb-it"><div class="ag-mut">${t("برای اینکه کار زمان‌بندی‌شده سر وقت اجرا شود، سوورنو را از بهینه‌سازی باتری خارج کن.", "To run scheduled tasks on time, exempt Suvreno from battery optimization.")}</div><div class="ag-actions">${btn("bat-open", "باز کردن تنظیمات", "Open settings", "", false)}${btn("bat-guide", "راهنمای باتری", "Battery guide")}</div></div>` : "");
      const nm = document.getElementById("apName"), rn = document.getElementById("apRename");
      if (nm && oldName) nm.value = oldName;
      if (rn && oldRename !== undefined) rn.value = oldRename;
    }
    async function apClick(e) {
      const sh = document.getElementById("apSheet");
      const b = e.target.closest ? e.target.closest("button[data-ap]") : null; if (!b) return;
      const act = b.getAttribute("data-ap"), id = b.getAttribute("data-id"), a = apList.find((x) => x.id === id);
      if (act === "pick") { apPick = id; sh.querySelectorAll(".ap-pick[data-ap]").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); return; }
      if (act === "open" && a) { apOpen(a); return; }
      if (act === "stop-run") { apStopRun(); return; }
      if (act === "bat-open") { try { jbBgNative().bgOpen("optimization"); } catch { } return; }
      if (act === "bat-guide") { jbState.bgOpen = true; openJobsSheet("jobs"); return; }
      if (act === "plans") { window.SuvrenoPages.closeAll(); openPage(); return; }
      if (apLocked) { apRender(); return; }
      if (act === "rename") { apEditId = apEditId === id ? "" : id; apRender(); return; }
      b.disabled = true;
      if (act === "retry") { apDelay = 30000; await apSync(); return; }
      if (act === "create") {
        if (apCreating) return;
        const name = String(document.getElementById("apName").value || "").trim().slice(0, 24);
        if (!name) { toast(t("برای ایجنت یک نام بنویس.", "Give the agent a name.")); b.disabled = false; return; }
        /* همین ایجنت اگر در صف است، دوباره همان فرستاده می‌شود (تکراری ساخته نمی‌شود) */
        const dup = apQRead(apOwner).find((x) => x.create && x.create.name === name && x.create.character === apPick);
        const nid = dup ? dup.id : (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        apCreating = true;
        let res; try { res = await apAct("create", nid, dup ? dup.create : { name, character: apPick, createdAt: Date.now(), paused: false }); }
        finally { apCreating = false; }
        const inp = document.getElementById("apName"); if (inp && (res.ok || res.queued)) inp.value = "";
        apRender();
        const up = document.getElementById("apUp");
        if (up && res.r && res.r.error === "PERSONA_LIMIT") {
          up.innerHTML = `<div class="ag-mut">${esc(apFailMsg("create", res.r, false))}</div>` + (res.r.paid ? "" : `<button type="button" class="jb-b">${t("دیدن پلن‌ها", "See plans")}</button>`);
          const go = up.querySelector("button"); if (go) go.onclick = (ev) => { ev.stopPropagation(); window.SuvrenoPages.closeAll(); openPage(); };
        }
        return;
      }
      if (act === "cancel") await apAct("delete", id, {});
      if (a && act === "rename-ok") {
        const name = String(document.getElementById("apRename").value || "").trim().slice(0, 24);
        if (name) { const res = await apAct("update", id, { name }); if (res.ok || res.queued) { apEditId = ""; apView(); } }
      }
      if (a && act === "pause") await apPause(a, true);
      if (a && act === "resume") await apPause(a, false);
      if (act === "stop-all") await apStopAll();
      if (a && act === "del" && confirm(t("ایجنت «" + a.name + "» و تاریخچه‌ی چتش حذف شود؟", "Delete “" + a.name + "” and its chat history?"))) {
        if (apRunning(a)) wgStop();
        if ((await apAct("delete", id, {})).ok) apView(); // تاریخچه‌ی چت هم فقط بعد از موفقیت سرور پاک می‌شود
      }
      apRender();
    }
    (() => {
      const team = document.getElementById("agTeamBtn"), back = document.getElementById("agBackBtn");
      if (team) team.addEventListener("click", openTeamSheet);
      if (back) back.addEventListener("click", () => { if (apChat()) apChat().exit(); });
      document.addEventListener("suv:chatview", async () => {
        const sid = String(window.AM_AI_SESSION_ID || "");
        if (sid.startsWith("agt-") && !apBySid(sid)) { apView(); await apLoad(); }
        apView();
      });
      new MutationObserver(() => { if (document.body.classList.contains("ap-room")) apView(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "dir"] });
      window.addEventListener("online", () => { apDelay = 30000; apSync(); });
      document.addEventListener("visibilitychange", () => { if (!document.hidden && (apDue() || apMode === "offline")) apSync(); });
      /* باز شدن برنامه: صف را بفرست و فهرست سرور را جای کپی محلی بگذار (تا آمدن شناسه‌ی حساب صبر می‌کند) */
      let tries = 0;
      const boot = () => { if (!findToken()) return; if (apUid()) apSync(); else if (++tries < 20) setTimeout(boot, 1500); };
      setTimeout(boot, 0);
    })();
    function deskAsk(o) {
      addCard((card) => {
        card.innerHTML = `<b>🤖 ${t("ایجنت یک سؤال دارد", "The agent has a question")}</b><div class="ag-task">${esc(o.text || "")}</div><textarea maxlength="600" style="width:100%;box-sizing:border-box;min-height:64px;margin-top:8px;padding:10px 12px;border-radius:12px;border:1px solid rgba(127,127,127,.4);background:rgba(127,127,127,.12);color:inherit;font:inherit;line-height:1.8" placeholder="${t("جوابت را بنویس…", "Type your answer…")}"></textarea><div class="ag-actions"><button type="button" data-a="send">${t("ارسال جواب", "Send")}</button><button type="button" class="gh" data-a="stop">${t("توقف ایجنت", "Stop agent")}</button></div>`;
        const ta = card.querySelector("textarea"), send = card.querySelector("[data-a=send]"), stop = card.querySelector("[data-a=stop]");
        const lock = () => { ta.disabled = true; send.disabled = true; stop.disabled = true; };
        send.addEventListener("click", async () => { const v = ta.value.trim(); if (!v) return; lock(); const D = dsk(); if (D) await D.agentReply(v); });
        stop.addEventListener("click", async () => { lock(); const D = dsk(); if (D) await D.agentStop(); });
        ta.focus();
      });
    }
    function chatAgentEvent(o) {
      if (o.type === "ask" && dsk()) { deskAsk(o); return; }
      if (!chatRun) return;
      if (o.type === "step" && o.text) chatRun.note(o.text);
      const sid = chatRun.sid, say2 = (m) => { if (apChat()) apChat().sayTo(sid, m); else say(m); };
      if (o.type === "done") { say2("🤖 " + t("ایجنت: ", "Agent: ") + (o.text || t("کار تموم شد.", "Done."))); chatRun = null; }
      else if (o.type === "error") { say2("⚠️ " + (o.text || t("ایجنت متوقف شد.", "The agent stopped."))); chatRun = null; }
      else if (o.type === "stopped") { say2("⏹ " + t("ایجنت متوقف شد.", "The agent stopped.")); chatRun = null; }
    }
    /* ---------- «تنظیمات ← ایجنت»: همه‌ی کنترل‌های ایجنت گوشی و کامپیوتر (دیگر در صفحه‌ی پلن‌ها نیست) ---------- */
    function openAgentSheet() {
      agCss();
      let sh = document.getElementById("agSheet");
      if (!sh) {
        sh = document.createElement("div"); sh.id = "agSheet"; sh.className = "ag-ov";
        sh.innerHTML = `<div class="ag-box" dir="${isEn() ? "ltr" : "rtl"}"><button type="button" class="ag-x" aria-label="close">×</button><h3>🤖 ${t("ایجنت Suvreno", "Suvreno Agent")}</h3>
          <div class="pp-mut">${t("ایجنت می‌تواند کارهای چندمرحله‌ای را روی سایت‌ها و برنامه‌ها انجام بدهد. لازم نیست به همین بخش بیایی: کافی است توی چت اصلی بگویی، مثلاً «برو توی دیجی‌کالا یک کت و شلوار مشکی مردانه به سبد خرید اضافه کن». Suvreno خودش می‌فهمد این کار ایجنت است یا کاری که با ابزار آماده‌ی گوشی (آلارم، تماس، پیامک…) انجام می‌شود، و اگر مطمئن نباشد از خودت می‌پرسد.", "The agent can do multi-step jobs on websites and apps. You don't need to come here: just say it in the main chat, e.g. “go to Digikala and add a black men's suit to the cart”. Suvreno works out whether it's an agent job or something its built-in phone tools do (alarm, call, SMS…), and asks you if it isn't sure.")}</div>
          <div id="ppAgent"></div><div id="ppAgentPhone"></div><div id="ppAgentDesk"></div></div>`;
      }
      svHost("pgAgent", sh, "phone"); renderAgent(); renderPhoneAgent(); renderDesktopAgent();
    }
    /* ---------- «کارهای زمان‌بندی‌شده» + «شناخت من» (مرحله‌ی ۱) ---------- */
    function jobCss() {
      if (document.getElementById("jbCss")) return;
      const st = document.createElement("style"); st.id = "jbCss";
      st.textContent = ".jb-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.jb-tabs button{flex:1;border:1px solid rgba(127,127,127,.4);background:rgba(127,127,127,.12);color:inherit;border-radius:12px;padding:8px 6px;font:inherit;font-size:13px;cursor:pointer}.jb-tabs button.on{background:rgba(var(--ac1-rgb),.28);border-color:rgba(var(--ac1-rgb),.7);font-weight:700}"
        + ".jb-f{display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:10px 12px;border-radius:12px;border:1px solid rgba(127,127,127,.4);background:rgba(127,127,127,.12);color:inherit;font:inherit;font-size:14px}textarea.jb-f{min-height:74px;resize:vertical;line-height:1.8}.jb-row{display:flex;gap:8px}.jb-row>*{flex:1;min-width:0}"
        + ".jb-lb{font-size:12.5px;opacity:.8;margin-top:10px;display:block}.jb-it{margin-top:10px;padding:10px 12px;border-radius:14px;border:1px solid rgba(127,127,127,.3);background:rgba(127,127,127,.1);line-height:1.8}.jb-it b{display:block}.jb-bd{display:inline-block;font-size:11.5px;padding:1px 8px;border-radius:99px;background:rgba(127,127,127,.25);margin-inline-start:6px}.jb-bd.ok{background:rgba(46,204,113,.3)}.jb-bd.bad{background:rgba(231,76,60,.3)}"
        + ".jb-b{border:0;border-radius:12px;padding:9px 14px;font:inherit;font-weight:700;cursor:pointer;color:#04141a;background:linear-gradient(135deg,rgba(var(--ac1-rgb),1),rgba(var(--ac1-rgb),.8));margin-top:10px}.jb-b.sec{color:inherit;background:rgba(127,127,127,.22);font-weight:500}.jb-b:disabled{opacity:.5}.jb-msg{margin-top:10px;font-size:13px;line-height:1.9}.jb-msg.bad{color:#ff8a7a}.jb-msg.ok{color:#5be39a}.jb-view{white-space:pre-wrap;line-height:2;margin-top:10px;padding:12px;border-radius:14px;background:rgba(0,0,0,.22);font-size:14px;max-height:50vh;overflow:auto}";
      document.head.appendChild(st);
    }
    const JB_ST = { scheduled: ["در انتظار", "Waiting", ""], running: ["در حال اجرا", "Running", ""], done: ["انجام شد", "Done", "ok"], failed: ["ناموفق", "Failed", "bad"], device_wait: ["منتظر اجرا روی دستگاه تو", "Waiting for your device", "bad"], claimed: ["در حال شروع روی دستگاه", "Starting on device", ""] };
    const JB_KIND = { article: ["مقاله", "Article"], research: ["گزارش", "Report"], monitor: ["بررسی صفحه", "Page check"], needs_login: ["نیازمند ورود (روی دستگاه)", "Needs login (on device)"], api_check: ["خواندن پنل با API", "Panel via API"], chain: ["زنجیره‌ی چندمرحله‌ای", "Multi-step chain"] };
    function openJobsSheet(startTab) {
      jobCss(); agCss();
      let sh = document.getElementById("jbSheet");
      if (!sh) {
        sh = document.createElement("div"); sh.id = "jbSheet"; sh.className = "ag-ov";
        sh.innerHTML = `<div class="ag-box" dir="${isEn() ? "ltr" : "rtl"}"><button type="button" class="ag-x" aria-label="close">×</button><h3>⏰ ${t("کارهای زمان‌بندی‌شده", "Scheduled tasks")}</h3>
          <div class="pp-mut">${t("یک کار با زمان مشخص بده (مثلاً «امشب ساعت ۱۰ از این منابع یک گزارش بساز»). Suvreno سر وقت خودش انجام می‌دهد و نتیجه را اینجا می‌گذارد؛ لازم نیست آنلاین باشی. نتیجه به اپ، چت و (اگر ایمیلت تأیید شده باشد) ایمیلت می‌رسد. اگر سایت وردپرسی‌ات را در تب «سایت من» وصل کنی، می‌توانی انتخاب کنی مستقیم منتشر شود یا اول خودت ببینی. اگر پنل‌ات API دارد، در تب «API پنل‌ها» فقط‌خواندنی وصلش کن تا سر ساعت (حتی وقتی دستگاهت خاموش است) چک شود.", "Give a task with a time. Suvreno runs it on schedule and leaves the result here; you don't need to be online. Results go to the app, chat and (if your email is verified) email. Connect your WordPress site in the My site tab to publish directly or review first. To check a panel that has an API, connect it (read-only) in the Panel APIs tab.")}</div>
          <div class="jb-tabs"><button type="button" data-tab="jobs">${t("کارها", "Tasks")}</button><button type="button" data-tab="res">${t("نتیجه‌ها", "Results")}<span id="jbUnread"></span></button><button type="button" data-tab="agents">${t("ایجنت‌ها", "Agents")}</button><button type="button" data-tab="resp">${t("پاسخ‌دهنده", "Responder")}<span id="rsBadge"></span></button><button type="button" data-tab="files">${t("فایل‌ها", "Files")}</button><button type="button" data-tab="me">${t("شناخت من", "About me")}</button><button type="button" data-tab="api">${t("API پنل‌ها", "Panel APIs")}</button><button type="button" data-tab="site">${t("سایت من", "My site")}</button></div>
          <div id="jbBody"></div></div>`;
        sh.addEventListener("click", (e) => {
          const tb = e.target.closest ? e.target.closest("button[data-tab]") : null; if (tb) { jbTab(tb.getAttribute("data-tab")); return; }
          const a = e.target.closest ? e.target.closest("[data-jb]") : null; if (a) jbAction(a);
        });
      }
      svHost(JB_GROUP[startTab || "jobs"] || "pgJobs", sh); jbTab(startTab || "jobs");
    }
    const jbState = { tab: "jobs", list: null, prop: null, view: null, apiList: null, apiEdit: null, bgOpen: false };
    function jbMsg(text, kind) { const m = document.getElementById("jbMsg"); if (m) { m.className = "jb-msg " + (kind || ""); m.textContent = text || ""; } }
    function jbSetTabs() { document.querySelectorAll("#jbSheet .jb-tabs button").forEach((b) => { b.classList.toggle("on", b.getAttribute("data-tab") === jbState.tab); b.hidden = JB_GROUP[b.getAttribute("data-tab")] !== JB_GROUP[jbState.tab]; }); const u = document.getElementById("jbUnread"); if (u) u.textContent = jbState.list && jbState.list.unread ? " (" + num(jbState.list.unread) + ")" : ""; }
    async function jbTab(tab) {
      jbState.tab = tab; jbState.view = null; jbSetTabs();
      const body = document.getElementById("jbBody"); if (!body) return;
      if (!findToken()) { body.innerHTML = `<div class="jb-msg bad">${t("اول وارد حساب Suvreno شو.", "Please sign in first.")}</div>`; return; }
      body.innerHTML = `<div class="jb-msg">${t("در حال بارگذاری…", "Loading…")}</div>`;
      try {
        if (tab === "api") { const r = await plusCall({ mode: "plus-api-list" }); if (!r || !r.ok) throw new Error(r && r.message); jbState.apiList = r; jbRenderApi(r); return; }
        if (tab === "site") { const r = await plusCall({ mode: "plus-site-get" }); if (!r || !r.ok) throw new Error(r && r.message); jbState.siteType = ""; jbRenderSite(r); return; }
        if (tab === "agents") { const r = await plusCall({ mode: "plus-agent-list" }); if (!r || !r.ok) throw new Error(r && r.message); const old = jbState.ag || {}; jbState.ag = { data: r, draft: old.draft || null }; jbRenderAgents(); return; }
        if (tab === "resp") { await rsLoad(); rsS().view = null; rsRender(); return; }
        if (tab === "files") { const r = await plusCall({ mode: "plus-doc-list" }); if (!r || !r.ok) throw new Error(r && r.message); jbState.docs = r; jbRenderDocs(); return; }
        if (tab === "me") { const r = await plusCall({ mode: "plus-profile-get" }); if (!r || !r.ok) throw new Error(r && r.message); jbRenderMe(r.profile || {}); return; }
        const r = await plusCall({ mode: "plus-job-list" }); if (!r || !r.ok) throw new Error(r && r.message);
        jbState.list = r; jbSetTabs();
        if (tab === "res") jbRenderRes(); else jbRenderJobs();
      } catch (e) { body.innerHTML = `<div class="jb-msg bad">${esc((e && e.message) || t("بارگذاری نشد؛ دوباره امتحان کن.", "Could not load; try again."))}</div>`; }
    }
    function jbDevNote(L) {
      const dj = (L.jobs || []).filter((j) => j.exec === "device"); if (!dj.length) return "";
      const w = dj.filter((j) => j.status === "device_wait" || j.status === "claimed").length;
      return `<div class="jb-it"><b>${t("کارهای نیازمند ورود (روی دستگاه خودت)", "Login-required tasks (run on your device)")}</b><div class="ag-mut">${w ? t("الان " + w + " کار منتظر اجرای توست؛ «اجرا روی این دستگاه» را بزن یا افزونه‌ی Chrome را باز کن. ", w + " task(s) waiting for you; tap \"Run on this device\" or open the Chrome extension. ") : ""}${L.deviceSeenText ? t("آخرین ارتباط دستگاه: ", "Last device contact: ") + esc(L.deviceSeenText) + (L.deviceOnline ? " ✅" : " — " + t("الان آنلاین نیست", "offline now")) : t("هنوز دستگاهی وصل نشده؛ افزونه‌ی Chrome یا اپ را از «تنظیمات ← ایجنت» وصل کن.", "No device connected yet; connect the Chrome extension or the app from Settings → Agent.")}</div></div>`;
    }
    async function jbRunOnDevice(id, el) {
      const dev = agDevice(), hasExt = extSeen || !!document.documentElement.getAttribute("data-suv-agent-ext");
      if (dev === "desktop_app") { jbMsg(t("کارهای زمان‌بندی‌شده‌ی نیازمند ورود روی سایت‌ها با افزونه‌ی Chrome اجرا می‌شوند؛ Chrome را باز کن و از پنل افزونه «اجرا» را بزن.", "Login-required scheduled tasks run through the Chrome extension: open Chrome and press Run in the extension panel."), "bad"); return; }
      if (dev === "phone_web") { jbMsg(t("روی گوشی، اجرا فقط از داخل اپ اندروید Suvreno (ایجنت گوشی) ممکن است.", "On a phone, this only works inside the Suvreno Android app (phone agent)."), "bad"); return; }
      if (dev === "desktop" && !hasExt) { jbMsg(t("افزونه‌ی Suvreno Agent را در Chrome نصب کن و همین صفحه را دوباره باز کن.", "Install the Suvreno Agent extension in Chrome and reload this page."), "bad"); return; }
      el.disabled = true; jbMsg(t("در حال آماده‌سازی…", "Preparing…"));
      const c = await plusCall({ mode: "plus-job-device-run", id }, 20000);
      if (!c || !c.ok) { el.disabled = false; jbMsg((c && c.message) || t("آماده نشد.", "Not ready."), "bad"); return; }
      let code = "";
      {
        const r = await plusCall({ mode: "agent-pair-create", device: dev === "phone_app" ? "phone" : "web" }, 20000);
        if (!r || !r.ok) { el.disabled = false; jbMsg((r && r.message) || t("اتصال ایجنت برقرار نشد.", "Couldn't connect the agent."), "bad"); return; }
        code = String(r.code || "").replace(/-/g, "");
      }
      if (dev === "phone_app") {
        let out; try { out = JSON.parse(phNative().agentStart(code, c.task)); } catch { out = { ok: false }; }
        if (!out.ok) { el.disabled = false; jbMsg(out.message || t("شروع نشد.", "Couldn't start."), "bad"); return; }
        phLog = []; phRunning = true; jbMsg(t("ایجنت شروع کرد؛ برنامه به صفحه‌ی اصلی می‌رود. نتیجه بعد از پایان در تب «نتیجه‌ها» می‌آید.", "Agent started; the result will appear in Results when done."), "ok");
      } else {
        const ack = await new Promise((res) => { extAck = res; setTimeout(() => { if (extAck) { extAck = null; res({ ok: false, error: "timeout" }); } }, 5000); window.postMessage({ source: "suvreno-chat", type: "run", task: c.task, code }, location.origin); });
        el.disabled = false;
        if (!ack.ok) { jbMsg(t("افزونه جواب نداد؛ آیکن Suvreno Agent را باز کن و دوباره امتحان کن.", "The extension didn't answer; open it and retry."), "bad"); return; }
        jbMsg(t("یک تب تازه باز شد و ایجنت همان‌جا کار می‌کند؛ نتیجه بعد از پایان در تب «نتیجه‌ها» می‌آید.", "A new tab opened and the agent is working; the result will appear in Results."), "ok");
      }
    }
    /* بیدارکردن پرسیدنِ پس‌زمینه‌ی اپ اندروید (اگر پیش‌تر چون بات وصل نبود خاموش شده بود) */
    function jbWake() { try { const n = window.SuvrenoNative; if (n && typeof n.relayWake === "function") n.relayWake(); } catch { } }
    function jbStepFa(s) {
      const hm = (h, m) => String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0"), who = esc(s.name || s.number || "?");
      const c = s.if === "rain" ? t(" — فقط اگر بارانی بود", " — only if rainy") : s.if === "dry" ? t(" — فقط اگر بارانی نبود", " — only if not rainy") : "";
      if (s.t === "weather") return "🌦️ " + t("چک آب‌وهوای ", "Check weather in ") + esc(s.city) + (s.when === "tomorrow" ? t(" (فردا)", " (tomorrow)") : "");
      if (s.t === "search") return "🔎 " + t("جستجوی «", "Search \"") + esc(s.query) + t("»", "\"");
      if (s.t === "alarm") return "⏰ " + t("آلارم ساعت ", "Alarm at ") + hm(s.hour, s.minute) + (s.label ? " — " + esc(s.label) : "");
      if (s.t === "sms") return "💬 " + t("پیامک به «", "SMS to \"") + who + t("»: «", "\": \"") + esc(s.body || "") + t("»", "\"") + c;
      if (s.t === "call") return "📞 " + t("تماس با «", "Call ") + who + t("»", "") + c;
      return esc(s.t || "");
    }
    function jbChainBox(p) {
      if (!p || p.kind !== "chain" || !Array.isArray(p.steps)) return "";
      const inApp = !!(window.SuvrenoNative && window.SuvrenoNative.relayWake);
      return `<div class="jb-it"><b>${t("مرحله‌هایی که سر ساعت خودکار اجرا می‌شوند", "Steps that will run automatically at the scheduled time")}</b><ol style="margin:6px 0 0;padding-inline-start:20px">${p.steps.map((s) => `<li style="margin:4px 0">${jbStepFa(s)}</li>`).join("")}</ol><div class="ag-mut">${t("هوا و جستجو را سرور انجام می‌دهد؛ آلارم و پیامک و تماس را اپ اندروید سوورنو روی گوشی (گوشی روشن و آنلاین باشد، معمولاً تا حدود ۶ دقیقه بعد از ساعت). متن پیامک‌ها همین است که می‌بینی. پیامک و تماس بدون تأیید خودت اجرا نمی‌شوند، مگر «اجرای خودکار همه‌ی کارها» را روشن کنی. برای این نوع کار منبع و انتشار لازم نیست.", "Weather/search run on the server; alarms, SMS and calls run by the Suvreno Android app on your phone (phone on and online; usually within ~10 minutes). SMS texts are exactly as shown. SMS and calls need your approval unless you turn on auto-run. Sources/publishing are not used for this kind of task.")}${inApp ? "" : "<br><b>" + t("⚠️ الان داخل اپ اندروید نیستی؛ مرحله‌های گوشی فقط با اپ اندروید سوورنو اجرا می‌شوند.", "⚠️ You are not in the Android app; phone steps only run through the Suvreno Android app.") + "</b>"}</div></div>`;
    }
    function jbConfirmBox(L) {
      const c = (L && L.confirms) || [];
      if (!c.length) return "";
      return c.map((x) => `<div class="jb-it"><b>🔐 ${t("منتظر تأیید توست", "Waiting for your approval")}</b><div class="ag-mut" style="white-space:pre-wrap">${esc(x.summary || "")}<br>${t("تا ", "Until ")}${esc(x.untilText || "")}</div><div class="ag-actions"><button type="button" class="jb-b" data-jb="jconf" data-yes="1" data-id="${esc(x.id)}">${t("تأیید و اجرا", "Approve & run")}</button><button type="button" class="jb-b sec" data-jb="jconf" data-yes="0" data-id="${esc(x.id)}">${t("نه، لغو", "No, cancel")}</button></div></div>`).join("");
    }
    /* قطعه‌ی ۶: راهنمای پس‌زمینه/باتری (فقط داخل اپ اندروید؛ پل بومی: bgInfo/bgOpen/bgResetGap) */
    function jbBgNative() { try { const n = window.SuvrenoNative; return n && typeof n.bgInfo === "function" ? n : null; } catch { return null; } }
    function jbBgInfo() { const n = jbBgNative(); if (!n) return null; try { const o = JSON.parse(n.bgInfo() || "{}"); return o && o.family ? o : null; } catch { return null; } }
    function jbBgProblems(o) {
      const p = [], age = o.lastPollAt ? Number(o.now) - Number(o.lastPollAt) : -1;
      if (!o.notif) p.push("notif");
      if (!o.ignoring) p.push("opt");
      if (o.relayOn && (age < 0 || age > 12 * 60000)) p.push("stale");
      if (Number(o.maxGapMs) > 10 * 60000) p.push("gap");
      return p;
    }
    function jbBgAuto() {
      try {
        const o = jbBgInfo(); if (!o || !jbBgProblems(o).length) return;
        let seen = ""; try { seen = localStorage.getItem("svBgGuideSeen") || ""; } catch { }
        if (seen === "1") return;
        try { localStorage.setItem("svBgGuideSeen", "1"); } catch { }
        jbState.bgOpen = true;
      } catch { }
    }
    function jbBgBox() {
      const o = jbBgInfo(); if (!o) return "";
      const p = jbBgProblems(o), ok = !p.length;
      return `<div class="jb-it"><b>${t("پس‌زمینه و باتری", "Background & battery")}<span class="jb-bd ${ok ? "ok" : "bad"}">${ok ? t("آماده", "Ready") : t("نیاز به تنظیم", "Needs setup")}</span></b><div class="ag-mut">${ok ? t("برای اجرای کارها وقتی اپ بسته است، تنظیمات این گوشی مشکلی نشان نمی‌دهد.", "Nothing blocks background runs on this phone.") : t("ممکن است گوشی اپ را در پس‌زمینه ببندد و کارهای گوشی دیر یا هیچ‌وقت اجرا نشوند.", "The phone may stop the app in the background, so phone steps could run late or never.")}</div><button type="button" class="jb-b sec" data-jb="bgopen">${t("راهنمای مرحله‌ای", "Step-by-step guide")}</button></div>`;
    }
    function jbBgVendorText(f) {
      const m = {
        samsung: ["سامسونگ", "Samsung", "تنظیمات ← باتری ← «محدودیت‌های مصرف در پس‌زمینه»: سوورنو را از «برنامه‌های خوابیده» و «خواب عمیق» دربیاور و به «برنامه‌هایی که هرگز نمی‌خوابند» اضافه کن. بعد تنظیمات ← برنامه‌ها ← سوورنو ← باتری ← «بدون محدودیت».", "Settings → Battery → Background usage limits: remove Suvreno from Sleeping/Deep sleeping apps and add it to Never sleeping apps. Then Settings → Apps → Suvreno → Battery → Unrestricted."],
        xiaomi: ["شیائومی / ردمی / پوکو", "Xiaomi / Redmi / POCO", "تنظیمات ← برنامه‌ها ← مدیریت برنامه‌ها ← سوورنو: «شروع خودکار» (Autostart) را روشن کن و «صرفه‌جویی باتری» را روی «بدون محدودیت» بگذار. در لیست برنامه‌های اخیر روی کارت سوورنو نگه دار و «قفل» را بزن.", "Settings → Apps → Manage apps → Suvreno: turn Autostart on and set Battery saver to No restrictions. In Recents, long-press the Suvreno card and tap Lock."],
        huawei: ["هواوی / آنر", "Huawei / Honor", "تنظیمات ← باتری ← «راه‌اندازی برنامه» (App launch): سوورنو را «مدیریت دستی» کن و هر سه گزینه (اجرای خودکار، اجرای ثانویه، اجرا در پس‌زمینه) را روشن بگذار.", "Settings → Battery → App launch: set Suvreno to Manage manually and enable all three toggles."],
        oppo: ["اوپو", "OPPO", "تنظیمات ← باتری ← سوورنو: «اجازه‌ی فعالیت در پس‌زمینه» را روشن کن؛ در مدیریت برنامه‌ها «شروع خودکار» را هم روشن کن و کارت اپ را در لیست اخیر قفل کن.", "Settings → Battery → Suvreno: allow background activity; enable Auto-start in app management and lock the app card in Recents."],
        realme: ["ریلمی", "realme", "تنظیمات ← باتری ← سوورنو: «اجازه‌ی فعالیت در پس‌زمینه» را روشن کن؛ در مدیریت برنامه‌ها «شروع خودکار» را هم روشن کن و کارت اپ را در لیست اخیر قفل کن.", "Settings → Battery → Suvreno: allow background activity; enable Auto-start in app management and lock the app card in Recents."],
        vivo: ["ویوو", "vivo", "تنظیمات ← باتری ← «مصرف باتری در پس‌زمینه» ← سوورنو ← «اجازه»؛ و در مدیریت برنامه‌ها «شروع خودکار» را روشن کن.", "Settings → Battery → Background power consumption → Suvreno → Allow; also enable Autostart in app management."],
        oneplus: ["وان‌پلاس", "OnePlus", "تنظیمات ← باتری ← بهینه‌سازی باتری ← سوورنو ← «بهینه نشود»؛ و «شروع خودکار» را روشن کن.", "Settings → Battery → Battery optimization → Suvreno → Don't optimize; enable Auto-launch."],
        other: ["گوشی شما", "Your phone", "اسم منوها در هر گوشی فرق می‌کند. در تنظیمات دنبال «شروع خودکار»، «اجرا در پس‌زمینه» یا «بدون محدودیت» برای سوورنو بگرد.", "Menu names differ per phone. Look for Autostart, Run in background or Unrestricted for Suvreno."],
      };
      return m[f] || m.other;
    }
    function jbRenderBg() {
      const body = document.getElementById("jbBody"); if (!body) return;
      const o = jbBgInfo(); if (!o) { jbState.bgOpen = false; return jbRenderJobs(); }
      const f = o.family, v = jbBgVendorText(f), p = jbBgProblems(o), age = o.lastPollAt ? Math.max(0, Math.round((Number(o.now) - Number(o.lastPollAt)) / 60000)) : -1;
      const mk = (fa, en, step) => `<button type="button" class="jb-b sec" data-jb="bgset" data-step="${step}">${t(fa, en)}</button>`;
      const card = (n, ti, ok, desc, btns) => `<div class="jb-it"><b>${n}. ${ti}${ok === null ? "" : (ok ? " ✅" : " ⚠️")}</b><div class="ag-mut" style="white-space:pre-wrap">${desc}</div><div class="ag-actions">${btns}</div></div>`;
      const vendorBtns = (f === "xiaomi" || f === "huawei" || f === "oppo" || f === "realme" || f === "vivo" || f === "oneplus" ? mk("باز کردن «شروع خودکار»", "Open Autostart", "autostart") : "") + (f === "samsung" || f === "xiaomi" || f === "huawei" || f === "oppo" || f === "realme" ? mk("باز کردن تنظیمات باتری برند", "Open brand battery settings", "battery") : "") + mk("اطلاعات برنامه", "App info", "app");
      const stale = p.includes("stale"), gap = p.includes("gap");
      const testTxt = age < 0 ? t("هنوز هیچ بررسیِ پس‌زمینه‌ای ثبت نشده. اگر این اپ تازه نصب/وارد شده، چند دقیقه بعد دوباره باز کن.", "No background check recorded yet. If you just signed in, check again in a few minutes.")
        : t("آخرین بررسیِ پس‌زمینه: " + num(age) + " دقیقه پیش.", "Last background check: " + num(age) + " min ago.") + (stale ? t(" این زیادی است؛ احتمالاً سیستم گوشی اپ را بسته.", " That is too long; the phone may have stopped the app.") : "") + (Number(o.maxGapMs) > 0 ? "\n" + t("بزرگ‌ترین وقفه بین دو بررسی: " + num(Math.round(Number(o.maxGapMs) / 60000)) + " دقیقه (عادی: تا حدود ۵ دقیقه).", "Longest gap between checks: " + num(Math.round(Number(o.maxGapMs) / 60000)) + " min (normal: up to ~5).") + (gap ? t(" این بیشتر از عادی است.", " That is more than normal.") : "") : "");
      body.innerHTML = `<button type="button" class="jb-b sec" data-jb="bgback">${t("← برگشت", "← Back")}</button><div id="jbMsg" class="jb-msg"></div>
        <div class="jb-it"><b>${t("چرا این مهم است؟", "Why this matters")}</b><div class="ag-mut">${t("آلارم، پیامک و تماسِ کارهای زمان‌بندی‌شده را اپ روی گوشی انجام می‌دهد. بعضی گوشی‌ها (" + v[0] + ") برای صرفه‌جویی باتری اپ را در پس‌زمینه می‌بندند و کار دیر یا هیچ‌وقت اجرا نمی‌شود. گوشی خاموش یا بدون اینترنت هم کاری انجام نمی‌دهد.", "Alarms, SMS and calls of scheduled tasks run on your phone. Some phones (" + v[1] + ") stop apps in the background to save battery, so a task may run late or never. A phone that is off or offline cannot run anything.")}</div></div>
        ${card(1, t("اجازه‌ی اعلان", "Notifications"), !!o.notif, t("بدون اعلان، آلارم صدا نمی‌دهد و نتیجه‌ی کارها را نمی‌بینی.", "Without notifications alarms stay silent and you won't see results."), mk("باز کردن تنظیمات اعلان", "Open notification settings", "notif"))}
        ${card(2, t("باتری: «بدون محدودیت»", "Battery: unrestricted"), !!o.ignoring, t("فهرست «بهینه‌سازی باتری» باز می‌شود. اگر فقط برنامه‌های محدود را نشان داد، بالای صفحه «همه‌ی برنامه‌ها» را بزن، سوورنو را پیدا کن و روی «بهینه نشود / Don't optimize» بگذار.", "The battery optimization list opens. If it only lists some apps, switch to All apps, find Suvreno and choose Don't optimize."), mk("باز کردن فهرست بهینه‌سازی باتری", "Open battery optimization list", "optimization"))}
        ${card(3, t("تنظیم اختصاصی " + v[0], "Settings for " + v[1]), null, t(v[2], v[3]) + "\n" + t("این صفحه‌ها بین نسخه‌های سیستم فرق می‌کنند؛ اگر دکمه چیزی باز نکرد یا «اطلاعات برنامه» باز شد، مسیر بالا را دستی برو.", "These screens vary by system version; if a button opens nothing or only App info, follow the path above manually."), vendorBtns)}
        ${card(4, t("خودآزمایی", "Self-test"), age >= 0 && !stale ? true : (age < 0 ? null : false), testTxt + "\n" + t("برای تست واقعی: بعد از تنظیمات بالا، اپ را ببند، ۱۵ دقیقه صبر کن و دوباره این صفحه را باز کن؛ «آخرین بررسی» باید چند دقیقه‌ی اخیر باشد.", "For a real test: after the settings above, close the app, wait 15 minutes and reopen this page; the last check should be only a few minutes old."), mk("بررسی دوباره", "Check again", "refresh") + mk("صفر کردن وقفه‌ی ثبت‌شده", "Reset recorded gap", "reset"))}`;
    }
    /* قطعه‌ی ۷: تب «ایجنت‌ها» (ایجنت‌های اختصاصیِ روزانه؛ فقط پلن‌های پولی) */
    const AGT_UI = {
      news: { ic: "📰", fa: "اخبار روز", en: "Daily news", d: "هر روز خبرهای تازه‌ی یک موضوع را جمع می‌کند و خلاصه‌ی منبع‌دار می‌دهد.", de: "Collects fresh news on a topic every day with a sourced summary.", at: "08:00", f: [["topic", "موضوع خبرها", "News topic", "text", "مثلاً هوش مصنوعی"]], perms: "search" },
      weather_alarm: { ic: "⛅", fa: "آب‌وهوا و آلارم", en: "Weather & alarm", d: "هوای شهرت را چک می‌کند و آلارم می‌گذارد (اپ اندروید).", de: "Checks your city's weather and sets an alarm (Android app).", at: "21:00", f: [["city", "شهر", "City", "text", "تهران"], ["alarm", "ساعت آلارم", "Alarm time", "time", ""], ["when", "هوای کدام روز؟", "Weather for", "when", ""]], perms: "weather+alarm" },
      alarm: { ic: "⏰", fa: "آلارم روزانه", en: "Daily alarm", d: "هر روز یک آلارم روی گوشی می‌گذارد.", de: "Sets an alarm on your phone every day.", at: "21:00", f: [["alarm", "ساعت آلارم", "Alarm time", "time", ""], ["label", "عنوان (اختیاری)", "Label (optional)", "text", "بیدار شو"]], perms: "alarm" },
      daily_msg: { ic: "💬", fa: "پیام روزانه", en: "Daily message", d: "هر روز یک پیامک ثابت می‌فرستد؛ هر بار با تأیید تو (تا وقتی خودکارش نکنی).", de: "Sends a fixed SMS every day; each time with your approval (until you set it to auto).", at: "09:00", f: [["contact", "گیرنده (اسم در مخاطبین یا شماره)", "Recipient (contact name or number)", "text", "مامان"], ["body", "متن پیام", "Message", "area", "صبح بخیر ☀️"]], perms: "sms" },
      monitor: { ic: "🔎", fa: "پایش صفحه", en: "Page watch", d: "هر روز چند صفحه را بررسی می‌کند و تغییرها را گزارش می‌دهد.", de: "Checks a few pages every day and reports changes.", at: "10:00", f: [["urls", "آدرس صفحه‌ها (هر خط یکی، https)", "Page URLs (one per line, https)", "area", "https://example.com/news"], ["what", "دنبال چه تغییری؟ (اختیاری)", "What to look for (optional)", "text", "قیمت جدید"]], perms: "" },
      custom: { ic: "✨", fa: "کار دلخواه", en: "Custom task", d: "کار را خودت بنویس؛ Suvreno آن را به مرحله‌ها می‌شکند و پیش از ساخت نشانت می‌دهد.", de: "Describe the task; Suvreno splits it into steps and shows them before creating.", at: "08:00", f: [["task", "کار روزانه چیست؟", "What should it do every day?", "area", "هر روز آب‌وهوای تهران را چک کن؛ اگر بارانی بود به مامان پیام بده دیرتر می‌آیم"]], perms: "" },
    };
    const JB_PHONE_TPL = ["weather_alarm", "alarm", "daily_msg"];
    /* نسخهٔ مایکت/بازار بدون ایجنت گوشی (AGENT_BAZAAR/AGENT_MYKET خاموش): قالب‌های آلارم/پیامک پیشنهاد نشود */
    function jbStoreNoPhone() { try { return isIap() && !phNative(); } catch { return false; } }
    function jbAgChip(txt) { return `<span class="jb-bd">${esc(txt)}</span>`; }
    function jbRenderDocs() {
      const body = document.getElementById("jbBody"), r = jbState.docs; if (!body || !r) return;
      const fmt = (ms) => { try { return new Date(ms).toLocaleString(isEn() ? "en" : "fa-IR", { dateStyle: "short", timeStyle: "short" }); } catch { return ""; } };
      const head = `<div class="pp-mut">${t("یادداشت‌ها و فایل‌هایی که ایجنت برایت ساخته. ظرفیت این سطح: ", "Notes and files your agent made. Capacity: ")}${(r.docs || []).length} / ${r.max} · ${t("ساخت در روز: ", "per day: ")}${r.daily}</div>`;
      const cards = (r.docs || []).map((d) => `<div class="jb-it" data-docid="${esc(d.id)}"><b>${d.kind === "note" ? "📝" : "📄"} ${esc(d.name)}</b><div class="ag-mut">${esc(fmt(d.created_at))} · ${esc(String(d.size))} ${t("نویسه", "chars")}</div><div class="ag-mut" style="white-space:pre-wrap">${esc(d.preview || "")}${d.size > 140 ? "…" : ""}</div><div class="jb-row"><button type="button" class="jb-b sec" data-jb="docview" data-id="${esc(d.id)}">${t("نمایش", "View")}</button><button type="button" class="jb-b sec" data-jb="docdl" data-id="${esc(d.id)}">${t("دانلود", "Download")}</button><button type="button" class="jb-b sec" data-jb="docdel" data-id="${esc(d.id)}">${t("حذف", "Delete")}</button></div></div>`).join("");
      body.innerHTML = `${head}<div id="jbMsg" class="jb-msg"></div>${cards || `<div class="jb-it"><div class="ag-mut">${t("هنوز چیزی نیست. به ایجنت بگو مثلاً «نتیجه را در یک فایل CSV بریز» یا «این را یادداشت کن».", "Nothing yet. Ask the agent e.g. \"put the result in a CSV file\" or \"note this down\".")}</div></div>`}`;
    }
    function jbSaveBlob(name, mime, text) {
      const bom = /csv/.test(mime) ? "\ufeff" : "", url = URL.createObjectURL(new Blob([bom + text], { type: mime + ";charset=utf-8" })), a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
    }
    function jbRenderAgents() {
      const body = document.getElementById("jbBody"); if (!body) return;
      const S = jbState.ag || (jbState.ag = {}), r = S.data; if (!r) return;
      const head = `<div class="pp-mut">${t("ایجنت اختصاصی یعنی یک کار روزانه با اسم و ساعت خودش. بعد از ساخت هر روز همان ساعت (به وقت تهران) خودکار اجرا می‌شود و نتیجه در «نتیجه‌ها» می‌آید. کارهای گوشی (آلارم، پیامک، تماس) را اپ اندروید روی گوشی روشن و آنلاین انجام می‌دهد.", "A dedicated agent is a daily task with its own name and time. It runs automatically every day (Tehran time) and results appear under Results. Phone steps (alarm, SMS, call) run through the Android app on a phone that is on and online.")}</div>`;
      if (r.needPlan) {
        body.innerHTML = `${head}<div class="jb-it"><b>🔒 ${t("ایجنت‌های اختصاصی فقط در پلن‌های پولی‌اند", "Dedicated agents need a paid plan")}</b><div class="ag-mut">${t("با پلن Start تا ۳ ایجنت و با Plus تا ۷ ایجنت داری. کار زمان‌بندی‌شده‌ی تکی (تب «کارها») همچنان برای همه هست.", "Start gives up to 3 agents and Plus up to 7. One-off scheduled tasks (Tasks tab) remain available to everyone.")}</div><button type="button" class="jb-b" data-jb="agbuy">${t("دیدن پلن‌ها و خرید", "See plans")}</button></div>`;
        return;
      }
      if (S.draft) { jbRenderAgDraft(head); return; }
      const cards = (r.agents || []).map((a) => {
        const tp = AGT_UI[a.template] || AGT_UI.custom, perms = (a.perms || []).map((p) => jbAgChip((r.permFa && r.permFa[p] || p).split(" (")[0])).join(" ");
        const st = a.enabled ? jbAgChip(t("فعال", "Active")) : jbAgChip(t("متوقف", "Paused"));
        const rec = (a.recent || []).map((x) => `<div class="ag-mut">• ${esc(x.atText)} ${x.status === "ok" ? "✅" : "⚠️"} ${esc(x.snippet || "")}</div>`).join("");
        return `<div class="jb-it" data-agid="${esc(a.id)}"><b>${tp.ic} ${esc(a.name)} ${st}</b>
          <div class="ag-mut">${t("هر روز ساعت", "Every day at")} ${esc(a.at)} · ${a.enabled && a.nextText ? t("اجرای بعدی: ", "Next: ") + esc(a.nextText) : ""}${a.lastRunText ? " · " + t("آخرین اجرا: ", "Last run: ") + esc(a.lastRunText) : ""}</div>
          <div class="ag-mut" style="white-space:pre-wrap">${esc(a.task || "")}</div>
          <div style="margin-top:4px">${perms}</div>
          ${a.waiting ? `<div class="jb-msg bad" style="margin-top:6px">${t("منتظر تأیید توست: " + a.waiting + " مورد. در تب «کارها» ← «منتظر تأیید».", a.waiting + " item(s) wait for your approval: Tasks tab → Waiting for approval.")}</div>` : ""}
          ${a.lastError && a.enabled ? `<div class="ag-mut">⚠️ ${esc(a.lastError)}</div>` : ""}
          ${rec}
          <label class="jb-lb" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-jb="agauto" data-id="${esc(a.id)}" ${a.auto ? "checked" : ""}> ${t("کاملاً خودکار (پیامک/تماس بدون پرسیدن)", "Fully automatic (SMS/calls without asking)")}</label>
          <div class="ag-mut">${a.auto ? (a.autoActive ? t("فعال است.", "Active.") : t("روشن شد؛ ولی تا " + r.warmRuns + " اجرای موفق همچنان تأیید می‌خواهد.", "On, but approval is still required until " + r.warmRuns + " successful runs.")) : t("خاموش: هر پیامک/تماس قبل از اجرا تأیید تو را می‌خواهد.", "Off: every SMS/call asks for your approval first.")}</div>
          <div class="jb-row" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><input class="jb-f" style="flex:1;min-width:110px" data-agname value="${esc(a.name)}" maxlength="40"><input class="jb-f" type="time" style="width:110px" data-agat value="${esc(a.at)}"><button type="button" class="jb-b sec" data-jb="agedit" data-id="${esc(a.id)}">${t("ذخیره", "Save")}</button></div>
          <div class="jb-row" style="display:flex;gap:6px;flex-wrap:wrap">${a.enabled ? `<button type="button" class="jb-b sec" data-jb="agpause" data-id="${esc(a.id)}">⏹ ${t("توقف فوری", "Stop now")}</button><button type="button" class="jb-b sec" data-jb="agrun" data-id="${esc(a.jobId)}">▶ ${t("اجرا همین الان", "Run now")}</button>` : `<button type="button" class="jb-b" data-jb="agresume" data-id="${esc(a.id)}">▶ ${t("ادامه", "Resume")}</button>`}<button type="button" class="jb-b sec" data-jb="agdel" data-id="${esc(a.id)}">🗑 ${t("حذف", "Delete")}</button></div></div>`;
      }).join("");
      const can = (r.count || 0) < (r.max || 0);
      body.innerHTML = `${head}<div class="ag-mut" style="margin-top:6px">${t("سطح تو: ", "Your tier: ")}${esc(r.tierLabel || "")} · ${num(r.count || 0)}/${num(r.max || 0)} ${t("ایجنت", "agents")}</div>${cards || `<div class="jb-it ag-mut">${t("هنوز ایجنتی نساخته‌ای.", "No agents yet.")}</div>`}
        ${can ? `<button type="button" class="jb-b" data-jb="agnew">＋ ${t("ساخت ایجنت جدید", "New agent")}</button>` : `<div class="jb-it ag-mut">${t("به سقف ایجنت‌های این سطح رسیده‌ای" + (r.tier === "plus" ? "." : "؛ یکی را حذف کن یا Plus بگیر."), "You reached this tier's agent limit" + (r.tier === "plus" ? "." : "; delete one or get Plus."))}</div>`}<div id="jbMsg" class="jb-msg"></div>`;
    }
    function jbAgFieldHtml(f, v) {
      const [k, fa, en, ty, ph] = f, val = esc(v == null ? "" : v), id = "agf_" + k;
      if (ty === "area") return `<label class="jb-lb">${t(fa, en)}</label><textarea class="jb-f" id="${id}" placeholder="${esc(ph)}">${val}</textarea>`;
      if (ty === "when") return `<label class="jb-lb">${t(fa, en)}</label><select class="jb-f" id="${id}"><option value="today" ${v !== "tomorrow" ? "selected" : ""}>${t("همان روزِ اجرا", "Same day")}</option><option value="tomorrow" ${v === "tomorrow" ? "selected" : ""}>${t("فردا", "Tomorrow")}</option></select>`;
      return `<label class="jb-lb">${t(fa, en)}</label><input class="jb-f" id="${id}" type="${ty === "time" ? "time" : "text"}" placeholder="${esc(ph)}" value="${val}">`;
    }
    function jbRenderAgDraft(head) {
      const body = document.getElementById("jbBody"), S = jbState.ag, d = S.draft; if (!body) return;
      if (!d.tpl) {
        body.innerHTML = `${head}<button type="button" class="jb-b sec" data-jb="agcancelnew">${t("← برگشت", "← Back")}</button><b style="display:block;margin-top:10px">${t("یک قالب انتخاب کن یا کار دلخواه بنویس", "Pick a template or write a custom task")}</b>` + (jbStoreNoPhone() ? `<div class="jb-it ag-mut">${t("در این نسخه‌ی اپ، کارهای مخصوص گوشی (آلارم، پیامک) در دسترس نیستند؛ آن‌ها فقط در نسخه‌ی سایت Suvreno کار می‌کنند. بقیه‌ی قالب‌ها کامل کار می‌کنند.", "In this store version, phone-only tasks (alarm, SMS) are not available; they work only in the Suvreno site version. All other templates work fully.")}</div>` : "") + Object.keys(AGT_UI).filter((k) => !(jbStoreNoPhone() && JB_PHONE_TPL.indexOf(k) >= 0)).map((k) => { const x = AGT_UI[k]; return `<div class="jb-it"><b>${x.ic} ${t(x.fa, x.en)}</b><div class="ag-mut">${t(x.d, x.de)}</div><button type="button" class="jb-b sec" data-jb="agtpl" data-id="${k}">${t("انتخاب", "Choose")}</button></div>`; }).join("");
        return;
      }
      const x = AGT_UI[d.tpl];
      if (d.preview) {
        const p = d.preview, steps = (p.steps || []).map((s) => `<div class="ag-mut">• ${esc(s.t)}${s.city ? " — " + esc(s.city) : ""}${s.query ? " — " + esc(s.query) : ""}${s.name || s.number ? " → " + esc(s.name || s.number) : ""}${s.body ? ": «" + esc(s.body) + "»" : ""}${s.hour != null ? " " + String(s.hour).padStart(2, "0") + ":" + String(s.minute).padStart(2, "0") : ""}${s.if ? " (" + (s.if === "rain" ? t("فقط اگر بارانی بود", "only if rainy") : t("فقط اگر بارانی نبود", "only if dry")) + ")" : ""}</div>`).join("");
        const perms = (p.needs || []).map((k, i) => `<label class="jb-lb" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-jb="agperm" data-agperm="${esc(k)}"> ${esc((p.permsFa || [])[i] || k)}</label>`).join("");
        body.innerHTML = `${head}<button type="button" class="jb-b sec" data-jb="agback2">${t("← ویرایش", "← Edit")}</button>
          <div class="jb-it"><b>${x.ic} ${esc(p.name)} — ${t("هر روز ساعت", "daily at")} ${esc(p.at)}</b><div class="ag-mut" style="white-space:pre-wrap">${esc(p.task)}</div>${steps}<div class="ag-mut">${t("اولین اجرا: ", "First run: ")}${esc(p.firstText)}</div></div>
          <div class="jb-it"><label class="jb-lb">${t("اسم ایجنت", "Agent name")}</label><input class="jb-f" id="agf_name" maxlength="40" value="${esc(d.name)}"></div>
          <div class="jb-it"><b>${t("دسترسی‌هایی که این ایجنت می‌گیرد", "Permissions this agent gets")}</b>${perms || `<div class="ag-mut">${t("دسترسی ویژه‌ای لازم ندارد.", "No special permission needed.")}</div>`}<div class="ag-mut">${t("فقط همین‌ها؛ هر مرحله‌ی بیرون از این فهرست هنگام اجرا رد می‌شود. پیامک و تماس تا " + p.warmRuns + " اجرای موفقِ اول (و بعدش هم اگر خودکارش نکنی) هر بار تأیید تو را می‌خواهند.", "Only these; any step outside this list is refused at run time. SMS and calls ask for your approval for the first " + p.warmRuns + " successful runs (and afterwards too unless you make it automatic).")}</div></div>
          <button type="button" class="jb-b" data-jb="agcreate" ${(p.needs || []).length ? "disabled" : ""} id="agMake">${t("تأیید دسترسی‌ها و ساخت ایجنت", "Approve and create agent")}</button><div id="jbMsg" class="jb-msg"></div>`;
        return;
      }
      const fields = x.f.map((f) => jbAgFieldHtml(f, d.fields && d.fields[f[0]])).join("");
      body.innerHTML = `${head}<button type="button" class="jb-b sec" data-jb="agback1">${t("← قالب‌ها", "← Templates")}</button><div class="jb-it"><b>${x.ic} ${t(x.fa, x.en)}</b><div class="ag-mut">${t(x.d, x.de)}</div>
        <label class="jb-lb">${t("اسم ایجنت", "Agent name")}</label><input class="jb-f" id="agf_name" maxlength="40" value="${esc(d.name || t(x.fa, x.en))}">
        ${fields}
        <label class="jb-lb">${t("ساعت اجرای روزانه (وقت تهران)", "Daily run time (Tehran)")}</label><input class="jb-f" id="agf_at" type="time" value="${esc(d.at || x.at)}">
        <button type="button" class="jb-b" data-jb="agpreview">${t("پیش‌نمایش", "Preview")}</button></div><div id="jbMsg" class="jb-msg"></div>`;
    }
    function jbAgCollect() {
      const d = jbState.ag.draft, x = AGT_UI[d.tpl], g = (k, prev) => { const e = document.getElementById("agf_" + k); return String((e ? e.value : prev) || "").trim(); }, f = {};
      x.f.forEach((q) => { f[q[0]] = g(q[0], (d.fields || {})[q[0]]); });
      d.fields = f; d.name = g("name", d.name); d.at = g("at", d.at);
      return { template: d.tpl, name: d.name, at: d.at, fields: f, task: d.tpl === "custom" ? f.task : undefined, plan: d.plan };
    }
    function jbToolUseBox(L) {
      const lm = (L && L.limits) || {}, u = lm.toolUse || {};
      if (!lm.smsDaily) return "";
      const row = (ic, fa, en, used, cap) => `<span style="white-space:nowrap">${ic} ${t(fa, en)} ${num(Number(used) || 0)}/${num(cap)}</span>`;
      const cr = lm.searchCredits ? t(" · هر جستجو " + num(lm.searchCredits) + " اعتبار (فقط پلن پولی)", " · each search costs " + num(lm.searchCredits) + " credits (paid plans)") : "";
      return `<div class="jb-it"><b>${t("سقف امروزِ ابزارها", "Today's tool limits")}</b><div class="ag-mut" style="display:flex;gap:12px;flex-wrap:wrap;margin-top:4px">${row("💬", "پیامک", "SMS", u.sms, lm.smsDaily)}${row("📞", "تماس", "Calls", u.call, lm.callDaily)}${row("🔎", "جستجو", "Searches", u.search, lm.searchDaily)}${lm.readDaily ? row("📄", "خواندن صفحه", "Page reads", u.read, lm.readDaily) : ""}</div><div class="ag-mut">${t("هر کار حداکثر " + num(lm.searchRun || 1) + " جستجو دارد. هوا، آلارم، تایمر، یادآور، تقویم و محاسبه سقف روزانه ندارند. این سقف‌ها بین ایجنت گوشی و کارهای زمان‌بندی‌شده مشترک است" + cr + ".", "Each task may use up to " + num(lm.searchRun || 1) + " search(es). Weather, alarms, timers, reminders, calendar events and calculations have no daily limit. Limits are shared by the phone agent and scheduled tasks" + cr + ".")}</div></div>`;
    }
    function jbAutoBox(L) {
      return `<label class="jb-lb" style="display:flex;gap:8px;align-items:flex-start;margin-top:10px"><input type="checkbox" id="jbAuto" style="margin-top:3px"${L && L.autoJobs ? " checked" : ""}> <span>${t("اجرای خودکار همه‌ی کارها: پیامک و تماسِ کارهای زمان‌بندی‌شده بدون پرسیدن دوباره اجرا شود (روشن = فقط به مسئولیت خودت؛ خاموش = هر پیامک/تماس اول از تو تأیید می‌گیرد)", "Auto-run all tasks: send scheduled SMS/calls without asking again (on = your responsibility; off = each SMS/call asks you first)")}</span></label>`;
    }
    function jbRenderJobs() {
      if (jbState.bgOpen) return jbRenderBg();
      const L = jbState.list || {}, q = L.quota || {}, body = document.getElementById("jbBody"), p = jbState.prop || {};
      const per = q.per === "week" ? t("این هفته", "this week") : t("امروز", "today");
      const rows = (L.jobs || []).map((j) => {
        const st = JB_ST[j.status] || [j.status, j.status, ""], k = JB_KIND[j.kind] || JB_KIND.research;
        return `<div class="jb-it"><b>${esc(j.title || j.task)}<span class="jb-bd ${st[2]}">${t(st[0], st[1])}</span></b><div class="ag-mut">${t(k[0], k[1])} · ${t("زمان", "Time")}: ${esc(j.runAtText)}${j.repeat ? " · " + (j.repeat === "daily" ? t("هر روز", "daily") : t("هر هفته", "weekly")) : ""}${j.publish_mode === "auto" ? " · " + t("انتشار مستقیم", "direct publish") : (j.publish_mode === "ask" ? " · " + t("پیش‌نویس", "draft") : "")}${j.last_error && j.status !== "done" ? "<br>" + esc(j.last_error) : ""}</div>${["scheduled", "running", "device_wait", "claimed"].includes(j.status) ? `<div class="ag-actions">${j.status === "device_wait" || j.status === "claimed" ? `<button type="button" class="jb-b" data-jb="devrun" data-id="${esc(j.id)}">${t("اجرا روی این دستگاه", "Run on this device")}</button>` : ""}${j.status === "scheduled" ? `<button type="button" class="jb-b sec" data-jb="run" data-id="${esc(j.id)}">${t("اجرا همین حالا", "Run now")}</button>` : ""}<button type="button" class="jb-b sec" data-jb="cancel" data-id="${esc(j.id)}">${t("لغو", "Cancel")}</button></div>` : ""}</div>`;
      }).join("") || `<div class="ag-mut" style="margin-top:12px">${t("هنوز کاری ثبت نکرده‌ای.", "No tasks yet.")}</div>`;
      body.innerHTML = `${jbDevNote(L)}${jbConfirmBox(L)}${jbBgBox()}${jbToolUseBox(L)}${jbAutoBox(L)}<label class="jb-lb">${t("کار را به زبان خودت بنویس", "Describe the task in your own words")}</label>
        <textarea class="jb-f" id="jbText" maxlength="700" placeholder="${esc(t("مثلاً: فردا ساعت ۱۰ شب از چند منبع خبری درباره‌ی … یک مقاله‌ی خلاصه‌ی منبع‌دار آماده کن", "e.g. Tomorrow at 10pm, summarize the news about … into a sourced article"))}"></textarea>
        <button type="button" class="jb-b sec" data-jb="parse">${t("بفهم و فرم را پر کن", "Understand & fill the form")}</button>
        ${jbChainBox(p)}<label class="jb-lb">${t("کار", "Task")}</label><textarea class="jb-f" id="jbTask" maxlength="800">${esc(p.task || "")}</textarea>
        <div class="jb-row"><div><label class="jb-lb">${t("تاریخ (به وقت تهران)", "Date (Tehran time)")}</label><input class="jb-f" id="jbDate" dir="ltr" type="date" value="${esc(p.date || "")}"></div><div><label class="jb-lb">${t("ساعت", "Time")}</label><input class="jb-f" id="jbTime" dir="ltr" type="time" value="${esc(p.time || "")}"></div></div>
        <label class="jb-lb">${t("تکرار", "Repeat")}</label><select class="jb-f" id="jbRep"><option value="">${t("فقط یک بار", "Once")}</option><option value="daily"${p.repeat === "daily" ? " selected" : ""}>${t("هر روز (پلن پولی)", "Daily (paid)")}</option><option value="weekly"${p.repeat === "weekly" ? " selected" : ""}>${t("هر هفته (پلن پولی)", "Weekly (paid)")}</option></select>
        <label class="jb-lb">${t("آدرس منبع‌ها (هر خط یک آدرس https؛ اختیاری، تا " + num((L.limits || {}).urls || 3) + " تا)", "Source URLs (one https URL per line, optional, up to " + ((L.limits || {}).urls || 3) + ")")}</label><textarea class="jb-f" id="jbUrls" dir="ltr" style="min-height:56px" placeholder="https://…">${esc((p.urls || []).join("\n"))}</textarea>
        <div class="ag-mut">${t("اگر آدرسی ندهی و جست‌وجوی وب سرور فعال باشد، خودش منبع پیدا می‌کند. کارهای نیازمند ورود به پنل: یا پنل را با API وصل کن و پایین انتخاب کن، یا بدون آن روی دستگاه خودت (افزونه‌ی Chrome/اپ) اجرا می‌شوند.", "If you give no URLs, web search is used when enabled. Tasks that need a panel login either use a connected panel API (select it below) or run on your own device.")}</div>
        ${(L.apiLinks || []).length ? `<label class="jb-lb">${t("خواندن از API پنل (فقط‌خواندنی، ابری)", "Read from a panel API (read-only, cloud)")}</label><select class="jb-f" id="jbApi"><option value="">${t("نه، از منابع وب/جست‌وجو", "No, use web sources")}</option>${(L.apiLinks || []).map((a) => `<option value="${esc(a.id)}" data-paths="${esc((a.paths || []).join(" | "))}">${esc(a.name)}</option>`).join("")}</select>
        <textarea class="jb-f" id="jbApiPaths" dir="ltr" style="min-height:48px" placeholder="${esc(t("مسیرهای API (اختیاری؛ هر خط یکی؛ خالی = همه‌ی مسیرهای مجاز)", "API paths (optional, one per line; empty = all allowed paths)"))}"></textarea><div class="ag-mut" id="jbApiHint"></div>` : `<div class="ag-mut">${t("پنلت API دارد؟ در تب «API پنل‌ها» وصلش کن تا سر ساعت بدون نیاز به روشن بودن دستگاهت خوانده شود.", "Does your panel have an API? Connect it in the Panel APIs tab so it is read on schedule without your device.")}</div>`}
        <label class="jb-lb">${t("انتشار در سایت من", "Publish to my site")}</label><select class="jb-f" id="jbPub"><option value="">${t("فقط برای خودم بفرست (منتشر نشود)", "Just send it to me (no publishing)")}</option><option value="ask"${p.publish === true ? " selected" : ""}>${t("پیش‌نویس بساز؛ خودم تصمیم می‌گیرم منتشر شود", "Make a draft; I decide whether to publish")}</option><option value="auto">${t("خودت مستقیم در سایتم منتشر کن", "Publish directly to my site")}</option></select>
        <div class="ag-mut">${t("انتشار فقط با سایت وصل‌شده (تب «سایت من») ممکن است. اگر «مستقیم» را انتخاب کنی، Suvreno بعد از ساخت متن خودش و بدون پرسیدن دوباره در سایتت منتشرش می‌کند.", "Publishing needs a connected site (\"My site\" tab). If you choose direct, Suvreno publishes it by itself right after writing, without asking again.")}</div>
        <label class="jb-lb" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="jbMail" checked> ${t("نتیجه به ایمیلم هم فرستاده شود (فقط اگر ایمیلت تأیید شده)", "Also email me the result (only if your email is verified)")}</label>
        <button type="button" class="jb-b" data-jb="create">${t("ثبت کار", "Schedule")}</button>
        <div id="jbMsg" class="jb-msg">${p.needsDevice ? t("این کار به‌نظر نیاز به ورود به پنل/حساب دارد: اگر پنلت API دارد پایین انتخابش کن؛ وگرنه سر ساعت روی دستگاه خودت (افزونه/اپ) اجرا می‌شود.", "This looks like it needs a login: pick a panel API below if you have one; otherwise it runs on your own device.") : ""}</div>
        <div class="ag-mut" style="margin-top:12px">${t("سطح تو: ", "Your plan: ")}<b style="display:inline">${esc(L.tierLabel || "")}</b> · ${t("ثبت کار " + per + ": " + num(q.made || 0) + " از " + num(q.createCap || 0) + " · کار فعال: " + num(q.active || 0) + " از " + num(q.activeCap || 0), "Created " + per + ": " + (q.made || 0) + "/" + (q.createCap || 0) + " · active: " + (q.active || 0) + "/" + (q.activeCap || 0))}${L.nowText ? "<br>" + t("ساعت الان (تهران): ", "Now (Tehran): ") + esc(L.nowText) : ""}</div>
        ${rows}`;
      const au = document.getElementById("jbAuto");
      if (au) au.onchange = async () => {
        const want = au.checked; au.disabled = true;
        if (want && !confirm(t("با روشن‌کردن این گزینه، پیامک و تماسِ کارهای زمان‌بندی‌شده بدون پرسیدن دوباره اجرا می‌شوند. مطمئنی؟", "With this on, scheduled SMS/calls run without asking again. Are you sure?"))) { au.checked = false; au.disabled = false; return; }
        try { const r = await plusCall({ mode: "phone-prefs", autoJobs: want }, 12000); if (r && r.ok) { au.checked = !!r.autoJobs; if (jbState.list) jbState.list.autoJobs = !!r.autoJobs; jbMsg(t("ذخیره شد ✅", "Saved ✅"), "ok"); } else { au.checked = !want; jbMsg((r && r.message) || t("ذخیره نشد.", "Not saved."), "bad"); } }
        catch { au.checked = !want; jbMsg(t("ذخیره نشد.", "Not saved."), "bad"); }
        au.disabled = false;
      };
      const sel = document.getElementById("jbApi");
      if (sel) { const sync = () => { const o = sel.options[sel.selectedIndex], h = document.getElementById("jbApiHint"); if (h) h.textContent = o && o.value ? t("مسیرهای مجاز: ", "Allowed paths: ") + (o.getAttribute("data-paths") || "") : ""; }; sel.addEventListener("change", sync); sync(); }
    }
    function jbRenderRes() {
      const L = jbState.list || {}, body = document.getElementById("jbBody"), v = jbState.view;
      if (v) {
        body.innerHTML = `<button type="button" class="jb-b sec" data-jb="back">${t("← برگشت", "← Back")}</button><div class="jb-it"><b>${esc(v.title || "")}</b><div class="ag-mut">${esc(v.atText || "")}</div></div><div class="jb-view" id="jbView">${esc(v.body || "")}</div><button type="button" class="jb-b" data-jb="copy">${t("کپی متن", "Copy text")}</button>${jbPubBox(v)}<div id="jbMsg" class="jb-msg"></div>`;
        return;
      }
      body.innerHTML = (L.results || []).map((r) => `<div class="jb-it"><b>${esc(r.title || "")}<span class="jb-bd ${r.status === "ok" ? "ok" : "bad"}">${r.status === "ok" ? t("آماده", "Ready") : t("ناموفق", "Failed")}</span>${r.is_read ? "" : `<span class="jb-bd">${t("جدید", "new")}</span>`}${r.publish_state === "published" ? `<span class="jb-bd ok">${t("منتشر شد", "published")}</span>` : (r.publish_state === "draft" ? `<span class="jb-bd">${t("پیش‌نویس در سایت", "draft on site")}</span>` : "")}</b><div class="ag-mut">${esc(r.atText)}<br>${esc(String(r.snippet || "").replace(/\s+/g, " "))}…</div><div class="ag-actions"><button type="button" class="jb-b sec" data-jb="open" data-id="${esc(r.id)}">${t("باز کردن", "Open")}</button></div></div>`).join("")
        || `<div class="ag-mut" style="margin-top:12px">${t("هنوز نتیجه‌ای نیست؛ بعد از اجرای اولین کار اینجا می‌آید.", "No results yet.")}</div>`;
    }
    function jbPubBox(v) {
      if (!v || v.status !== "ok") return "";
      if (v.publish_state === "published") return `<div class="jb-it"><b>${t("منتشر شد ✅", "Published ✅")}</b>${v.publish_url ? `<a href="${esc(v.publish_url)}" target="_blank" rel="noopener">${esc(v.publish_url)}</a>` : ""}</div>`;
      if (!(jbState.list && jbState.list.siteLinked)) return `<div class="ag-mut" style="margin-top:10px">${t("برای انتشار خودکار، اول در تب «سایت من» مقصد انتشار (وردپرس، Ghost، وبهوک یا کانال تلگرام) را وصل کن؛ یا متن را کپی کن و خودت منتشر کن.", "To publish automatically, connect a destination (WordPress, Ghost, webhook or Telegram channel) in the \"My site\" tab, or copy the text and publish it yourself.")}</div>`;
      const tg = (jbState.list.siteType || "") === "telegram";
      return `<div class="ag-actions"><button type="button" class="jb-b" data-jb="pub" data-st="publish" data-id="${esc(v.id)}">${tg ? t("ارسال به کانال تلگرام", "Send to Telegram channel") : t("انتشار در سایت", "Publish to site")}</button>${tg ? "" : `<button type="button" class="jb-b sec" data-jb="pub" data-st="draft" data-id="${esc(v.id)}">${t("ذخیره‌ی پیش‌نویس در سایت", "Save draft on site")}</button>`}</div>${v.publish_state === "draft" && v.publish_url ? `<div class="ag-mut">${t("پیش‌نویس در سایت هست: ", "Draft on site: ")}${esc(v.publish_url)}</div>` : ""}`;
    }
    function jbRenderApi(r) {
      const b = document.getElementById("jbBody"), ed = jbState.apiEdit, links = r.links || [], lim = r.limits || {};
      const AT = { bearer: ["Bearer (توکن)", "Bearer token"], header: ["هدر دلخواه (مثل X-API-Key)", "Custom header (e.g. X-API-Key)"], basic: ["نام کاربری و رمز (Basic)", "Username & password (Basic)"] };
      const cards = links.map((a) => `<div class="jb-it"><b>${esc(a.name)}<span class="jb-bd ok">${t("وصل است", "Connected")}</span></b><div class="ag-mut" dir="ltr" style="text-align:left">${esc(a.base_url)}<br>${esc((a.paths || []).join("  ·  "))}</div><div class="ag-mut">${t("آخرین بررسی: ", "Last checked: ")}${esc(a.verifiedText || "")}</div><div class="ag-actions"><button type="button" class="jb-b sec" data-jb="atest" data-id="${esc(a.id)}">${t("تست اتصال", "Test")}</button><button type="button" class="jb-b sec" data-jb="aedit" data-id="${esc(a.id)}">${t("ویرایش", "Edit")}</button><button type="button" class="jb-b sec" data-jb="adel" data-id="${esc(a.id)}">${t("حذف", "Delete")}</button></div></div>`).join("");
      const canAdd = ed || links.length < (lim.links || 1);
      const form = canAdd ? `<label class="jb-lb">${t("نام اتصال", "Connection name")}</label><input class="jb-f" id="jbApiName" maxlength="40" placeholder="${esc(t("مثلاً پنل فروشگاه", "e.g. Shop panel"))}" value="${esc(ed ? ed.name : "")}">
        <label class="jb-lb">${t("آدرس پایه‌ی API", "API base URL")}</label><input class="jb-f" id="jbApiUrl" dir="ltr" placeholder="https://panel.example.com" value="${esc(ed ? ed.base_url : "")}">
        <label class="jb-lb">${t("روش احراز هویت", "Authentication")}</label><select class="jb-f" id="jbApiAuth">${Object.keys(AT).map((k) => `<option value="${k}"${ed && ed.auth_type === k ? " selected" : ""}>${t(AT[k][0], AT[k][1])}</option>`).join("")}</select>
        <div id="jbApiHdrBox"><label class="jb-lb">${t("نام هدر", "Header name")}</label><input class="jb-f" id="jbApiHdr" dir="ltr" placeholder="X-API-Key" value="${esc(ed ? ed.header_name : "")}"></div>
        <div id="jbApiUserBox"><label class="jb-lb">${t("نام کاربری", "Username")}</label><input class="jb-f" id="jbApiUser" dir="ltr" autocomplete="off" value="${esc(ed ? ed.username : "")}"></div>
        <label class="jb-lb">${t("کلید / توکن / رمز API", "API key / token / password")}</label><input class="jb-f" id="jbApiSecret" dir="ltr" type="password" autocomplete="new-password" placeholder="${esc(ed ? t("برای نگه‌داشتن کلید قبلی خالی بگذار", "Leave empty to keep the current key") : "")}">
        <label class="jb-lb">${t("مسیرهای مجاز (هر خط یکی، فقط خواندن)", "Allowed paths (one per line, read-only)")}</label><textarea class="jb-f" id="jbApiPathsDef" dir="ltr" style="min-height:70px" placeholder="/api/stats&#10;/api/orders?status=new">${esc(ed ? (ed.paths || []).join("\n") : "")}</textarea>
        <div class="ag-actions"><button type="button" class="jb-b" data-jb="asave"${ed ? ` data-id="${esc(ed.id)}"` : ""}>${t(ed ? "ذخیره و تست" : "اتصال و تست", ed ? "Save & test" : "Connect & test")}</button>${ed ? `<button type="button" class="jb-b sec" data-jb="anew">${t("انصراف", "Cancel")}</button>` : ""}</div>` : `<div class="ag-mut">${t("به سقف اتصال‌های این سطح (" + num(lim.links || 1) + ") رسیده‌ای؛ یکی را حذف کن یا پلن بالاتر بگیر.", "You reached the connection limit for your plan (" + (lim.links || 1) + ").")}</div>`;
      b.innerHTML = `<div class="ag-mut">${t("اگر پنل یا سایتت API دارد، Suvreno می‌تواند سر ساعتی که تعیین می‌کنی (حتی وقتی دستگاهت خاموش است) داده‌اش را بخواند، خلاصه کند و به تو بدهد. فقط درخواست خواندن (GET) و فقط از مسیرهایی که خودت اینجا می‌نویسی ارسال می‌شود؛ چیزی تغییر یا حذف نمی‌شود. برای امنیت، کلیدی بساز که فقط دسترسی «خواندن» داشته باشد، نه مدیر کل. کلید رمزنگاری می‌شود و هر وقت خواستی حذفش کن. ایمیل، شماره‌ی تلفن، کارت و فیلدهای شبیه رمز/توکن پیش از رسیدن به مدل پنهان می‌شوند.", "If your panel or site has an API, Suvreno can read it on schedule (even when your device is off), summarize it and send it to you. Only read requests (GET) to the paths you list are sent; nothing is changed or deleted. Create a read-only key, not a full admin key. The key is stored encrypted; delete it any time. Emails, phone numbers, cards and secret-like fields are masked before reaching the model.")}</div>
        ${r.ready ? "" : `<div class="jb-msg bad">${t("این بخش هنوز روی سرور راه‌اندازی نشده؛ به پشتیبانی خبر بده.", "This is not set up on the server yet.")}</div>`}
        ${cards}${form}<div id="jbMsg" class="jb-msg"></div><div id="jbApiOut" class="ag-mut" dir="ltr" style="text-align:left;white-space:pre-wrap"></div>`;
      const sel = document.getElementById("jbApiAuth");
      if (sel) { const sync = () => { const v = sel.value, h = document.getElementById("jbApiHdrBox"), u = document.getElementById("jbApiUserBox"); if (h) h.style.display = v === "header" ? "" : "none"; if (u) u.style.display = v === "basic" ? "" : "none"; }; sel.addEventListener("change", sync); sync(); }
    }
    function jbRenderSite(r) {
      jbState.siteR = r;
      const s0 = r.site, b = document.getElementById("jbBody");
      const TY = { wordpress: ["وردپرس", "WordPress"], ghost: ["Ghost", "Ghost"], webhook: ["وبهوک / API عمومی (هر سایت)", "Webhook / generic API"], telegram: ["کانال تلگرام", "Telegram channel"], none: ["فقط تحویل متن (کپی دستی)", "Text only (copy manually)"] };
      const ty = jbState.siteType || (s0 ? s0.type : "") || "wordpress", same = !!s0 && s0.type === ty;
      const lb = (fa, en) => `<label class="jb-lb">${t(fa, en)}</label>`;
      const inp = (id, ph, val, pw) => `<input class="jb-f" id="${id}" dir="ltr" ${pw ? 'type="password" autocomplete="new-password"' : 'autocomplete="off"'} placeholder="${esc(ph || "")}" value="${esc(val || "")}">`;
      let fields = "", help = "";
      if (ty === "wordpress") {
        fields = lb("آدرس سایت وردپرس", "WordPress site URL") + inp("jbSiteUrl", "https://example.com", same ? s0.base_url : "") + lb("نام کاربری وردپرس", "WordPress username") + inp("jbSiteUser", "", same ? s0.username : "") + lb("رمز برنامه (Application Password)", "Application Password") + inp("jbSitePass", "xxxx xxxx xxxx xxxx xxxx xxxx", "", true);
        help = t("وردپرس ← کاربران ← پروفایل ← پایین صفحه «Application Passwords» ← یک نام (مثلاً Suvreno) بنویس ← «Add New Application Password» ← رمز نمایش‌داده‌شده را همین‌جا بچسبان. رمز اصلی حسابت را هرگز اینجا نگذار. اگر این بخش را نمی‌بینی، سایتت باید HTTPS داشته باشد و افزونه‌ی امنیتی‌ات نباید REST API را ببندد.", "WordPress → Users → Profile → Application Passwords → name it → Add New → paste the password here. Never use your main password. Requires HTTPS and an unblocked REST API.");
      } else if (ty === "ghost") {
        fields = lb("آدرس سایت Ghost", "Ghost site URL") + inp("jbSiteUrl", "https://blog.example.com", same ? s0.base_url : "") + lb("کلید Admin API", "Admin API key") + inp("jbSitePass", "id:secret", "", true);
        help = t("در Ghost: Settings ← Integrations ← Add custom integration ← یک نام (مثلاً Suvreno) ← مقدار «Admin API Key» را کپی و اینجا بچسبان (شبیه id:secret). آدرس سایت همان آدرس عمومی سایت Ghost است.", "In Ghost: Settings → Integrations → Add custom integration → copy the Admin API Key (id:secret) here.");
      } else if (ty === "webhook") {
        fields = lb("آدرس وبهوک (https)", "Webhook URL (https)") + inp("jbSiteUrl", "https://example.com/hook", "") + lb("توکن (اختیاری)", "Token (optional)") + inp("jbSitePass", "", "", true);
        help = t("Suvreno هر مقاله را با POST و JSON به این آدرس می‌فرستد: event=suvreno.article و id و title و status (publish/draft) و markdown و html. اگر توکن بدهی در هدرهای Authorization: Bearer و X-Suvreno-Token می‌رود. موقع اتصال یک پیام آزمایشی (event=suvreno.ping) فرستاده می‌شود؛ گیرنده می‌تواند نادیده‌اش بگیرد. با Zapier، Make، n8n یا یک آدرس ساده‌ی خودت روی هر سایتی کار می‌کند. آدرس و توکن رمزنگاری می‌شوند.", "Suvreno POSTs each article as JSON (event=suvreno.article, id, title, status, markdown, html). A token, if given, is sent as Authorization: Bearer and X-Suvreno-Token. A test ping (event=suvreno.ping) is sent when connecting. Works with Zapier, Make, n8n or your own endpoint. URL and token are stored encrypted.");
      } else if (ty === "telegram") {
        fields = lb("کانال (مثل @mychannel)", "Channel (like @mychannel)") + inp("jbSiteUser", "@mychannel", same ? s0.username : "") + lb("توکن بات تلگرام", "Telegram bot token") + inp("jbSitePass", "123456789:ABC...", "", true);
        help = t("۱) در تلگرام با @BotFather یک بات بساز و توکنش را کپی کن. ۲) بات را به کانالت اضافه کن و ادمین کن (با اجازه‌ی ارسال پیام). ۳) نام کانال را مثل @mychannel بنویس. تلگرام پیش‌نویس ندارد؛ مقاله مستقیم در کانال ارسال می‌شود و اگر طولانی باشد در چند پیام می‌آید.", "1) Create a bot with @BotFather and copy its token. 2) Add the bot to your channel as admin with permission to post. 3) Enter the channel like @mychannel. Telegram has no drafts; articles are posted directly (split into several messages if long).");
      } else {
        help = t("بدون اتصال، نتیجه فقط در تب «نتیجه‌ها» (و اعلان/ایمیل) می‌آید و خودت متن را کپی و منتشر می‌کنی. اگر الان به جایی وصلی و می‌خواهی قطع شود، دکمه‌ی «قطع اتصال» را بزن.", "Without a connection the result stays in the Results tab (and notification/email) and you copy and publish it yourself. Use Disconnect to remove an existing connection.");
      }
      const btns = `<div class="ag-actions">${ty !== "none" ? `<button type="button" class="jb-b" data-jb="ssave">${t(same ? "به‌روزرسانی اتصال" : "اتصال", same ? "Update" : "Connect")}</button>` : ""}${s0 ? `<button type="button" class="jb-b sec" data-jb="sclear">${t("قطع اتصال", "Disconnect")}</button>` : ""}</div>`;
      const sub = s0 ? (s0.type === "telegram" ? s0.username : s0.type === "ghost" || s0.type === "webhook" ? s0.base_url : s0.base_url + " · " + s0.username) : "";
      b.innerHTML = `<div class="ag-mut">${t("مقصدی که مقاله‌ها در آن منتشر می‌شود را انتخاب کن. رمز، کلید و توکن رمزنگاری می‌شوند، فقط برای انتشار مطلب‌هایی که خودت سفارش دادی استفاده می‌شوند و هر وقت خواستی قطعشان می‌کنی. اگر انتشار انجام نشود، متن در تب «نتیجه‌ها» می‌ماند و خبر می‌گیری.", "Choose where articles are published. Secrets are stored encrypted, used only for content you ordered, and you can disconnect any time. If publishing fails, the text stays in Results and you are notified.")}</div>
        ${r.ready ? "" : `<div class="jb-msg bad">${t("اتصال سایت هنوز روی سرور راه‌اندازی نشده؛ به پشتیبانی خبر بده.", "Site connection is not set up on the server yet.")}</div>`}
        ${s0 ? `<div class="jb-it"><b>${esc(s0.site_name || s0.base_url)}<span class="jb-bd ok">${t("وصل است", "Connected")}</span></b><div class="ag-mut">${t(TY[s0.type] ? TY[s0.type][0] : s0.type, TY[s0.type] ? TY[s0.type][1] : s0.type)} · ${esc(sub)}${s0.type === "wordpress" && !s0.can_publish ? "<br>" + t("این کاربر فقط پیش‌نویس می‌سازد؛ برای انتشار مستقیم نقش «نویسنده» یا بالاتر لازم است.", "This user can only create drafts.") : ""}</div></div>` : ""}
        ${lb("نوع مقصد", "Destination type")}<select class="jb-f" id="jbSiteType">${Object.keys(TY).map((k) => `<option value="${k}"${k === ty ? " selected" : ""}>${t(TY[k][0], TY[k][1])}</option>`).join("")}</select>
        <details style="margin-top:10px" open><summary class="jb-lb" style="cursor:pointer">${t("راهنمای اتصال", "Setup help")}</summary><div class="ag-mut">${help}</div></details>
        ${fields}${btns}<div id="jbMsg" class="jb-msg"></div>`;
      const sel = document.getElementById("jbSiteType");
      if (sel) sel.addEventListener("change", () => { jbState.siteType = sel.value; jbRenderSite(jbState.siteR); });
    }
    function jbRenderMe(pr) {
      const f = (k, fa, en, ph, big) => `<label class="jb-lb">${t(fa, en)}</label>${big ? `<textarea class="jb-f" data-pf="${k}" maxlength="1200" placeholder="${esc(ph)}">${esc(pr[k] || "")}</textarea>` : `<input class="jb-f" data-pf="${k}" maxlength="300" placeholder="${esc(ph)}" value="${esc(pr[k] || "")}">`}`;
      document.getElementById("jbBody").innerHTML = `<div class="ag-mut">${t("هر چه اینجا بنویسی فقط خودت می‌بینی و هر وقت خواستی پاکش می‌کنی. Suvreno در کارهای زمان‌بندی‌شده از آن استفاده می‌کند تا متن‌ها به کسب‌وکار و لحن تو نزدیک‌تر باشد. رمز و اطلاعات حساس اینجا ننویس.", "Only you can see this and you can delete it any time. It is used to tailor your scheduled tasks. Don't write passwords or secrets here.")}</div>
        ${f("business", "نام کسب‌وکار", "Business name", "")}${f("kind", "نوع کسب‌وکار", "Type of business", t("مثلاً فروشگاه آنلاین چای", "e.g. online tea shop"))}${f("site", "آدرس سایت", "Website", "example.com")}${f("audience", "مخاطب‌ها", "Audience", t("مثلاً خانم‌های ۲۵ تا ۴۵ ساله", ""))}${f("tone", "لحن نوشتن", "Writing tone", t("مثلاً صمیمی و ساده / رسمی", ""))}${f("topics", "موضوع‌های مهم برای تو", "Topics you care about", "")}${f("notes", "یادداشت‌های دیگر", "Other notes", "", true)}
        <div class="ag-actions"><button type="button" class="jb-b" data-jb="psave">${t("ذخیره", "Save")}</button><button type="button" class="jb-b sec" data-jb="pclear">${t("پاک کردن همه", "Delete all")}</button></div><div id="jbMsg" class="jb-msg"></div>`;
    }
    /* آلارم گوشی از داخل «کارهای زمان‌بندی‌شده»: اپ اندروید همان لحظه آلارم را در ساعت گوشی می‌گذارد و گوشی سر ساعت زنگ می‌زند
       (آلارم ساعت گوشی فقط تا ۲۴ ساعت آینده قابل تنظیم است). این نوع درخواست «کار ابری» ساخته نمی‌کند. */
    async function jbPhoneAlarm(pr) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(pr.time || ""));
      if (!m) { jbMsg(t("ساعت آلارم را متوجه نشدم؛ مثلاً بنویس: «فردا ساعت ۷ صبح آلارم بذار».", "I couldn't tell the alarm time; e.g. \"set an alarm for 7 AM tomorrow\"."), "bad"); return; }
      const hour = Number(m[1]), minute = Number(m[2]);
      if (!(window.SuvNative && window.SuvNative.on && window.SuvNative.on())) { jbMsg(t("برای گذاشتن آلارم روی گوشی باید داخل اپ اندروید سوورنو باشی (در سایت مرورگر دسترسی به ساعت گوشی ندارم).", "To set a phone alarm you need to be inside the Suvreno Android app."), "bad"); return; }
      if (pr.date) {
        const at = Date.parse(pr.date + "T" + String(pr.time).padStart(5, "0") + ":00+03:30");
        if (isFinite(at) && at - Date.now() > 24 * 36e5) { jbMsg(t("آلارم ساعت گوشی فقط برای ۲۴ ساعت آینده تنظیم می‌شه؛ نزدیک‌تر به اون روز دوباره بگو.", "Phone alarms can only be set for the next 24 hours; ask again closer to the day."), "bad"); return; }
      }
      jbMsg(t("در حال تنظیم آلارم…", "Setting the alarm…"));
      const r = await window.SuvNative.run({ type: "alarm", hour, minute, label: String(pr.title || "Suvreno").slice(0, 60) });
      jbMsg((r && r.message) || t("آلارم تنظیم نشد.", "The alarm was not set."), r && r.ok ? "ok" : "bad");
    }
    /* ===== قطعه‌ی ۱۵: ایجنت پاسخ‌دهنده با بات خودِ کاربر ===== */
    const RS_HELP = {
      telegram: ["در تلگرام با @BotFather گفتگو کن، /newbot را بزن، اسم بده؛ رشته‌ی توکن را کپی کن.", "In Telegram chat with @BotFather, send /newbot, pick a name; copy the token."],
      bale: ["در بله با @botfather گفتگو کن، بات بساز و توکن را کپی کن.", "In Bale chat with @botfather, create a bot and copy the token."],
      soroush: ["در سروش‌پلاس از بات‌ساز رسمی (BotFather سروش‌پلاس) بات بساز و توکن را کپی کن.", "In Soroush Plus create a bot with its official bot maker and copy the token."],
      rubika: ["در روبیکا با @botfather بات بساز و توکن را کپی کن.", "In Rubika create a bot with @botfather and copy the token."]
    };
    const RS_STATUS = { sent: ["ارسال شد ✅", "Sent ✅"], auto_sent: ["خودکار ارسال شد 🤖", "Auto-sent 🤖"], discarded: ["رد شد", "Discarded"], expired: ["منقضی شد", "Expired"], owner: ["نیازمند خودت", "Needs you"], draft: ["پیش‌نویس", "Draft"], failed: ["ارسال نشد ⚠️", "Not sent ⚠️"] };
    function rsS() { return jbState.rs || (jbState.rs = { data: null, view: null }); }
    function rsErr(r, fb) { return (r && r.message) || fb || t("انجام نشد؛ دوباره امتحان کن.", "Failed; try again."); }
    function rsForm(d, edit) {
      const R = rsS().data || {}, v = d || {}, tones = R.tones || { friendly: "دوستانه", formal: "رسمی", short: "کوتاه" }, plats = R.platforms || { rubika: "روبیکا", telegram: "تلگرام", bale: "بله", soroush: "سروش‌پلاس" };
      const po = Object.keys(plats).map((k) => `<option value="${esc(k)}" ${v.platform === k ? "selected" : ""}>${esc(plats[k])}</option>`).join("");
      const to = Object.keys(tones).map((k) => `<option value="${esc(k)}" ${(v.tone || "friendly") === k ? "selected" : ""}>${esc(tones[k])}</option>`).join("");
      const km = R.knowMax || 8000;
      return `<button type="button" class="jb-b sec" data-jb="rsback">${t("← برگشت", "← Back")}</button>
        ${edit ? "" : `<label class="jb-lb">${t("پیام‌رسان", "Messenger")}</label><select class="jb-f" id="rsPl">${po}</select>
        <div class="ag-mut" id="rsHelp"></div>
        <label class="jb-lb">${t("توکن بات (فقط برای وصل کردن لازم است؛ رمزنگاری‌شده نگه داشته می‌شود)", "Bot token (encrypted at rest)")}</label><input class="jb-f" id="rsTok" dir="ltr" autocomplete="off" placeholder="123456:ABC...">`}
        <label class="jb-lb">${t("اسم کسب‌وکار", "Business name")}</label><input class="jb-f" id="rsNm" maxlength="40" value="${esc(v.name || "")}">
        <label class="jb-lb">${t("درباره‌ی کسب‌وکارت بنویس (چه می‌فروشی، ساعت کاری، آدرس، قوانین ارسال/مرجوعی...)", "Describe your business (what you sell, hours, address, policies...)")}</label><textarea class="jb-f" id="rsBiz" maxlength="1200" style="min-height:120px">${esc(v.biz || "")}</textarea>
        <label class="jb-lb">${t("لحن پاسخ", "Tone")}</label><select class="jb-f" id="rsTone">${to}</select>
        <label class="jb-lb">${t("پیام خوش‌آمد (وقتی مشتری /start می‌زند؛ اختیاری)", "Welcome message (on /start; optional)")}</label><input class="jb-f" id="rsGr" maxlength="300" value="${esc(v.greeting || "")}">
        <label class="jb-lb">${t("اطلاعات بیشتر: لیست قیمت/منو (متن بنویس یا فایل txt/md/csv/json بده؛ تا " + num(km) + " نویسه)", "Extra knowledge: price list/menu (type text or load a txt/md/csv/json file; up to " + num(km) + " chars)")}</label>
        <textarea class="jb-f" id="rsKn" style="min-height:110px" maxlength="${km}">${esc(v.knowledge || "")}</textarea>
        <input type="file" id="rsFile" accept=".txt,.md,.csv,.json,text/plain" class="jb-f"><input type="hidden" id="rsKnName" value="${esc(v.knowledgeName || "")}">
        <div class="ag-mut">${t("ایجنت فقط از همین متن‌ها جواب می‌دهد و چیزی را از خودش نمی‌سازد. اگر جواب را نداند، برای خودت علامت می‌زند.", "The agent only answers from these texts and flags what it cannot answer.")}</div>
        <button type="button" class="jb-b" data-jb="${edit ? "rssave" : "rscreate"}" data-id="${esc(v.id || "")}">${edit ? t("ذخیره", "Save") : t("ساخت و وصل کردن بات", "Create and connect bot")}</button><div id="jbMsg" class="jb-msg"></div>`;
    }
    function rsBind() {
      const pl = document.getElementById("rsPl"), hp = document.getElementById("rsHelp");
      const upd = () => { if (pl && hp) { const h = RS_HELP[pl.value]; hp.textContent = h ? t(h[0], h[1]) : ""; } };
      if (pl) { pl.onchange = upd; upd(); }
      const f = document.getElementById("rsFile"), kn = document.getElementById("rsKn");
      if (f && kn) f.onchange = () => {
        const file = f.files && f.files[0]; if (!file) return;
        if (file.size > 400000) { jbMsg(t("فایل بزرگ است؛ فقط متن‌های کوچک (لیست قیمت/منو) قابل قبول است.", "File too large; only small text files."), "bad"); return; }
        const fr = new FileReader();
        fr.onload = () => { const mx = (rsS().data || {}).knowMax || 8000; let s = String(fr.result || ""); const cut = s.length > mx; s = s.slice(0, mx); kn.value = s; const nm = document.getElementById("rsKnName"); if (nm) nm.value = file.name.slice(0, 80); jbMsg(cut ? t("فایل بلندتر از حد مجاز بود و بریده شد؛ بخش‌های مهم را در ابتدای فایل بگذار.", "File was longer than the limit and was cut.") : t("فایل خوانده شد.", "File loaded."), cut ? "bad" : "ok"); };
        fr.onerror = () => jbMsg(t("فایل خوانده نشد (فقط فایل متنی).", "Could not read the file (text only)."), "bad");
        fr.readAsText(file);
      };
    }
    function rsCollect() {
      const g = (i) => String((document.getElementById(i) || {}).value || "");
      return { platform: g("rsPl"), token: g("rsTok").trim(), name: g("rsNm").trim(), biz: g("rsBiz").trim(), tone: g("rsTone"), greeting: g("rsGr").trim(), knowledge: g("rsKn"), knowledgeName: g("rsKnName") };
    }
    function rsRender() {
      const body = document.getElementById("jbBody"), S = rsS(), r = S.data, v = S.view; if (!body || !r) return;
      const head = `<div class="pp-mut">${t("با بات خودت در روبیکا، تلگرام، بله یا سروش‌پلاس، به پیام مشتری‌ها (فقط چت خصوصی) پاسخ پیشنهادی بساز. هر پاسخ اول به تو می‌رسد و با تأیید تو ارسال می‌شود؛ بعد از چند پاسخ تأییدشده می‌توانی ارسال خودکار را روشن کنی. پیام مشتری‌ها فقط " + num(r.keepDays || 14) + " روز نگه داشته می‌شود.", "Reply to customers' private messages through your own bot. Every reply reaches you first; auto-send can be enabled after a few approvals. Customer messages are kept " + (r.keepDays || 14) + " days.")}</div>`;
      if (r.needPlan) { body.innerHTML = `${head}<div class="jb-it"><b>🔒 ${t("ایجنت پاسخ‌دهنده فقط در پلن‌های پولی است", "Responder agents need a paid plan")}</b><button type="button" class="jb-b" data-jb="agbuy">${t("دیدن پلن‌ها و خرید", "See plans")}</button></div>`; return; }
      if (r.keyOk === false) { body.innerHTML = `${head}<div class="jb-msg bad">${t("کلید رمزنگاری سرور تنظیم نشده؛ به پشتیبانی خبر بده.", "Server encryption key is not set; contact support.")}</div>`; return; }
      if (v && v.mode === "new") { body.innerHTML = head + rsForm({}, false); rsBind(); return; }
      if (v && v.mode === "edit") { const a = (r.items || []).find((x) => x.id === v.id); if (a) { body.innerHTML = head + rsForm(a, true); rsBind(); return; } }
      if (v && v.mode === "inbox") { rsRenderInbox(head); return; }
      const cards = (r.items || []).map((a) => {
        const st = a.enabled ? `<span class="jb-bd ok">${t("فعال", "Active")}</span>` : `<span class="jb-bd bad">${t("متوقف", "Paused")}</span>`;
        return `<div class="jb-it"><b>🤖 ${esc(a.name)} ${st}${a.pending ? `<span class="jb-bd bad">${num(a.pending)} ${t("منتظر تو", "waiting")}</span>` : ""}</b>
          <div class="ag-mut">${esc(a.platformFa)}${a.botName ? " · @" + esc(a.botName) : ""} · ${t("امروز", "Today")}: ${num(a.usedToday)}/${num(a.dailyCap)}</div>
          ${a.lastError ? `<div class="ag-mut">⚠️ ${esc(a.lastError)}</div>` : ""}
          <label class="jb-lb" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-jb="rsauto" data-id="${esc(a.id)}" ${a.auto ? "checked" : ""}> ${t("ارسال خودکار پاسخ‌های مطمئن", "Auto-send confident replies")}</label>
          <div class="ag-mut">${a.auto ? (a.autoActive ? t("فعال است؛ پاسخ مشکوک یا بی‌اطمینان باز هم برای تو می‌ماند.", "Active; doubtful replies still wait for you.") : t("روشن شد؛ بعد از " + num(r.autoAfter) + " پاسخ تأییدشده فعال می‌شود (تا الان " + num(a.approved) + ").", "On; activates after " + r.autoAfter + " approved replies (now " + a.approved + ").")) : t("خاموش: هر پاسخ قبل از ارسال تأیید تو را می‌خواهد.", "Off: every reply needs your approval.")}</div>
          <div class="jb-row" style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="jb-b" data-jb="rsopen" data-id="${esc(a.id)}">📥 ${t("صندوق", "Inbox")}</button><button type="button" class="jb-b sec" data-jb="rsedit" data-id="${esc(a.id)}">${t("ویرایش", "Edit")}</button>${a.enabled ? `<button type="button" class="jb-b sec" data-jb="rspause" data-id="${esc(a.id)}">⏹ ${t("توقف", "Pause")}</button>` : `<button type="button" class="jb-b sec" data-jb="rsresume" data-id="${esc(a.id)}">▶ ${t("ادامه", "Resume")}</button>`}<button type="button" class="jb-b sec" data-jb="rsrehook" data-id="${esc(a.id)}">🔗 ${t("وصل‌کردن دوباره", "Reconnect")}</button><button type="button" class="jb-b sec" data-jb="rsdel" data-id="${esc(a.id)}">🗑 ${t("حذف", "Delete")}</button></div></div>`;
      }).join("");
      const can = (r.count || 0) < (r.max || 0);
      body.innerHTML = `${head}<div class="ag-mut" style="margin-top:6px">${t("سطح تو: ", "Your tier: ")}${esc(r.tierLabel || "")} · ${num(r.count || 0)}/${num(r.max || 0)}</div>${cards || `<div class="jb-it ag-mut">${t("هنوز پاسخ‌دهنده‌ای نساخته‌ای.", "No responders yet.")}</div>`}${can ? `<button type="button" class="jb-b" data-jb="rsnew">＋ ${t("پاسخ‌دهنده‌ی جدید", "New responder")}</button>` : `<div class="jb-it ag-mut">${t("به سقف این سطح رسیده‌ای.", "You reached this tier's limit.")}</div>`}<div id="jbMsg" class="jb-msg"></div>`;
    }
    function rsRenderInbox(head) {
      const body = document.getElementById("jbBody"), S = rsS(), v = S.view, a = (S.data.items || []).find((x) => x.id === v.id); if (!body || !a) return;
      const hist = v.filter === "history", items = v.items || [];
      const rows = items.map((m) => {
        const stt = RS_STATUS[m.status] || [m.status, m.status];
        const flags = (m.flags || []).map((f) => `<span class="jb-bd bad">${esc(f)}</span>`).join("");
        if (hist) return `<div class="jb-it"><div class="ag-mut">${esc(m.atText)} · ${esc(m.name || "…" + m.chat)} <span class="jb-bd">${t(stt[0], stt[1])}</span></div><div style="white-space:pre-wrap">${esc(m.text)}</div>${m.reply ? `<div class="ag-mut" style="white-space:pre-wrap">↩ ${esc(m.reply)}</div>` : ""}</div>`;
        return `<div class="jb-it"><div class="ag-mut">${esc(m.atText)} · ${esc(m.name || "…" + m.chat)}</div><div style="white-space:pre-wrap">${esc(m.text)}</div>
          ${m.needsOwner ? `<div class="jb-msg bad">${t("این مورد نیاز به خودت دارد", "This one needs you")}${m.note ? ": " + esc(m.note) : ""}</div>` : ""}${flags}
          <label class="jb-lb">${t("پاسخ (قابل ویرایش)", "Reply (editable)")}</label><textarea class="jb-f" id="rsT_${esc(m.id)}" style="min-height:90px">${esc(m.draft)}</textarea>
          <div class="jb-row" style="display:flex;gap:6px"><button type="button" class="jb-b" data-jb="rssend" data-id="${esc(m.id)}">✅ ${t("ارسال", "Send")}</button><button type="button" class="jb-b sec" data-jb="rsdiscard" data-id="${esc(m.id)}">${t("رد کردن", "Discard")}</button></div></div>`;
      }).join("");
      body.innerHTML = `${head}<button type="button" class="jb-b sec" data-jb="rsback">${t("← برگشت", "← Back")}</button> <button type="button" class="jb-b sec" data-jb="${hist ? "rsopen" : "rshist"}" data-id="${esc(a.id)}">${hist ? t("پیش‌نویس‌های منتظر", "Pending") : t("تاریخچه", "History")}</button><b style="display:block;margin-top:10px">${esc(a.name)}</b>${rows || `<div class="jb-it ag-mut">${hist ? t("هنوز چیزی نیست.", "Nothing yet.") : t("پیش‌نویسی منتظر نیست.", "No pending drafts.")}</div>`}<div id="jbMsg" class="jb-msg"></div>`;
    }
    async function rsLoad() { const r = await plusCall({ mode: "plus-resp-list" }); if (!r || !r.ok) throw new Error(rsErr(r)); rsS().data = r; }
    async function rsInboxLoad(id, filter) { const r = await plusCall({ mode: "plus-resp-inbox", id, filter }); if (!r || !r.ok) { jbMsg(rsErr(r), "bad"); return; } rsS().view = { mode: "inbox", id, filter, items: r.items || [] }; rsRender(); }
    async function rsAction(el, a, id) {
      const S = rsS();
      if (a === "rsnew") { S.view = { mode: "new" }; rsRender(); return; }
      if (a === "rsback") { S.view = null; await rsLoad(); rsRender(); return; }
      if (a === "rsedit") { S.view = { mode: "edit", id }; rsRender(); return; }
      if (a === "rsopen") { await rsInboxLoad(id, "pending"); return; }
      if (a === "rshist") { await rsInboxLoad(id, "history"); return; }
      if (a === "rscreate" || a === "rssave") {
        const p = rsCollect(); el.disabled = true; jbMsg(a === "rscreate" ? t("در حال وصل کردن بات…", "Connecting bot…") : t("در حال ذخیره…", "Saving…"));
        const r = await plusCall(a === "rscreate" ? { mode: "plus-resp-create", ...p } : { mode: "plus-resp-update", id, action: "edit", name: p.name, biz: p.biz, tone: p.tone, greeting: p.greeting, knowledge: p.knowledge, knowledgeName: p.knowledgeName }, 45000);
        el.disabled = false; if (!r || !r.ok) { jbMsg(rsErr(r), "bad"); return; }
        S.view = null; await rsLoad(); rsRender(); jbMsg(r.note || t("انجام شد ✅ حالا به بات خودت پیام بده و امتحان کن.", "Done ✅ Message your bot to try it."), "ok"); return;
      }
      if (a === "rsauto") { const r = await plusCall({ mode: "plus-resp-update", id, action: "auto", value: !!el.checked }); await rsLoad(); rsRender(); jbMsg(rsErr(r, ""), r && r.ok ? "ok" : "bad"); if (r && r.ok) jbMsg(r.note || "", "ok"); return; }
      if (a === "rspause" || a === "rsresume" || a === "rsrehook") {
        el.disabled = true; const r = await plusCall({ mode: "plus-resp-update", id, action: a === "rspause" ? "pause" : a === "rsresume" ? "resume" : "rehook" }, 30000);
        await rsLoad(); rsRender(); jbMsg(r && r.ok ? (r.note || t("انجام شد.", "Done.")) : rsErr(r), r && r.ok ? "ok" : "bad"); return;
      }
      if (a === "rsdel") {
        if (el.getAttribute("data-sure") !== "1") { el.setAttribute("data-sure", "1"); el.textContent = t("مطمئنی؟ دوباره بزن", "Sure? Tap again"); return; }
        const r = await plusCall({ mode: "plus-resp-delete", id }, 30000); await rsLoad(); rsRender(); jbMsg(r && r.ok ? (r.note || t("حذف شد.", "Deleted.")) : rsErr(r), r && r.ok ? "ok" : "bad"); return;
      }
      if (a === "rssend" || a === "rsdiscard") {
        const ta = document.getElementById("rsT_" + id), text = ta ? ta.value : ""; el.disabled = true;
        const r = await plusCall({ mode: "plus-resp-decide", id, action: a === "rssend" ? "send" : "discard", text }, 30000);
        el.disabled = false; if (!r || !r.ok) { jbMsg(rsErr(r), "bad"); return; }
        const v = S.view; await rsLoad(); await rsInboxLoad(v.id, v.filter); jbMsg(a === "rssend" ? t("ارسال شد ✅", "Sent ✅") : t("رد شد.", "Discarded."), "ok"); return;
      }
    }
    /* هشدار باتری پیش از ثبت؛ true یعنی ثبت ادامه پیدا کند. */
    function jbBatteryGate(el) {
      const o = jbBgInfo(); if (!o || o.ignoring !== false) return true;
      return new Promise((resolve) => {
        const box = document.createElement("div"); box.className = "jb-it"; box.setAttribute("role", "alert");
        box.innerHTML = `<div class="ag-mut">${t("برای اینکه کار زمان‌بندی‌شده سر وقت اجرا شود، سوورنو را از بهینه‌سازی باتری خارج کن.", "To run scheduled tasks on time, exempt Suvreno from battery optimization.")}</div><div class="ag-actions"><button type="button" class="jb-b">${t("باز کردن تنظیمات", "Open settings")}</button><button type="button" class="jb-b sec">${t("ادامه بدون این", "Continue without it")}</button></div><div class="jb-msg"></div>`;
        const [openBtn, skipBtn] = box.querySelectorAll("button"), note = box.querySelector(".jb-msg");
        const done = (go) => { document.removeEventListener("visibilitychange", check); window.removeEventListener("focus", check); box.remove(); el.disabled = false; resolve(go); };
        const check = () => {
          if (document.visibilityState === "hidden") return;
          if (!box.isConnected) { done(false); return; }
          const now = jbBgInfo();
          if (now && now.ignoring === true) { done(false); jbMsg(t("معافیت فعال شد؛ حالا دوباره دکمه‌ی ثبت را بزن.", "Exemption is on; now press the button again."), "ok"); }
        };
        openBtn.onclick = () => {
          let r = null; try { r = JSON.parse(jbBgNative().bgOpen("optimization") || "{}"); } catch { }
          if (!r || !r.ok) { note.className = "jb-msg bad"; note.textContent = t("نتوانستم تنظیمات را باز کنم؛ دستی از تنظیمات گوشی برو.", "Could not open settings; open them manually."); }
        };
        skipBtn.onclick = () => done(true);
        document.addEventListener("visibilitychange", check); window.addEventListener("focus", check);
        el.disabled = true; el.insertAdjacentElement("afterend", box);
      });
    }
    async function jbAction(el) {
      const a = el.getAttribute("data-jb"), id = el.getAttribute("data-id");
      try {
        if (a.slice(0, 2) === "rs" && a !== "rsx") { await rsAction(el, a, id); return; }
        if (a === "parse") {
          const text = (document.getElementById("jbText") || {}).value || ""; el.disabled = true; jbMsg(t("در حال فهمیدن…", "Working…"));
          const r = await plusCall({ mode: "plus-job-parse", text }, 25000); el.disabled = false;
          if (!r || !r.ok) { jbMsg((r && r.message) || t("متوجه نشدم؛ فرم را دستی پر کن.", "Could not parse; fill the form manually."), "bad"); return; }
          if (r.proposal && r.proposal.kind === "phone_alarm") { await jbPhoneAlarm(r.proposal); return; }
          jbState.prop = r.proposal; jbRenderJobs();
          jbMsg(r.proposal.needsDevice ? t("این کار به‌نظر نیاز به ورود به پنل دارد: اگر پنلت API دارد انتخابش کن؛ وگرنه روی دستگاهت اجرا می‌شود.", "Needs a panel login: choose a panel API if you have one; otherwise it runs on your device.") : (r.whenText ? t("زمان فهمیده‌شده (تهران): ", "Understood time (Tehran): ") + r.whenText + t(" — بررسی کن و «ثبت کار» را بزن.", " — check and press Schedule.") : t("زمان را خودت وارد کن.", "Please enter the time.")), "ok");
        } else if (a === "create") {
          if (!(await jbBatteryGate(el))) return;
          const p = jbState.prop || {}, urls = String((document.getElementById("jbUrls") || {}).value || "").split(/\s+/).map((s) => s.trim()).filter(Boolean), pubMode = (document.getElementById("jbPub") || {}).value || "";
          el.disabled = true;
          const r = await plusCall({ mode: "plus-job-create", task: (document.getElementById("jbTask") || {}).value, date: (document.getElementById("jbDate") || {}).value, time: (document.getElementById("jbTime") || {}).value, repeat: (document.getElementById("jbRep") || {}).value, urls, apiId: (document.getElementById("jbApi") || {}).value || "", apiPaths: String((document.getElementById("jbApiPaths") || {}).value || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean), kind: p.kind === "chain" ? "chain" : ((document.getElementById("jbApi") || {}).value ? "api_check" : (p.needsDevice ? "needs_login" : p.kind)), steps: p.kind === "chain" ? p.steps : undefined, title: p.title, publish: pubMode !== "", publishMode: pubMode, notifyEmail: !!((document.getElementById("jbMail") || {}).checked) }, 20000); el.disabled = false;
          if (!r || !r.ok) { jbMsg((r && r.message) || t("ثبت نشد.", "Not saved."), "bad"); return; }
          if (p.kind === "chain") { jbWake(); jbBgAuto(); } jbState.prop = null; await jbTab("jobs"); jbMsg(t("ثبت شد ✅ اجرا: ", "Scheduled ✅ at ") + r.runAtText + (r.note ? " — " + r.note : ""), "ok");
        } else if (a === "agbuy") { window.SuvrenoPages.closeAll(); openPage();
        } else if (a === "agnew") { jbState.ag.draft = { tpl: "" }; jbRenderAgents();
        } else if (a === "agcancelnew") { jbState.ag.draft = null; jbRenderAgents();
        } else if (a === "agtpl") { jbState.ag.draft = { tpl: id, fields: {}, at: AGT_UI[id].at }; jbRenderAgents();
        } else if (a === "agback1") { jbState.ag.draft = { tpl: "" }; jbRenderAgents();
        } else if (a === "agback2") { jbState.ag.draft.preview = null; jbState.ag.draft.plan = null; jbRenderAgents();
        } else if (a === "agperm") { const all = [...document.querySelectorAll("[data-agperm]")], mk = document.getElementById("agMake"); if (mk) mk.disabled = !all.every((c) => c.checked);
        } else if (a === "agpreview") {
          const p = jbAgCollect(); el.disabled = true; jbMsg(t("در حال آماده‌سازی…", "Working…"));
          const r = await plusCall({ mode: "plus-agent-create", ...p, confirm: false }, 40000); el.disabled = false;
          if (!r || !r.ok) { if (r && r.needPlan) { jbState.ag.data.needPlan = true; jbState.ag.draft = null; jbRenderAgents(); return; } jbMsg((r && r.message) || t("نشد؛ دوباره امتحان کن.", "Failed; try again."), "bad"); return; }
          const d = jbState.ag.draft; d.preview = r.preview; d.plan = { kind: r.preview.kind, title: r.preview.title, task: r.preview.task, steps: r.preview.steps, urls: r.preview.urls }; jbRenderAgents();
        } else if (a === "agcreate") {
          if (!jbAgCollect().name) { el.disabled = false; jbMsg(t("اول یک اسم برای ایجنت بنویس", "Write a name for the agent first"), "bad"); return; }
          if (!(await jbBatteryGate(el))) return;
          const perms = [...document.querySelectorAll("[data-agperm]")].filter((c) => c.checked).map((c) => c.getAttribute("data-agperm")), p = jbAgCollect(), kind = jbState.ag.draft.preview && jbState.ag.draft.preview.kind;
          el.disabled = true; const r = await plusCall({ mode: "plus-agent-create", ...p, confirm: true, perms }, 40000);
          if (!r || !r.ok) { el.disabled = false; jbMsg((r && r.message) || t("ساخته نشد.", "Could not create."), "bad"); return; }
          jbState.ag.draft = null; if (kind === "chain") jbWake(); await jbTab("agents"); jbMsg(r.note || t("ایجنت ساخته شد.", "Agent created."), "ok");
        } else if (a === "agauto") {
          const r = await plusCall({ mode: "plus-agent-update", id, action: "auto", value: !!el.checked }); await jbTab("agents"); jbMsg((r && (r.note || r.message)) || "", r && r.ok ? "ok" : "bad");
        } else if (a === "agedit") {
          const card = el.closest("[data-agid]"), nm = card && card.querySelector("[data-agname]"), at = card && card.querySelector("[data-agat]");
          const r = await plusCall({ mode: "plus-agent-update", id, action: "edit", name: nm ? nm.value : "", at: at ? at.value : "" }); await jbTab("agents"); jbMsg((r && (r.note || r.message)) || "", r && r.ok ? "ok" : "bad");
        } else if (a === "agpause" || a === "agresume") {
          const r = await plusCall({ mode: "plus-agent-update", id, action: a === "agpause" ? "pause" : "resume" });
          if (r && r.needPlan) { jbState.ag.data.needPlan = true; jbRenderAgents(); return; }
          if (a === "agresume" && r && r.ok) jbWake(); await jbTab("agents"); jbMsg((r && (r.note || r.message)) || "", r && r.ok ? "ok" : "bad");
        } else if (a === "docview" || a === "docdl") {
          const r = await plusCall({ mode: "plus-doc-get", id }); if (!r || !r.ok) { jbMsg((r && r.message) || "", "bad"); return; }
          if (a === "docdl") { jbSaveBlob(r.doc.name, r.doc.mime || "text/plain", r.doc.body); return; }
          const card = el.closest("[data-docid]"); let pre = card && card.querySelector("pre"); if (pre) { pre.remove(); return; }
          pre = document.createElement("pre"); pre.style.cssText = "white-space:pre-wrap;word-break:break-word;max-height:260px;overflow:auto;font-size:12.5px;margin-top:8px"; pre.textContent = r.doc.body; card && card.appendChild(pre);
        } else if (a === "docdel") {
          if (el.getAttribute("data-sure") !== "1") { el.setAttribute("data-sure", "1"); el.textContent = t("مطمئنی؟ دوباره بزن", "Sure? Tap again"); return; }
          const r = await plusCall({ mode: "plus-doc-delete", id }); await jbTab("files"); jbMsg(r && r.ok ? t("حذف شد.", "Deleted.") : ((r && r.message) || ""), r && r.ok ? "ok" : "bad");
        } else if (a === "agdel") {
          if (el.getAttribute("data-sure") !== "1") { el.setAttribute("data-sure", "1"); el.textContent = t("مطمئنی؟ دوباره بزن", "Sure? Tap again"); return; }
          const r = await plusCall({ mode: "plus-agent-delete", id }); await jbTab("agents"); jbMsg(r && r.ok ? t("حذف شد.", "Deleted.") : ((r && r.message) || ""), r && r.ok ? "ok" : "bad");
        } else if (a === "agrun") {
          const r = await plusCall({ mode: "plus-job-run-now", id }); jbMsg((r && (r.note || r.message)) || (r && r.ok ? t("در صف اجرا قرار گرفت؛ تا چند دقیقه‌ی دیگر نتیجه می‌آید.", "Queued; the result arrives in a few minutes.") : ""), r && r.ok ? "ok" : "bad"); if (r && r.ok) jbWake();
        } else if (a === "bgopen") { jbState.bgOpen = true; jbRenderJobs();
        } else if (a === "bgback") { jbState.bgOpen = false; jbRenderJobs();
        } else if (a === "bgset") {
          const st = el.getAttribute("data-step") || "app", n = jbBgNative();
          if (st === "refresh") { jbRenderBg(); return; }
          if (st === "reset") { try { n && n.bgResetGap && n.bgResetGap(); } catch { } jbRenderBg(); return; }
          let r = null; try { r = JSON.parse(n.bgOpen(st) || "{}"); } catch { }
          if (!r || !r.ok) jbMsg(t("نتوانستم تنظیمات را باز کنم؛ دستی از تنظیمات گوشی برو.", "Could not open settings; open them manually."), "bad");
          else if (r.fallback) jbMsg(t("صفحه‌ی اختصاصی این برند پیدا نشد؛ صفحه‌ی عمومی باز شد. مسیر دستیِ بالا را دنبال کن.", "The brand-specific screen was not found; a generic one opened. Follow the manual path above."), "");
        } else if (a === "jconf") {
          el.disabled = true;
          const r = await plusCall({ mode: "plus-job-confirm", id, yes: el.getAttribute("data-yes") === "1" }, 15000);
          if (r && r.ok && el.getAttribute("data-yes") === "1") jbWake();
          await jbTab("jobs"); jbMsg((r && (r.note || r.message)) || "", r && r.ok ? "ok" : "bad");
        } else if (a === "cancel") { const r = await plusCall({ mode: "plus-job-cancel", id }); await jbTab("jobs"); if (!r || !r.ok) jbMsg((r && r.message) || "", "bad"); }
        else if (a === "run") { const r = await plusCall({ mode: "plus-job-run-now", id }); jbMsg((r && (r.note || r.message)) || "", r && r.ok ? "ok" : "bad"); }
        else if (a === "open") { const r = await plusCall({ mode: "plus-job-result", id }); if (r && r.ok) { jbState.view = r.result; jbRenderRes(); const rr = (jbState.list.results || []).find((x) => x.id === id); if (rr && !rr.is_read) { rr.is_read = 1; jbState.list.unread = Math.max(0, (jbState.list.unread || 1) - 1); jbSetTabs(); } } }
        else if (a === "pub") {
          el.disabled = true; jbMsg(t("در حال ارسال به سایت…", "Sending to your site…"));
          const r = await plusCall({ mode: "plus-job-publish", id, status: el.getAttribute("data-st") || "publish" }, 30000); el.disabled = false;
          if (!r || !r.ok) { jbMsg((r && r.message) || t("انتشار نشد.", "Not published."), "bad"); return; }
          const o = await plusCall({ mode: "plus-job-result", id }); if (o && o.ok) { jbState.view = o.result; jbState.list.siteLinked = o.siteLinked; jbState.list.siteType = o.siteType; jbRenderRes(); }
          jbMsg((r.state === "published" ? t("منتشر شد ✅ ", "Published ✅ ") : t("پیش‌نویس در سایت ذخیره شد ✅ ", "Draft saved on site ✅ ")) + (r.note || ""), "ok");
        }
        else if (a === "ssave") {
          el.disabled = true; jbMsg(t("در حال بررسی اتصال…", "Checking connection…"));
          const r = await plusCall({ mode: "plus-site-set", type: (document.getElementById("jbSiteType") || {}).value || "wordpress", url: (document.getElementById("jbSiteUrl") || {}).value, username: (document.getElementById("jbSiteUser") || {}).value, password: (document.getElementById("jbSitePass") || {}).value }, 30000); el.disabled = false;
          if (!r || !r.ok) { jbMsg((r && r.message) || t("وصل نشد.", "Not connected."), "bad"); return; }
          const pw = document.getElementById("jbSitePass"); if (pw) pw.value = "";
          await jbTab("site"); jbMsg(t("وصل شد ✅ ", "Connected ✅ ") + (r.note || ""), "ok");
        }
        else if (a === "sclear") { if (!confirm(t("اتصال قطع و رمز/توکن ذخیره‌شده پاک شود؟", "Disconnect and delete the stored secret?"))) return; const r = await plusCall({ mode: "plus-site-clear" }); if (r && r.ok) { await jbTab("site"); jbMsg(t("قطع شد.", "Disconnected."), "ok"); } }
        else if (a === "asave") {
          el.disabled = true; jbMsg(t("در حال اتصال و تست…", "Connecting and testing…"));
          const g = (i) => (document.getElementById(i) || {}).value || "";
          const r = await plusCall({ mode: "plus-api-set", id: id || "", name: g("jbApiName"), url: g("jbApiUrl"), authType: g("jbApiAuth"), headerName: g("jbApiHdr"), username: g("jbApiUser"), secret: g("jbApiSecret"), paths: g("jbApiPathsDef").split(/\r?\n/).map((s) => s.trim()).filter(Boolean) }, 40000); el.disabled = false;
          if (!r || !r.ok) { jbMsg((r && r.message) || t("وصل نشد.", "Not connected."), "bad"); return; }
          jbState.apiEdit = null; await jbTab("api");
          jbMsg(t("وصل شد ✅ ", "Connected ✅ ") + (r.note || ""), "ok");
          const o = document.getElementById("jbApiOut"); if (o && r.previews) o.textContent = t("نمونه‌ای از آنچه Suvreno می‌بیند (پس از پنهان‌کردن اطلاعات شخصی):", "Sample of what Suvreno sees (after masking personal data):") + "\n" + r.previews.map((x) => x.path + " → " + x.preview).join("\n");
        }
        else if (a === "atest") {
          el.disabled = true; jbMsg(t("در حال تست…", "Testing…"));
          const r = await plusCall({ mode: "plus-api-test", id }, 40000); el.disabled = false;
          if (!r || !r.ok) { jbMsg((r && r.message) || t("تست نشد.", "Test failed."), "bad"); return; }
          jbMsg(r.allOk ? t("همه‌ی مسیرها جواب می‌دهند ✅", "All paths respond ✅") : t("بعضی مسیرها مشکل دارند ⚠️", "Some paths have problems ⚠️"), r.allOk ? "ok" : "bad");
          const o = document.getElementById("jbApiOut"); if (o) o.textContent = (r.results || []).map((x) => (x.ok ? "✅ " : "❌ ") + x.path + (x.ok ? "" : " — " + x.msg)).join("\n");
        }
        else if (a === "aedit") { jbState.apiEdit = ((jbState.apiList && jbState.apiList.links) || []).find((x) => x.id === id) || null; jbRenderApi(jbState.apiList || { links: [] }); }
        else if (a === "anew") { jbState.apiEdit = null; jbRenderApi(jbState.apiList || { links: [] }); }
        else if (a === "adel") { if (!confirm(t("این اتصال و کلید ذخیره‌شده‌اش پاک شود؟ کارهای فعالی که از آن می‌خوانند لغو می‌شوند.", "Delete this connection and its stored key? Active tasks using it will be cancelled."))) return; const r = await plusCall({ mode: "plus-api-delete", id }); if (r && r.ok) { jbState.apiEdit = null; await jbTab("api"); jbMsg(t("حذف شد.", "Deleted."), "ok"); } else jbMsg((r && r.message) || "", "bad"); }
        else if (a === "devrun") { await jbRunOnDevice(id, el); }
        else if (a === "back") { jbState.view = null; jbRenderRes(); }
        else if (a === "copy") { const v = jbState.view; try { await navigator.clipboard.writeText(v ? v.body : ""); jbMsg(t("کپی شد ✅", "Copied ✅"), "ok"); } catch { jbMsg(t("کپی نشد؛ متن را دستی انتخاب کن.", "Copy failed; select the text manually."), "bad"); } }
        else if (a === "psave") { const pr = {}; document.querySelectorAll("#jbBody [data-pf]").forEach((i) => { pr[i.getAttribute("data-pf")] = i.value; }); const r = await plusCall({ mode: "plus-profile-set", profile: pr }); jbMsg(r && r.ok ? t("ذخیره شد ✅", "Saved ✅") : (r && r.message) || t("ذخیره نشد.", "Not saved."), r && r.ok ? "ok" : "bad"); }
        else if (a === "pclear") { if (!confirm(t("همه‌ی اطلاعات ذخیره‌شده درباره‌ی تو پاک شود؟", "Delete everything saved about you?"))) return; const r = await plusCall({ mode: "plus-profile-clear" }); if (r && r.ok) { jbRenderMe({}); jbMsg(t("پاک شد.", "Deleted."), "ok"); } }
      } catch (e) { el.disabled = false; jbMsg(t("خطا؛ دوباره امتحان کن.", "Error; try again."), "bad"); }
    }
    /* ---------- نظر و پیشنهاد: داخل تنظیمات ---------- */
    let fbModal = null;
    function closeFbModal() { window.SuvrenoPages.back(); }
    function openFbModal() {
      try {
        salesCss();
        if (!fbModal) {
          fbModal = document.createElement("div"); fbModal.className = "sv-fb"; fbModal.id = "fbModal"; fbModal.dir = isEn() ? "ltr" : "rtl";
          fbModal.innerHTML = `<div class="modal-card settings-modal-card"><button class="modal-close" id="closeFbModal" type="button">×</button><h2>💬 ${t("نظر و پیشنهاد", "Feedback")}</h2><div id="fbBody"></div></div>`;
        }
        svHost("pgFb", fbModal); renderFeedback();
      } catch (e) { console.error("feedback-modal", e); }
    }
    function ensureFeedbackSetting() {
      try {
        if (document.getElementById("fbSetSec")) return;
        const caps = document.getElementById("settingsCapsBtn"); if (!caps) return;
        const sec = caps.closest(".settings-section"); if (!sec || !sec.parentNode) return;
        const n = document.createElement("div"); n.className = "settings-section"; n.id = "fbSetSec";
        n.innerHTML = `<div class="id-box-label">💬 ${t("نظر و پیشنهاد", "Feedback")}</div><button class="clear-memory" id="fbSetBtn" type="button">💬 ${t("نظرت درباره‌ی Suvreno را بگو", "Tell us what you think")}</button>`;
        sec.parentNode.insertBefore(n, sec);
        document.getElementById("fbSetBtn").addEventListener("click", openFbModal);
      } catch (e) { console.error("feedback-settings", e); }
    }
    ensureFeedbackSetting(); document.addEventListener("DOMContentLoaded", ensureFeedbackSetting); setTimeout(ensureFeedbackSetting, 700); setTimeout(ensureFeedbackSetting, 2500);
    const JB_GROUP = { jobs: "pgJobs", res: "pgJobs", agents: "pgJobs", resp: "pgLinks", api: "pgLinks", site: "pgLinks", files: "pgMe", me: "pgMe" };
    /* برگه‌ی موجود را داخل صفحه می‌گذارد؛ در صفحه‌ی ایجنت فقط برگه‌ی تب فعال دیده می‌شود */
    function svHost(pageId, el, tab) {
      const page = document.getElementById(pageId); if (!page) return;
      page.querySelector(".sv-body").appendChild(el);
      if (tab) {
        [...el.parentNode.children].forEach((c) => { c.hidden = c !== el; });
        page.querySelectorAll(".sv-tabs button").forEach((b) => {
          b.classList.toggle("on", b.dataset.sv === tab);
          b.onclick = () => (b.dataset.sv === "team" ? openTeamSheet() : openAgentSheet());
        });
      }
      window.SuvrenoPages.open(pageId);
    }
    /* صفحه‌ی سهمیه‌ها: فقط نمایش همان عددهایی که Worker در plus-status می‌دهد */
    function renderQuota(box) {
      const u = state.used || {}, L = state.limits, F = state.features || {};
      const row = (name, v, mx) => `<div class="sv-row"><span>${name}</span><b>${state.usageUnavailable ? "—" : num(v || 0)} / ${mx != null ? num(mx) : "?"}</b></div>`;
      let h = "";
      if (!findToken()) h = `<p>${t("اول وارد حساب شو.", "Sign in first.")}</p>`;
      else if (F.creditMode) h = `<div class="sv-row"><span>${t("اعتبار باقی‌مانده", "Remaining credit")}</span><b>${num(state.creditToman || 0)}</b></div>`;
      else if (!L) h = `<p>${t("اطلاعات سهمیه هنوز دریافت نشده.", "Quota information is not available yet.")}</p>`;
      else h = `<p>${t("مصرف امروز (صفر شدن: ۰۰:۰۰ UTC)", "Today's usage (resets 00:00 UTC)")}</p>` + row(t("پیام", "Messages"), u.msg, L.msg) + row(t("تصویر", "Images"), u.gen, L.gen) + row(t("ویرایش", "Edits"), u.edit, L.edit) + row(t("جست‌وجوی وب", "Web search"), u.search, L.search) + (F.premiumText && L.pmsg != null ? row(t("پیام پریمیوم", "Premium msgs"), u.pmsg, L.pmsg) : "");
      box.innerHTML = h + `<button type="button" class="clear-memory">${t("مشاهده‌ی پلن‌ها", "See plans")}</button>`;
      box.querySelector("button").onclick = () => { window.SuvrenoPages.closeAll(); openPage(); };
    }
    function openQuota() {
      let box = document.getElementById("svQuota");
      if (!box) { box = document.createElement("div"); box.id = "svQuota"; }
      svHost("pgQuota", box); renderQuota(box);
      refreshStatus().then(() => renderQuota(box));
    }
    window.SuvrenoAgentUI = { openAgentSheet, openJobsSheet, openTeamSheet, openQuota };
    function ensureAgentSettings() {
      try {
        const caps = document.getElementById("settingsCapsBtn"); if (!caps || document.getElementById("agentSetSec")) return;
        const sec = caps.closest(".settings-section"); if (!sec || !sec.parentNode) return;
        const n = document.createElement("div"); n.className = "settings-section"; n.id = "agentSetSec";
        n.innerHTML = `<div class="id-box-label">🤖 ${t("ایجنت", "Agent")}</div><button class="clear-memory" id="agentSetBtn" type="button">🤖 ${t("ایجنت گوشی و کامپیوتر", "Phone & computer agent")}</button><button class="clear-memory" id="jobsSetBtn" type="button" style="margin-top:8px">⏰ ${t("کارهای زمان‌بندی‌شده و شناخت من", "Scheduled tasks & about me")}</button>`;
        sec.parentNode.insertBefore(n, sec.nextSibling);
        document.getElementById("agentSetBtn").addEventListener("click", () => { const c = document.getElementById("closeSettingsModal"); if (c) c.click(); setTimeout(openAgentSheet, 60); });
        document.getElementById("jobsSetBtn").addEventListener("click", () => { const c = document.getElementById("closeSettingsModal"); if (c) c.click(); setTimeout(() => openJobsSheet("jobs"), 60); });
      } catch (e) { console.error("agent-settings", e); }
    }
    ensureAgentSettings(); document.addEventListener("DOMContentLoaded", ensureAgentSettings); setTimeout(ensureAgentSettings, 700); setTimeout(ensureAgentSettings, 2500);
    function renderSales() { try { salesCss(); renderPromoBox(); renderCompare(); renderAcct(); } catch (e) { console.error("sales-ui", e); } }
    function buildPage() {
      page = document.createElement("div"); page.id = "plusPage"; page.dir = isEn() ? "ltr" : "rtl";
      page.innerHTML = `<div class="pp-in">
        <button class="pp-x" type="button" aria-label="close">×</button>
        <h1>Suvreno Plus</h1><div class="pp-sub">${t("همون Suvreno، ولی خیلی بهتر", "The same Suvreno, just much better")}</div>
        <div id="ppStatus"></div>
        <div id="ppOrder"></div>
        <div id="ppPromo"></div>
        <div class="pp-plans" id="ppPlans"></div>
        <div id="ppPackSec"></div>
        <table><thead><tr><th></th><th>${t("رایگان", "Free")}</th><th class="st">Start</th><th class="pl">Plus</th><th class="mo">Moon</th><th class="pr">Pro</th></tr></thead><tbody id="ppRows"></tbody></table>
        <div id="ppCompare"></div>
        <div id="ppExtra"></div>
        <div id="ppAcct"></div>
        <div class="pp-note">${(state.features || {}).creditMode ? t("هر پیام، ساخت و ویرایش تصویر، مشورت و جست‌وجوی وب از اعتبار اشتراکت کم می‌کنن و هزینه‌ی هر کار به طول و سختی درخواستت بستگی داره (پیام کوتاه و ساده ارزون‌تره). وقتی اعتبار تموم بشه باید اشتراک رو تمدید کنی و اعتبار مصرف‌نشده با تمدید منتقل می‌شه. اعدادِ «≈» تخمینی‌ان.", "Every message, image create/edit, counsel and web search spends your plan credit, and the cost depends on the length and difficulty of your request (short, simple messages are cheaper). When credit runs out you need to renew, and unused credit carries over on renewal. Numbers marked ≈ are estimates.") : t("سهمیه‌های روزانه (پیام، ساخت/ویرایش تصویر، جست‌وجو، پیام پریمیوم) هر روز ساعت ۰۰:۰۰ به‌وقت جهانی (UTC؛ ۰۳:۳۰ تهران) صفر می‌شن. تصویر پریمیوم روزانه نیست و برای کل دوره‌ی اشتراکه. جست‌وجوی وب فقط سهمیه‌ی روزانه داره و از اعتبار کیف پول کم نمی‌کنه؛ اعتبار کیف پول فقط برای متن پریمیوم، تصویر پریمیوم و ساخت/ویرایش تصویره. با پایان اشتراک، اعتبار باقی‌مانده دیگه قابل‌استفاده نیست؛ اگه قبل از پایان تمدید کنی اعتبار جمع می‌شه.", "Daily limits (messages, image create/edit, web search, premium text) reset every day at 00:00 UTC (03:30 Tehran). Premium images are not daily; they last the whole plan period. Web search only uses its daily quota and never spends wallet credit; wallet credit is only for premium text, premium images and image create/edit. When a plan ends, leftover wallet credit can no longer be used; if you renew before it ends, credit accumulates.")}</div>
        <div class="pp-note" id="ppPayNote"></div>
        <div class="pp-trust" id="ppTrust"><a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=8684040&Code=s4cBBU3XqqtohhSr21z9ylQJMTJQtzsj'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=8684040&Code=s4cBBU3XqqtohhSr21z9ylQJMTJQtzsj' alt='' style='cursor:pointer' code='s4cBBU3XqqtohhSr21z9ylQJMTJQtzsj'></a></div>
        <div class="pp-note pp-legal"><a href="https://suvreno.ir/pricing.html" target="_blank" rel="noopener">${t("تعرفه‌ها", "Pricing")}</a> · <a href="https://suvreno.ir/terms.html" target="_blank" rel="noopener">${t("قوانین و مقررات", "Terms")}</a> · <a href="https://suvreno.ir/privacy.html" target="_blank" rel="noopener">${t("حریم خصوصی", "Privacy")}</a> · <a href="https://suvreno.ir/refund.html" target="_blank" rel="noopener">${t("بازگشت وجه", "Refunds")}</a> · <a href="https://suvreno.ir/contact.html" target="_blank" rel="noopener">${t("تماس با ما", "Contact")}</a></div>
      </div>`;
      document.body.appendChild(page);
      page.querySelector(".pp-x").addEventListener("click", closePage);
      page.querySelector("#ppOrder").addEventListener("click", (e) => {
        const b = e.target && e.target.closest ? e.target.closest("button[data-oa]") : null; if (!b) return;
        const a = b.getAttribute("data-oa"), o = state.cardOrder;
        if (a === "open") openCardSheet();
        else if (a === "dismiss" && o) { dismissOrder(o.id); renderOrderBanner(); renderBox(); }
      });
      const onBuy = (e) => {
        const b = e.target && e.target.closest ? e.target.closest("button[data-plan]") : null;
        if (b && !b.disabled) pay(b.getAttribute("data-plan"));
      };
      page.querySelector("#ppPlans").addEventListener("click", onBuy);
      page.querySelector("#ppPackSec").addEventListener("click", onBuy);
    }
    /* ---------- Suvreno Pro ---------- */
    const proOn = () => !!(state.pro && state.pro.sale);
    const proPick = () => !!(isPlus() && state.planKey === "pro" && state.pro && Array.isArray(state.pro.models) && state.pro.models.length);
    function proCard() {
      if (!proOn()) return "";
      const P = plansOf().pro, ms = (state.pro.models || []).filter((m) => !m.soon), credits = Math.round(Number(P.walletToman));
      const names = ms.map((m) => esc(m.name)).join(" · ");
      const feats = [
        t(num(ms.length) + " مدل قوی در یک جا و سوئیچ آزاد بینشون", num(ms.length) + " top models in one place, switch freely"),
        t(num(credits) + " اعتبار برای یک ماه (هزینه‌ی هر پیام بسته به مدل از اون کم می‌شه)", num(credits) + " credits for a month (each message spends by model)"),
        t("پرداخت تومانی و بدون کارت خارجی", "Pay in Toman, no foreign card needed"),
        t("تحلیل فایل‌ها و متن‌های خیلی بلند با مدل دلخواهت", "Analyze long files and texts with the model you pick"),
        t("خواندن عکس، جست‌وجوی وب، ساخت و ویرایش تصویر", "Image reading, web search, image creation and editing"),
        t("تصویر پریمیوم: " + num(P.limits.premiumImage) + " در کل دوره", "Premium images: " + P.limits.premiumImage + " per period"),
        t("حافظه‌ی گفتگو: " + num(P.limits.history) + " پیام · حافظه‌ی بلندمدت: " + num(Math.round((P.limits.note || 0) / 1000)) + " هزار کاراکتر", "Chat context: " + P.limits.history + " messages · long-term memory: " + Math.round((P.limits.note || 0) / 1000) + "K chars"),
        t("اعتبار مصرف‌نشده با تمدید منتقل می‌شه · بازگشت وجه ندارد", "Unused credit carries over on renewal · non-refundable"),
      ];
      return `<div class="pp-plan pl-pro"><span class="pp-badge bd-pro">${t("قوی‌ترین انتخاب", "The strongest choice")}</span>
        <div class="pp-pn">${esc(P.name)}</div>
        <p class="pp-lead">${t("قوی‌ترین هوش سوورنو، برای کارهایی که واقعاً مهم‌اند. بین ۱۰ مدل قدرتمند یکی را انتخاب کن و کارهای سنگین‌تر را با دقت بیشتری انجام بده؛ برای نوشتن، تحلیل، برنامه‌نویسی و ساخت سایت.", "The strongest Suvreno intelligence, for the work that really matters. Pick one of 10 powerful models and handle heavier tasks with more precision: writing, analysis, coding and building websites.")}</p>
        <div class="pp-pp"><b>${num(P.price)}</b> <span>${t("تومان", "Toman")}</span></div>
        <div class="pp-pd">${t(num(P.days) + " روزه · حدود " + num(perDay(P)) + " تومان در روز", P.days + " days · ≈ " + num(perDay(P)) + " Toman/day")}</div>
        <div class="pp-pt">${names}</div>
        <ul class="pp-fe">${feats.map((f) => `<li>✓ ${f}</li>`).join("")}</ul>
        <button class="pp-pay" type="button" data-plan="pro" id="ppPayPro">${btnLabel("pro")}</button></div>`;
    }
    function btnLabel(key) {
      if (key === "pro") return (!isPlus() || state.planKey === "pk") ? t("خرید Pro", "Buy Pro") : state.planKey === "pro" ? t("تمدید Pro", "Renew Pro") : t("ارتقا به Pro", "Upgrade to Pro");
      const P = plansOf()[key];
      const short = key === "p7" ? "Start" : key === "p30" ? "Plus Moon" : "Plus";
      if (!isPlus() || state.planKey === "pk") return t("خرید " + short, "Buy " + short);
      if (state.planKey === key) return t("تمدید " + short, "Renew " + short);
      if (key === "p14" && state.planKey === "p7") return t("ارتقا به Plus", "Upgrade to Plus");
      if (key === "p30" && (state.planKey === "p7" || state.planKey === "p14")) return t("ارتقا به Plus Moon", "Upgrade to Plus Moon");
      return t("افزودن " + num(P.days) + " روز (" + short + ")", "Add " + P.days + " days (" + short + ")");
    }
    function planCard(key, best) {
      const P = plansOf()[key], L = P.limits || {}, F = state.features || {};
      const soon = t("(به‌زودی)", "(soon)");
      const feats = [
        t("مدت: " + num(P.days) + " روز", "Duration: " + P.days + " days"),
        t(num(L.msg) + " پیام در روز", num(L.msg) + " messages/day"),
        t(num(L.gen) + " ساخت تصویر در روز", num(L.gen) + " image creations/day"),
        t(num(L.edit) + " ویرایش تصویر در روز", num(L.edit) + " image edits/day"),
        t(num(L.search) + " جست‌وجوی وب در روز (بدون کسر از اعتبار)", num(L.search) + " web searches/day (no wallet cost)"),
        t(num(L.pmsg) + " پیام پریمیوم در روز (جزو همین پیام‌های روزانه) " + (F.premiumText ? "" : soon), num(L.pmsg) + " premium text msgs/day (part of your daily messages) " + (F.premiumText ? "" : soon)),
        t(num(L.premiumImage) + " تصویر پریمیوم در کل دوره، نه روزانه (ساخت کیفیت بالا + ویرایش؛ از سهمیه‌ی روزانه‌ی تصویر هم حساب می‌شه) " + ((F.premiumImage || F.premiumEdit) ? "" : soon), num(L.premiumImage) + " premium images per whole period, not daily (high-quality create + edit; also counts toward the daily image limit) " + ((F.premiumImage || F.premiumEdit) ? "" : soon)),
        t("اعتبار کیف پول: " + num(P.walletToman) + " تومان (فقط برای متن/تصویر پریمیوم و ساخت/ویرایش تصویر)", "Wallet credit: " + num(P.walletToman) + " Toman (only for premium text/images and image create/edit)"),
        t("حافظه‌ی گفتگو: " + num(L.history) + " پیام", "Chat context: " + num(L.history) + " messages"),
        t("حافظه‌ی بلندمدت: " + num(Math.round((L.note || 0) / 1000)) + " هزار کاراکتر", "Long-term memory: " + Math.round((L.note || 0) / 1000) + "K chars"),
      ];
      const C = state.costs || {}, cap = (v) => v == null ? "" : t("≈ " + num(v) + " اعتبار", "≈ " + num(v) + " credits");
      const featsC = !F.creditMode ? null : [
        t("مدت: " + num(P.days) + " روز", "Duration: " + P.days + " days"),
        t("اعتبار: " + num(P.walletToman) + " (هزینه‌ی هر کار از اون کم می‌شه)", "Credit: " + num(P.walletToman) + " (every action spends it)"),
        t("هر پیام چت " + cap(C.chat) + " (بسته به طول و سختی)", "Each chat message " + cap(C.chat) + " (by length & difficulty)"),
        t("ساخت تصویر " + cap(C.gen) + "؛ کیفیت بالا " + cap(C.genQ), "Image creation " + cap(C.gen) + "; high quality " + cap(C.genQ)),
        t("ویرایش تصویر " + cap((F.premiumImage || F.premiumEdit) ? C.premiumImg : C.edit), "Image edit " + cap((F.premiumImage || F.premiumEdit) ? C.premiumImg : C.edit)),
        t("جست‌وجوی وب " + cap(C.search) + " برای هر بار", "Web search " + cap(C.search) + " each"),
        t("اعتبار مصرف‌نشده با تمدید منتقل می‌شه", "Unused credit carries over when you renew"),
        t("حافظه‌ی گفتگو: " + num(L.history) + " پیام", "Chat context: " + num(L.history) + " messages"),
        t("حافظه‌ی بلندمدت: " + num(Math.round((L.note || 0) / 1000)) + " هزار کاراکتر", "Long-term memory: " + Math.round((L.note || 0) / 1000) + "K chars"),
      ];
      const tag = key === "p7"
        ? t("مناسب کسانی که می‌خوان امکانات پیشرفته‌ی Suvreno رو با هزینه‌ی کمتر تجربه کنن.", "For people who want to try Suvreno's advanced features at a lower cost.")
        : key === "p30"
          ? t("یک ماه کامل با سقف‌ها، اعتبار و تصویرهای پریمیوم بیشتر از Plus؛ برای کسی که نمی‌خواد هر دو هفته تمدید کنه.", "A full month with higher limits, more credit and more premium images than Plus, so you don't renew every two weeks.")
          : t("سقف‌های بالاتر، حافظه‌ی بیشتر و تصویرهای پریمیوم بیشتر برای استفاده‌ی جدی‌تر.", "Higher limits, more memory and more premium images for heavier use.");
      const cheaper = best && perDay(plansOf().p14) < perDay(plansOf().p7);
      return `<div class="pp-plan pl-${key}${best ? " best" : ""}">${(() => { const b = key === "p7" ? ["شروع ارزان", "Cheap start"] : key === "p30" ? ["یک ماه بی‌دغدغه", "A worry-free month"] : (cheaper ? ["ارزان‌تر در هر روز", "Cheaper per day"] : ["پیشنهاد ما", "Our pick"]); return `<span class="pp-badge bd-${key}">${t(b[0], b[1])}</span>`; })()}
        <div class="pp-pn">${esc(P.name)}</div>
        ${(() => { const pm = promoFor(key); return pm ? `<div class="pp-pp"><span class="pp-old">${num(pm.base)}</span><b>${num(pm.price)}</b> <span>${t("تومان", "Toman")}</span></div><div class="pp-off">${esc(pm.label)} · ${t(num(pm.percent) + "٪ تخفیف", pm.percent + "% off")}</div>` : `<div class="pp-pp"><b>${num(P.price)}</b> <span>${t("تومان", "Toman")}</span></div>`; })()}
        <div class="pp-pd">${t(num(P.days) + " روزه · حدود " + num(perDay(P)) + " تومان در روز", P.days + " days · ≈ " + num(perDay(P)) + " Toman/day")}</div>
        <div class="pp-pt">${tag}</div>
        <ul class="pp-fe">${(featsC || feats).map((f) => `<li>✓ ${f}</li>`).join("")}</ul>
        <button class="pp-pay${best ? "" : " alt"}" type="button" data-plan="${key}" id="${key === "p7" ? "ppPay7" : key === "p30" ? "ppPay30" : "ppPay"}">${btnLabel(key)}</button></div>`;
    }
function packCard(K) {
      const C = state.costs || {}, PP = state.packPlan || {}, L = PP.limits || {}, chat = Math.max(1, Number(C.chat) || 120);
      const msgsApprox = Math.floor(Number(K.credits) / chat), perK = Math.round(Number(K.price) / Number(K.credits) * 1000);
      const feats = [
        t(num(K.credits) + " اعتبار؛ هزینه‌ی هر کار از اون کم می‌شه", num(K.credits) + " credits; every action spends it"),
        t("بدون نیاز به اشتراک؛ " + num(K.days) + " روز بعد از تأیید پرداخت قابل استفاده‌ست", "No plan needed; usable for " + K.days + " days after your payment is confirmed"),
        t("هر پیام حدود " + num(chat) + " اعتبار (≈ " + num(msgsApprox) + " پیام)؛ تخمینی و بسته به طول و سختی پیام", "A message costs ≈ " + num(chat) + " credits (≈ " + num(msgsApprox) + " messages); estimate, depends on length & difficulty"),
        L.msg != null ? t("سقف‌های سبک‌تر از پلن‌ها: روزی " + num(L.msg) + " پیام، " + num(L.gen) + " ساخت و " + num(L.edit) + " ویرایش تصویر", "Lighter limits than plans: " + num(L.msg) + " messages, " + num(L.gen) + " image creations and " + num(L.edit) + " edits per day") : "",
        t("اگه مهلت تموم بشه، اعتبارِ مانده نمی‌سوزه؛ با خرید پلن یا بسته‌ی بعدی دوباره فعال می‌شه", "If the time runs out your leftover credit isn't lost; it comes back when you buy your next plan or pack"),
        t("بازگشت وجه ندارد", "Non-refundable"),
      ].filter(Boolean);
      return `<div class="pp-plan pp-pack">
        <div class="pp-pn">${esc(K.name)}</div>
        <div class="pp-pp"><b>${num(K.price)}</b> <span>${t("تومان", "Toman")}</span></div>
        <div class="pp-pd">${t(num(K.credits) + " اعتبار · " + num(K.days) + " روز مهلت · هر ۱٬۰۰۰ اعتبار " + num(perK) + " تومان", num(K.credits) + " credits · " + K.days + " days · " + num(perK) + " Toman per 1,000 credits")}</div>
        <ul class="pp-fe">${feats.map((f) => `<li>✓ ${f}</li>`).join("")}</ul>
        <button class="pp-pay alt" type="button" data-plan="${esc(K.key)}">${t("خرید اعتبار", "Buy credit")}</button></div>`;
    }
    function fillPacks() {
      const sec = page.querySelector("#ppPackSec"); if (!sec) return;
      const ks = packList();
      if (!ks.length) { sec.innerHTML = ""; return; }
      sec.innerHTML = `<div class="pp-sech">${t("اعتبار جداگانه (بدون اشتراک)", "Separate credit (no plan needed)")}</div>
        <div class="pp-sechs">${t("اگه اشتراک نمی‌خوای، فقط اعتبار بخر و هر وقت خواستی مصرف کن. هر بسته مهلت مخصوص خودش رو داره و محدودیت‌هاش از پلن‌ها سبک‌تره.", "Don't want a plan? Just buy credit and spend it whenever you like. Each pack has its own validity and lighter limits than the plans.")}</div>
        <div class="pp-packs">${ks.map(packCard).join("")}</div>`;
    }
    function fillPage() {
      page.dir = isEn() ? "ltr" : "rtl";
      page.querySelector("#ppPlans").innerHTML = planCard("p7", false) + planCard("p14", true) + planCard("p30", false) + proCard();
      fillPacks();
      page.querySelector("#ppPayNote").innerHTML = payNote();
      renderOrderBanner();
      page.querySelector("#ppRows").innerHTML = rows().map((r) => `<tr><td>${r[0]}</td><td class="fr">${r[1]}</td><td class="st">${r[2]}</td><td class="pl">${r[3]}</td><td class="mo">${r[4]}</td><td class="pr">${r[5]}</td></tr>`).join("");
      const s = page.querySelector("#ppStatus");
      if (isPlus()) {
        const d = Math.max(1, Math.ceil((state.expiresAt - Date.now()) / 864e5));
        const up = state.planKey === "p7" ? t(" اگه Plus بخری، بعد از تأیید پرداخت سقف‌های Plus اعمال می‌شه و روزها به انتهای اشتراک فعلی اضافه می‌شه.", " If you buy Plus, once your payment is confirmed the Plus limits apply and the days are added to the end of your current plan.") : "";
        if (state.planKey === "pk") s.innerHTML = `<div class="pp-status">✅ ${esc(t("اعتبار جداگانه‌ات فعاله؛ " + num(state.creditToman || 0) + " اعتبار و " + num(d) + " روز مانده. می‌تونی اعتبار بیشتری بخری یا پلن بگیری؛ اعتبار مانده‌ات می‌مونه.", "Your separate credit is active — " + num(state.creditToman || 0) + " credits and " + d + " days left. You can add more credit or buy a plan; your leftover credit stays."))}</div>`;
        else s.innerHTML = `<div class="pp-status">✅ ${esc(t(planLabel() + " فعاله؛ " + num(d) + " روز باقی مونده. تمدید، روزها رو به انتهای اشتراک فعلی اضافه می‌کنه.", planLabel() + " is active — " + d + " days left. Renewing adds days to the end of your current plan."))}${up}</div>`;
      } else s.innerHTML = "";
      fillExtra();
      renderSales();
    }
    function fillExtra() {
      const x = page.querySelector("#ppExtra"); if (!x) return;
      const L = state.limits || {}, u = state.used || {}, F = state.features || {};
      let h = "";
      if (isPlus()) {
        if (state.planKey === "pk" && state.creditState === "low") h += `<div class="pp-sec warn">${t("اعتبارت داره تموم می‌شه؛ برای ادامه یک بسته‌ی اعتباری یا پلن بخر.", "Your credit is running low; buy another credit pack or a plan to keep going.")}</div>`;
        if (F.creditMode && state.creditState === "empty") h += `<div class="pp-sec warn">${t("اعتبارت تموم شده؛ برای ادامه اشتراکت رو تمدید کن. اعتبار مصرف‌نشده با تمدید منتقل می‌شه.", "Your credit is used up; renew your plan to continue. Unused credit carries over on renewal.")}</div>`;
        else if (F.creditMode && state.creditState === "low") h += `<div class="pp-sec warn">${t("اعتبارت داره تموم می‌شه؛ پیام‌های بلند، تصویر و جست‌وجو اعتبار بیشتری می‌گیرن.", "Your credit is running low; long messages, images and searches cost more.")}</div>`;
        else if (state.creditState === "empty") h += `<div class="pp-sec warn">${t("اعتبار کیف پولت برای متن پریمیوم و ساخت/ویرایش تصویر کافی نیست؛ تا شارژ مجدد (تمدید)، تصویرها با سرویس رایگان (و سقف‌های رایگان) ساخته می‌شن و پیام‌ها با مدل استاندارد جواب داده می‌شن. جست‌وجوی وب به اعتبار ربطی نداره و با سهمیه‌ی روزانه‌ی پلنت کار می‌کنه.", "Your wallet credit is too low for premium text and image create/edit; until you renew, images come from the free service (with free limits) and replies use the standard model. Web search doesn't depend on credit and keeps working within your daily quota.")}</div>`;
        else if (state.creditState === "low") h += `<div class="pp-sec warn">${t("اعتبار کیف پولت کم شده؛ متن پریمیوم و تصویر پریمیوم ممکنه اجرا نشن و پاسخ با مدل استاندارد/FLUX داده بشه. جست‌وجوی وب به اعتبار ربطی نداره.", "Your wallet credit is running low; premium text and premium images may not run and the standard model/FLUX will be used. Web search doesn't depend on credit.")}</div>`;
        const pl = state.premiumImageLeft != null ? state.premiumImageLeft : state.premiumEditLeft;
        // اگه سرور نتونست مصرف رو بخونه، عدد «۰» نشون داده نمی‌شه (فقط نمایش؛ سقف واقعی همیشه در Worker اعمال می‌شه)
        const q = (v, mx) => (state.usageUnavailable ? "—" : num(v || 0)) + "/" + (mx != null ? num(mx) : "?");
        const lines = [
          t("پیام", "Messages") + ": " + q(u.msg, L.msg),
          t("تصویر", "Images") + ": " + q(u.gen, L.gen),
          t("ویرایش", "Edits") + ": " + q(u.edit, L.edit),
          t("جست‌وجوی وب", "Web search") + ": " + q(u.search, L.search),
        ];
        if (F.premiumText && L.pmsg != null) lines.push(t("پیام پریمیوم", "Premium msgs") + ": " + q(u.pmsg, L.pmsg));
        if (!F.creditMode) h += `<div class="pp-sec"><h3>${t("مصرف امروز (صفر شدن: ۰۰:۰۰ UTC)", "Today's usage (resets 00:00 UTC)")}</h3>${state.usageUnavailable ? t("⚠️ الان امکان خواندن مصرف نیست؛ بعداً دوباره نگاه کن.", "⚠️ Usage can't be read right now; check again later.") + "<br>" : ""}${lines.join(" · ")}`;
        if (!F.creditMode && F.premiumImage && pl != null) h += `<br>${t("تصویر پریمیومِ باقی‌مانده در این دوره (روزانه نیست)", "Premium images left this period (not daily)")}: ${num(pl)}${L.premiumImage != null ? "/" + num(L.premiumImage) : ""}`;
        h += (F.creditMode ? `<div class="pp-sec"><h3>${t("اعتبار باقی‌مانده", "Remaining credit")}</h3>${t("هر پیام و هر کار از این اعتبار کم می‌شه؛ با تمدید یا خرید بسته‌ی جدید، اعتبار مصرف‌نشده منتقل می‌شه.", "Every message and action spends this credit; unused credit carries over when you renew or buy a new pack.")}${state.planKey !== "pk" && Number(state.packUntil) > Date.now() ? "<br>" + t("اعتبار جداگانه‌ی خریداری‌شده‌ات تا " + num(Math.max(1, Math.ceil((Number(state.packUntil) - Date.now()) / 864e5))) + " روز دیگه هم بعد از پایان پلن قابل مصرفه.", "Your separate credit stays usable for " + Math.max(1, Math.ceil((Number(state.packUntil) - Date.now()) / 864e5)) + " more days even after your plan ends.") : ""}` : "") + `<br>${t("اعتبار کیف پول", "Wallet credit")}: ${num(state.creditToman || 0)} ${F.creditMode ? t("اعتبار", "credits") : t("تومان", "Toman")}</div>`;
        h += `<div class="pp-sec"><h3>${t("دستور دائمی", "Standing instruction")}</h3><textarea id="ppInstr" maxlength="600" placeholder="${t("مثلاً: همیشه کوتاه و بدون مقدمه جواب بده", "e.g. Always answer briefly, no preamble")}"></textarea><button id="ppInstrSave" type="button">${t("ذخیره", "Save")}</button></div>`;
        h += `<div class="pp-sec"><h3>${t("خروجی از گفتگوی فعلی", "Export current chat")}</h3><button id="ppExPdf" type="button">PDF</button><button id="ppExDoc" type="button">Word</button></div>`;
        if (state.refundable && !isIap()) h += `<div class="pp-sec"><h3>${t("تضمین بازگشت وجه", "Money-back guarantee")}</h3>${t("تا ۲۴ ساعت بعد از خرید و قبل از هر استفاده می‌تونی درخواست بازگشت وجه بدی؛ بعد از ثبت، مبلغ بعد از بررسی به کارتت برمی‌گرده.", "Within 24h of purchase and before any use you can request a refund; once submitted, the amount is returned to your card after review.")}<br><button class="gh" id="ppRefund" type="button">${t("درخواست بازگشت وجه", "Request refund")}</button></div>`;
      }
      x.innerHTML = h;
      const on = (id, fn) => { const e = x.querySelector(id); if (e) e.addEventListener("click", fn); };
      on("#ppExPdf", () => exportChat("pdf")); on("#ppExDoc", () => exportChat("doc"));
      on("#ppRefund", async (ev) => {
        const btn = ev.currentTarget;
        if (btn.disabled || !confirm(t("مطمئنی؟ اشتراکِ همین خرید بلافاصله لغو می‌شه.", "Are you sure? The plan from this purchase will be cancelled right away."))) return;
        btn.disabled = true; // جلوی دوبار کلیک؛ Worker هم درخواست تکراری رو اتمیک رد می‌کنه. هیچ پارامتری (شناسه/مبلغ) از این‌جا فرستاده نمی‌شه
        try { const r = await plusCall({ mode: "plus-refund" }); toast((r && r.message) || t("انجام نشد", "Failed"), 7000); await refreshStatus(); fillPage(); } catch { toast(t("انجام نشد؛ دوباره امتحان کن.", "Failed; try again.")); btn.disabled = false; }
      });
      const ta = x.querySelector("#ppInstr");
      if (ta) {
        plusCall({ mode: "plus-instr-get" }).then((r) => { if (r && r.ok) ta.value = r.text || ""; }).catch(() => {});
        on("#ppInstrSave", async () => { try { const r = await plusCall({ mode: "plus-instr-set", text: ta.value }); toast(r && r.ok ? t("ذخیره شد ✅", "Saved ✅") : (r.message || "Error")); } catch { toast(t("ذخیره نشد", "Not saved")); } });
      }
    }
    function chatHtml() {
      const out = [];
      document.querySelectorAll("#messages .message").forEach((m) => {
        if (m.classList.contains("am-thinking-row")) return;
        const b = m.querySelector(".bubble"); if (!b || !b.innerText.trim()) return;
        const who = m.classList.contains("user") ? t("من", "Me") : "Suvreno";
        const esc = b.innerText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
        out.push(`<p><b>${who}:</b><br>${esc}</p>`);
      });
      return out.join("");
    }
    function exportChat(kind) {
      const body = chatHtml();
      if (!body) { toast(t("گفتگویی برای خروجی گرفتن نیست.", "No chat to export.")); return; }
      const doc = `<html dir="${isEn() ? "ltr" : "rtl"}"><head><meta charset="utf-8"><title>Suvreno</title><style>body{font-family:Tahoma,Arial;line-height:1.9;padding:24px}p{margin:0 0 14px}</style></head><body><h2>Suvreno</h2>${body}</body></html>`;
      if (kind === "doc") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\ufeff", doc], { type: "application/msword" }));
        a.download = "suvreno-chat.doc"; document.body.appendChild(a); a.click(); a.remove();
      } else {
        const w = window.open("", "_blank");
        if (!w) { toast(t("پنجره‌ی چاپ مسدود شد؛ اجازه بده و دوباره امتحان کن.", "Popup blocked; allow it and retry.")); return; }
        w.document.write(doc); w.document.close(); setTimeout(() => w.print(), 400);
      }
    }
    function openPage() {
      if (!page) buildPage();
      acctData = null; fillPage(); page.classList.add("open"); document.body.style.overflow = "hidden";
      refreshStatus().then(() => page && fillPage());
    }
    function closePage() { if (page) page.classList.remove("open"); document.body.style.overflow = ""; }
    /* ---------- پرداخت کارت‌به‌کارت (تأیید دستی) ----------
       فرانت فقط «درخواست» می‌فرسته؛ مبلغ، شماره کارت، کد سفارش و وضعیت همه از Worker میاد (state.card / state.cardOrder از /plus-status). */
    let cardEl = null, cardPoll = 0, cardEditing = false;
    const cardMode = () => (state.payMode || "card") !== "zarinpal";
        /* پرداخت درون‌برنامه‌ای فروشگاه: مایکت یا بازار (هر کدام فقط در نسخه‌ی خودش true می‌شود). در بقیه‌ی نسخه‌ها و وب: "" */
    const iapStore = () => { try { const n = window.SuvrenoNative; if (!n) return ""; if (typeof n.isMyket === "function" && n.isMyket() === true && typeof n.myketPurchase === "function") return "myket"; if (typeof n.isBazaar === "function" && n.isBazaar() === true && typeof n.bazaarPurchase === "function") return "bazaar"; } catch {} return ""; };
    const isIap = () => !!iapStore();
    const iapName = () => iapStore() === "bazaar" ? t("بازار", "Bazaar") : t("مایکت", "Myket");
    const iapBuy = (sku, payload) => { const n = window.SuvrenoNative, st = iapStore(); return st === "bazaar" ? n.bazaarPurchase(sku, payload) : n.myketPurchase(sku, payload); };
    const iapConsume = (tok) => { try { const n = window.SuvrenoNative, st = iapStore(); if (st === "bazaar") n.bazaarConsume && n.bazaarConsume(tok); else n.myketConsume && n.myketConsume(tok); } catch {} };
    const MYKET_SKU_BASE = { p7: "suvreno_start", p14: "suvreno_plus", p30: "suvreno_plus_moon", pro: "suvreno_pro" }; // pro/p30: باید با MYKET_SKU_P30 در Worker و شناسه‌ی محصول پنل مایکت یکی باشه
    /* بازار: محصول «suvreno_start» در پنل بازار به‌اشتباه «اشتراک مدت‌دار» ساخته شده و قابل حذف نیست؛ پس برای Start در بازار شناسه‌ی «یک‌بار خرید»ِ جدید استفاده می‌شود */
    const iapSkus = () => (iapStore() === "bazaar" ? { p7: "suvreno_start_7d", p14: "suvreno_plus", p30: "suvreno_plus_moon", pro: "suvreno_pro" } : MYKET_SKU_BASE);
    const MYKET_PACK_SKU = { c5: "suvreno_credit_c5", c10: "suvreno_credit_c10", c20: "suvreno_credit_c20" }; // باید با شناسه‌ی محصولات پنل مایکت و Secretهای MYKET_SKU_C5/C10/C20 یکی باشه
    const faToEn = (s) => String(s || "").replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
    const fmtCard = (n) => String(n || "").replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 ").trim();
    const dismissedOrder = () => { try { return localStorage.getItem("SUV_ORDER_DISMISS") || ""; } catch { return ""; } };
    const dismissOrder = (id) => { try { localStorage.setItem("SUV_ORDER_DISMISS", id); } catch {} };
    const payNote = () => isIap()
      ? t("پرداخت از طریق درگاه پرداخت درون‌برنامه‌ای " + iapName() + " انجام می‌شه. بعد از انتخاب پلن، پنجره‌ی پرداخت " + iapName() + " باز می‌شه و بعد از پرداختِ موفق و تأییدش، پلنت خودکار فعال می‌شه. اگه پرداخت کامل نشه یا لغو بشه، پلن فعال نمی‌شه و حسابت مثل قبل می‌مونه.",
          "Payment is made through " + iapName() + "'s in-app payment. After choosing a plan, the " + iapName() + " payment window opens, and once the payment succeeds and is confirmed your plan activates automatically. If the payment isn't completed or is cancelled, no plan is activated and your account stays as it was.")
      : cardMode()
      ? t("پرداخت به‌صورت کارت‌به‌کارت انجام می‌شه: بعد از انتخاب پلن یا بسته‌ی اعتباری، مبلغ، شماره کارت و کد پیگیری سفارش رو می‌بینی. بعد از واریز و زدنِ «پرداخت کردم»، واریزت خودکار بررسی می‌شه و اگه تأیید بشه پلنت همون لحظه فعال می‌شه؛ در غیر این صورت بررسی دستی انجام می‌شه و پلنت در عرض چند ساعت فعال می‌شه. مبلغ رو دقیقاً همونی که نشون داده می‌شه بزن. فقط ۴ رقم آخر کارتت یا شماره پیگیری بانکی لازمه؛ هیچ‌وقت رمز یا CVV2 نمی‌خوایم. اگه پرداخت تأیید نشه، حسابت رایگان می‌مونه.",
          "Payment is by card-to-card transfer: after choosing a plan you'll see the amount, the card number and your order's tracking code. After you transfer and tap “I paid”, the deposit is checked automatically and your plan activates right away if it is confirmed; otherwise it is reviewed manually and activated within a few hours. Send exactly the amount shown. We only need the last 4 digits of your card or the bank tracking number — never your PIN or CVV2. If the payment can't be confirmed, your account stays on the free plan.")
      : t("پرداخت روی صفحه‌ی امن درگاه زرین‌پال انجام می‌شه و Suvreno به شماره کارتت دسترسی نداره. پلن فقط بعد از تأیید واقعی پرداخت فعال می‌شه؛ اگه پرداخت کامل نشه، حسابت رایگان می‌مونه.",
          "Payment happens on the ZarinPal gateway's secure page; Suvreno never sees your card. Your plan activates only after payment is truly confirmed; otherwise your account stays on the free plan.");
    async function copyText(v, msg) {
      try { await navigator.clipboard.writeText(String(v)); toast(msg || t("کپی شد ✅", "Copied ✅")); } catch { toast(String(v), 9000); }
    }
    /* ۱۰ دقیقه‌ی اول هر ۵ ثانیه (تأیید خودکار با پیامک بانک)، بعد از اون هر ۳۰ ثانیه */
    const autoChecking = (o) => Date.now() - (Number(o && o.submittedAt) || 0) < 600000;
    function startCardPoll() { stopCardPoll(); let n = 0; cardPoll = 1; const tick = () => { cardPoll = setTimeout(async () => { if (!document.hidden && !cardEditing) await refreshStatus(); n++; if (cardPoll) tick(); }, n < 120 ? 5000 : 30000); }; tick(); }
    function stopCardPoll() { if (cardPoll) { clearTimeout(cardPoll); clearInterval(cardPoll); cardPoll = 0; } }
    function closeCardSheet() { stopCardPoll(); cardEditing = false; if (cardEl) { cardEl.remove(); cardEl = null; } }
    function payForm(o, withCancel) {
      return `<div class="pc-step"><h4>${t("۲) بعد از واریز، اینجا اعلام کن", "2) After transferring, tell us here")}</h4>
        <div class="pc-lbl">${t("۴ رقم آخر کارتی که ازش واریز کردی", "Last 4 digits of the card you paid from")}</div>
        <input id="pcCard4" class="pc-in" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="1234" value="${esc(o.payerCard4 || "")}">
        <div class="pc-lbl">${t("یا شماره پیگیری بانکی (اگه ۴ رقم رو نوشتی لازم نیست)", "Or the bank tracking number (not needed if you entered the 4 digits)")}</div>
        <input id="pcRef" class="pc-in" inputmode="text" maxlength="32" autocomplete="off" placeholder="" value="${esc(o.bankRef || "")}">
        <button class="pc-go" type="button" data-a="submit">${t("پرداخت کردم", "I paid")}</button>
        ${withCancel ? `<button class="pc-go pc-gh" type="button" data-a="cancel">${t("لغو سفارش", "Cancel order")}</button>` : `<button class="pc-go pc-gh" type="button" data-a="stopedit">${t("برگشت", "Back")}</button>`}
      </div>`;
    }
    function renderCardSheet() {
      if (!cardEl) return;
      const o = state.cardOrder;
      if (!o || (o.status === "rejected" && dismissedOrder() === o.id)) { closeCardSheet(); return; }
      const card = state.card || {};
      const cp = (label, val, copyVal, extra) => `<div class="pc-row"><div><div class="pc-lbl">${label}</div><div class="pc-val">${val}</div>${extra || ""}</div><button class="pc-cp" type="button" data-a="copy" data-v="${esc(copyVal)}">${t("کپی", "Copy")}</button></div>`;
      let body = "";
      if (o.status === "awaiting" || (o.status === "submitted" && cardEditing)) {
        body = `<div class="pc-step"><h4>${t("۱) مبلغ رو کارت‌به‌کارت کن", "1) Transfer the amount card-to-card")}</h4>
          ${cp(t("مبلغ", "Amount"), num(o.amount) + " " + t("تومان", "Toman"), String(o.amount), `<div class="pc-lbl">${t("معادل " + num(o.amount * 10) + " ریال (اگه بانکت ریالی می‌خواد)", "= " + num(o.amount * 10) + " Rial (if your bank asks in Rial)")}</div><div class="pc-lbl" style="margin-top:4px">${t("⚠️ دقیقاً همین مبلغ رو بزن (رقم‌های آخرش برای تشخیص خودکار پرداخت توئه) و فقط کارت‌به‌کارت.", "⚠️ Send exactly this amount (its last digits identify your payment) and use card-to-card only.")}</div>`)}
          ${cp(t("شماره کارت مقصد", "Destination card"), esc(fmtCard(card.number)), String(card.number || ""), card.holder ? `<div class="pc-lbl">${t("به نام ", "Holder: ")}${esc(card.holder)}</div>` : "")}
          ${cp(t("کد پیگیری سفارش", "Order tracking code"), esc(o.code), o.code, `<div class="pc-lbl">${t("مخصوص همین سفارشه. اگه بانکت بخش «توضیحات/شرح» داره، کد رو اونجا بنویس.", "Specific to this order. If your bank has a description field, write it there.")}</div>`)}
        </div>` + payForm(o, o.status === "awaiting");
      } else if (o.status === "submitted") {
        body = `<div class="pc-step okc"><h4>${autoChecking(o) ? t("🔎 در حال بررسی پرداخت…", "🔎 Checking your payment…") : t("⏳ پرداختت ثبت شد و در صف بررسیه", "⏳ Payment submitted and in the review queue")}</h4>
          ${autoChecking(o) ? t("واریز با مبلغ دقیق " + num(o.amount) + " تومان داره بررسی می‌شه. اگه تأیید بشه، " + (isPackOrder(o) ? "اعتبارت" : "پلنت") + " همین‌جا و همون لحظه فعال می‌شه؛ این صفحه رو نبند.", "Looking for your exact deposit of " + num(o.amount) + " Toman. If it is confirmed, your " + (isPackOrder(o) ? "credit" : "plan") + " activates right here, right away; keep this page open.") : t("هنوز واریزی با مبلغ دقیق " + num(o.amount) + " تومان تأیید نشد. اگه با پایا/ساتنا یا از بانک دیگه‌ای فرستادی ممکنه دیر برسه، یا شاید مبلغ دقیق نبوده. سفارشت توی صف بررسی دستیه و " + (isPackOrder(o) ? "اعتبارت" : "پلنت") + " بعد از تأیید در عرض چند ساعت فعال می‌شه (اگه واریز پیدا نشه، دلیلش همین‌جا نوشته می‌شه). لازم نیست این صفحه باز بمونه.", "Your exact deposit of " + num(o.amount) + " Toman hasn't been confirmed yet. It may be late if sent via Paya/Satna or the amount may not have been exact. Your order is in the manual review queue and your " + (isPackOrder(o) ? "credit" : "plan") + " activates within a few hours after confirmation (if no deposit is found, the reason will be shown here). You don't need to keep this page open.")}
          <div class="pc-lbl" style="margin-top:8px">${t("کد سفارش", "Order code")}: <b dir="ltr">${esc(o.code)}</b>${o.payerCard4 ? " · " + t("۴ رقم آخر کارت", "Card last 4") + ": <b dir=\"ltr\">" + esc(o.payerCard4) + "</b>" : ""}${o.bankRef ? " · " + t("پیگیری بانکی", "Bank ref") + ": <b dir=\"ltr\">" + esc(o.bankRef) + "</b>" : ""}</div>
        </div>
        <button class="pc-go" type="button" data-a="refresh">${t("بروزرسانی وضعیت", "Refresh status")}</button>
        <button class="pc-go pc-gh" type="button" data-a="edit">${t("اصلاح اطلاعات واردشده", "Edit submitted info")}</button>`;
      } else if (o.status === "rejected") {
        body = `<div class="pc-step warn"><h4>${t("❌ پرداخت تأیید نشد", "❌ Payment not confirmed")}</h4>
          ${o.decisionNote ? esc(o.decisionNote) + "<br>" : ""}${t("اگه واقعاً واریز کردی، یک سفارش جدید بساز و شماره پیگیری بانکی رو هم وارد کن؛ یا به suvreno.ir@gmail.com پیام بده.", "If you did transfer the money, create a new order and enter the bank tracking number too; or email suvreno.ir@gmail.com.")}</div>
        <button class="pc-go" type="button" data-a="dismiss">${t("فهمیدم", "Got it")}</button>`;
      }
      cardEl.querySelector(".pc-box").innerHTML = `<button class="pc-x" type="button" data-a="close" aria-label="close">×</button>
        <div class="pc-h">${t("پرداخت کارت‌به‌کارت", "Card-to-card payment")}</div>
        <div class="pc-sub">${esc(o.planName || "")} · ${num(o.amount)} ${t("تومان", "Toman")}</div>${body}
        <div class="pc-note">${isPackOrder(o) ? t("اعتبارت بعد از بررسی و تأیید پرداخت اضافه می‌شه (معمولاً در عرض چند ساعت). ما هیچ‌وقت رمز یا CVV2 کارتت رو نمی‌خوایم.", "Your credit is added after the payment is reviewed and confirmed (usually within a few hours). We never ask for your PIN or CVV2.") : t("پلن بعد از بررسی و تأیید پرداخت فعال می‌شه (معمولاً در عرض چند ساعت). ما هیچ‌وقت رمز یا CVV2 کارتت رو نمی‌خوایم.", "Your plan is activated after the payment is reviewed and confirmed (usually within a few hours). We never ask for your PIN or CVV2.")}</div>`;
    }
    function openCardSheet() {
      if (!state.cardOrder || isIap()) return;
      if (!cardEl || !cardEl.isConnected) {
        cardEl = document.createElement("div"); cardEl.className = "pc-ov"; cardEl.dir = isEn() ? "ltr" : "rtl";
        cardEl.innerHTML = '<div class="pc-box"></div>';
        document.body.appendChild(cardEl);
        cardEl.addEventListener("click", async (ev) => {
          if (ev.target === cardEl) { closeCardSheet(); return; }
          const b = ev.target && ev.target.closest ? ev.target.closest("[data-a]") : null;
          if (!b || b.disabled) return;
          const a = b.getAttribute("data-a"), o = state.cardOrder;
          if (a === "close") closeCardSheet();
          else if (a === "copy") copyText(b.getAttribute("data-v"));
          else if (a === "refresh") { b.disabled = true; await refreshStatus(); if (b.isConnected) b.disabled = false; }
          else if (a === "edit") { cardEditing = true; renderCardSheet(); }
          else if (a === "stopedit") { cardEditing = false; renderCardSheet(); }
          else if (a === "dismiss" && o) { dismissOrder(o.id); closeCardSheet(); renderOrderBanner(); renderBox(); }
          else if (a === "cancel" && o) {
            if (!confirm(t("سفارش لغو بشه؟ اگه هنوز واریز نکردی مشکلی نیست.", "Cancel this order? Fine if you haven't paid yet."))) return;
            b.disabled = true;
            try { const r = await plusCall({ mode: "plus-card-cancel", orderId: o.id }); if (!(r && r.ok)) toast((r && r.message) || t("انجام نشد", "Failed")); } catch { toast(t("انجام نشد؛ دوباره امتحان کن.", "Failed; try again.")); }
            await refreshStatus(); if (state.cardOrder && state.cardOrder.id === o.id) { state.cardOrder = null; } closeCardSheet(); renderOrderBanner(); renderBox();
          }
          else if (a === "submit" && o) {
            const c4 = faToEn((cardEl.querySelector("#pcCard4") || {}).value).replace(/\D/g, "");
            const ref = faToEn((cardEl.querySelector("#pcRef") || {}).value).replace(/\s/g, "");
            if (!c4 && !ref) { toast(t("۴ رقم آخر کارت یا شماره پیگیری بانکی رو وارد کن.", "Enter the last 4 card digits or the bank tracking number.")); return; }
            if (c4 && c4.length !== 4) { toast(t("۴ رقم آخر کارت باید دقیقاً ۴ رقم باشه.", "The card digits must be exactly 4.")); return; }
            b.disabled = true; const old = b.textContent; b.textContent = t("در حال ثبت...", "Submitting...");
            try {
              const r = await plusCall({ mode: "plus-card-submit", orderId: o.id, payerCard4: c4, bankRef: ref }, 20000);
              if (r && r.ok && r.approved) { cardEditing = false; await refreshStatus(); closeCardSheet(); renderOrderBanner(); renderBox(); return; }
              if (r && r.ok && r.order) {
                state.cardOrder = r.order; cardEditing = false;
                try { localStorage.setItem("SUV_PLUS_STATE", JSON.stringify(state)); } catch {}
                toast(t("پرداختت ثبت شد ✅ در حال بررسی خودکار…", "Payment submitted ✅ Checking it automatically…"), 6000);
                renderCardSheet(); renderOrderBanner(); renderBox(); startCardPoll();
                return;
              }
              toast((r && r.message) || t("ثبت نشد؛ دوباره امتحان کن.", "Couldn't submit; try again."), 6000);
            } catch { toast(t("ثبت نشد؛ اتصال رو چک کن و دوباره امتحان کن.", "Couldn't submit; check your connection and retry."), 6000); }
            if (b.isConnected) { b.disabled = false; b.textContent = old; }
          }
        });
      }
      renderCardSheet();
      if (cardEl && state.cardOrder && state.cardOrder.status === "submitted") startCardPoll();
    }
    async function payCard(plan, b) {
      paying = true; b.disabled = true; b.textContent = t("در حال ساخت سفارش...", "Creating your order...");
      try {
        const r = await plusCall({ mode: "plus-card-create", plan, code: (!isPackOrder({ plan }) && discPrev[plan]) ? discCode : "" }, 20000);
        if (r && r.order) {
          state.cardOrder = r.order; if (r.card) state.card = r.card; cardEditing = false;
          try { localStorage.setItem("SUV_PLUS_STATE", JSON.stringify(state)); } catch {}
          renderBox(); renderOrderBanner(); openCardSheet();
          if (r.ok === false && r.message) toast(r.message, 6000);
        } else toast((r && r.message) || t("ساخت سفارش انجام نشد؛ دوباره امتحان کن.", "Couldn't create the order; try again."), 5000);
      } catch { toast(t("ساخت سفارش انجام نشد؛ دوباره امتحان کن.", "Couldn't create the order; try again.")); }
      paying = false;
      fillPage();
    }
    function renderOrderBanner() {
      const el = page && page.querySelector("#ppOrder"); if (!el) return;
      if (isIap()) { el.innerHTML = ""; return; }
      const o = state.cardOrder;
      if (!o || (o.status === "rejected" && dismissedOrder() === o.id)) { el.innerHTML = ""; return; }
      const nm = esc(o.planName || "");
      if (o.status === "awaiting") el.innerHTML = `<div class="pp-sec warn">${t("یه سفارش پرداخت باز داری: " + nm + " · " + num(o.amount) + " تومان. اگه واریز کردی، «ادامه پرداخت» رو بزن و اعلام کن.", "You have an open payment order: " + nm + " · " + num(o.amount) + " Toman. If you've transferred, tap “Continue” and submit it.")}<br><button type="button" data-oa="open">${t("ادامه پرداخت", "Continue payment")}</button></div>`;
      else if (o.status === "submitted") el.innerHTML = `<div class="pp-sec okc">${t("⏳ پرداخت " + nm + " در حال بررسیه؛ اگه واریز تأیید بشه همون لحظه فعال می‌شه، وگرنه تا چند ساعت.", "⏳ Your " + nm + " payment is being checked; it activates right away once the deposit is confirmed, otherwise within a few hours.")}<br><button type="button" data-oa="open">${t("مشاهده وضعیت", "View status")}</button></div>`;
      else if (o.status === "rejected") el.innerHTML = `<div class="pp-sec warn">${t("❌ پرداخت تأیید نشد.", "❌ Payment wasn't confirmed.")} ${esc(o.decisionNote || "")}<br><button type="button" data-oa="open">${t("جزئیات", "Details")}</button><button type="button" class="gh" data-oa="dismiss">${t("فهمیدم", "Got it")}</button></div>`;
      else el.innerHTML = "";
    }
    let paying = false;
    async function pay(planArg) {
      const isPk = packList().some((k) => k.key === planArg);
      const plan = isPk ? String(planArg) : planArg === "p7" ? "p7" : planArg === "p30" ? "p30" : (planArg === "pro" && proOn()) ? "pro" : "p14"; // فقط کلید پلن/بسته فرستاده می‌شه؛ قیمت و مدت همیشه در Worker تعیین می‌شن
      const b = page.querySelector('button[data-plan="' + plan + '"]');
      if (paying || !b) return;
      if (!findToken()) {
        toast(t("برای خرید اول وارد حساب Suvreno شو 🔒", "Please sign in to Suvreno first 🔒"));
        setTimeout(() => { location.href = "login.html"; }, 1200);
        return;
      }
      if (isIap()) return isPk ? payMyketPack(plan, b) : payMyket(plan, b);
      if (isPk && !cardMode()) { toast(t("خرید اعتبار جداگانه فعلاً فقط با کارت‌به‌کارت ممکنه.", "Separate credit can only be bought by card-to-card for now.")); return; }
      if (cardMode()) return payCard(plan, b);
      paying = true; b.disabled = true; b.textContent = t("در حال اتصال به درگاه...", "Connecting to gateway...");
      try {
        const r = await plusCall({ mode: "plus-checkout", plan }, 20000);
        if (r && r.ok && typeof r.url === "string" && r.url.indexOf("https://www.zarinpal.com/pg/StartPay/") === 0) { location.href = r.url; return; }
        toast((r && r.message) || t("اتصال به درگاه انجام نشد؛ دوباره امتحان کن.", "Couldn't reach the gateway; try again."));
      } catch { toast(t("اتصال به درگاه انجام نشد؛ دوباره امتحان کن.", "Couldn't reach the gateway; try again.")); }
      paying = false;
      fillPage();
    }
    /* ---------- پرداخت درون‌برنامه‌ای مایکت (فقط وقتی اپ مایکتی است) ----------
       اپِ نیتیو بعد از پایان پرداخت، window.__suvMyketResult({ok, sku, token, message}) رو صدا می‌زنه.
       پلن فقط وقتی فعال می‌شه که Worker از سرور مایکت تأیید بگیره؛ توکنِ تأییدنشده در حافظه می‌مونه و دوباره تلاش می‌شه. */
    const MYKET_PENDING = "SUV_MYKET_PENDING";
    const myketPackOf = (sku) => { for (const k in MYKET_PACK_SKU) if (MYKET_PACK_SKU[k] === sku) return k; return ""; };
    const myketPlanOf = (sku) => { const m = iapSkus(); return sku === m.p7 ? "p7" : sku === m.p14 ? "p14" : sku === m.p30 ? "p30" : sku === m.pro ? "pro" : ""; };
    const getPending = () => { try { const v = JSON.parse(localStorage.getItem(MYKET_PENDING) || "null"); return v && v.sku && v.token ? v : null; } catch { return null; } };
    const setPending = (v) => { try { v ? localStorage.setItem(MYKET_PENDING, JSON.stringify(v)) : localStorage.removeItem(MYKET_PENDING); } catch {} };
    let myketVerifying = false, myketTimer = 0;
    function myketDone() { paying = false; if (myketTimer) { clearTimeout(myketTimer); myketTimer = 0; } try { fillPage(); } catch {} }
    async function myketVerify(it, quiet) {
      if (myketVerifying) return false;
      myketVerifying = true;
      try {
        const r = await plusCall(it.pack ? { mode: "plus-myket-verify", store: iapStore() || "myket", pack: it.pack, sku: it.sku, purchaseToken: it.token } : { mode: "plus-myket-verify", store: iapStore() || "myket", plan: it.plan, sku: it.sku, purchaseToken: it.token }, 30000);
        if (r && r.ok) {
          setPending(null);
          if (r.consumed === false) { iapConsume(it.token); }
          await refreshStatus();
          toast(it.pack ? t("✨ پرداختت تأیید شد و اعتبار اضافه شد!", "✨ Your payment was confirmed and credit was added!") : t("✨ پرداختت تأیید شد و پلنت فعال شد!", "✨ Your payment was confirmed and your plan is active!"), 6000);
          return true;
        }
        const code = r && r.error;
        if (code === "PAY_NOT_PAID" || code === "INVALID_PLAN" || code === "INVALID_TOKEN" || code === "TOKEN_USED") setPending(null);
        if (!quiet || code === "PAY_NOT_PAID") toast((r && r.message) || t("تأیید پرداخت انجام نشد؛ دوباره امتحان کن.", "Couldn't confirm the payment; try again."), 6000);
      } catch {
        if (!quiet) toast(t("اتصال برقرار نشد؛ پرداختت از بین نمی‌ره و دوباره تأیید می‌شه.", "Connection failed; your payment isn't lost and will be re-checked."), 6000);
      } finally { myketVerifying = false; }
      return false;
    }
    window.__suvIapResult = window.__suvMyketResult = async (res) => {
      try {
        if (typeof res === "string") { try { res = JSON.parse(res); } catch { res = null; } }
        if (!res || !res.ok || !res.sku || !res.token) {
          myketDone();
          if (!res || !res.silent) toast((res && res.message) || t("پرداخت انجام نشد یا لغو شد؛ پلنی فعال نشد.", "Payment wasn't completed or was cancelled; no plan was activated."), 5000);
          return;
        }
        const plan = myketPlanOf(String(res.sku)), pack = plan ? "" : myketPackOf(String(res.sku));
        if (!plan && !pack) { myketDone(); return; }
        const it = pack ? { pack, sku: String(res.sku), token: String(res.token) } : { plan, sku: String(res.sku), token: String(res.token) };
        setPending(it);
        if (!findToken()) { myketDone(); if (!res.recovered) toast(t("برای فعال‌شدن پلن اول وارد حساب Suvreno شو؛ پرداختت از بین نمی‌ره.", "Sign in to Suvreno to activate your plan; your payment isn't lost."), 6000); return; }
        await myketVerify(it, !!res.recovered);
        myketDone();
      } catch { myketDone(); }
    };
    function retryMyketPending() { const it = getPending(); if (it && findToken() && isIap()) myketVerify(it, true); }
    async function payMyketPack(key, b) {
      const sku = MYKET_PACK_SKU[key]; if (!sku || !b) return;
      paying = true; b.disabled = true; b.textContent = t("در حال باز کردن پرداخت " + iapName() + "...", "Opening " + iapName() + " payment...");
      const payload = "suv" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      let started = false;
      try { started = iapBuy(sku, payload) !== false; } catch {}
      if (!started) { toast(t("پرداخت " + iapName() + " باز نشد؛ مطمئن شو " + iapName() + " نصب و به‌روز است و دوباره امتحان کن.", "Couldn't open " + iapName() + " payment; make sure it is installed and up to date, then try again."), 6000); myketDone(); return; }
      myketTimer = setTimeout(() => { if (paying) myketDone(); }, 240000);
    }
    async function payMyket(plan, b) {
      paying = true; b.disabled = true; b.textContent = t("در حال باز کردن پرداخت " + iapName() + "...", "Opening " + iapName() + " payment...");
      const payload = "suv" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      let started = false;
      try { started = iapBuy(iapSkus()[plan], payload) !== false; } catch {}
      if (!started) { toast(t("پرداخت " + iapName() + " باز نشد؛ مطمئن شو " + iapName() + " نصب و به‌روز است و دوباره امتحان کن.", "Couldn't open " + iapName() + " payment; make sure it is installed and up to date, then try again."), 6000); myketDone(); return; }
      myketTimer = setTimeout(() => { if (paying) myketDone(); }, 240000);
    }
    setTimeout(() => { try { retryMyketPending(); } catch {} }, 5000);
    /* اگر تأییدِ خرید (به‌خاطر قطعی اینترنت/سرور) انجام نشد، تا وقتی خرید در انتظار هست هر یک دقیقه و هر بار که به اپ برمی‌گردی دوباره تلاش می‌شه */
    setInterval(() => { try { if (getPending() && !document.hidden) retryMyketPending(); } catch {} }, 60000);
    document.addEventListener("visibilitychange", () => { try { if (!document.hidden && getPending()) setTimeout(retryMyketPending, 1500); } catch {} });
    window.SuvrenoPlus = { open: openPage, upsell: () => { try { upsell(); } catch {} }, promo: () => { try { promoBar(true); } catch {} } };

    /* ---------- پیشنهاد خرید وقتی کاربر رایگان به سقف می‌خوره ---------- */
    const LIMIT_CODES = new Set(["QUOTA_EXCEEDED", "IMAGE_GEN_QUOTA_EXCEEDED", "IMAGE_EDIT_QUOTA_EXCEEDED", "IMAGE_UPLOAD_QUOTA_EXCEEDED", "FILE_UPLOAD_QUOTA_EXCEEDED", "TTS_QUOTA_EXCEEDED", "SEARCH_QUOTA_EXCEEDED", "WEB_SEARCH_QUOTA_EXCEEDED"]);
    let lastSheet = 0, adN = 0;
    /* متن‌های تبلیغ اشتراک (Start و Plus) — با هر بار نمایش، یکی از این‌ها می‌آید */
    const AD_LIMIT = [
      ["به سقف روزانه‌ی پلن رایگان رسیدی 😅 با اشتراک <b>Start</b> یا <b>Plus</b> سقف پیام، ساخت تصویر و جست‌وجوی وب خیلی بالاتر می‌ره و وسط حرف قطع نمی‌شی ✨", "You've hit the free daily limit 😅 With <b>Start</b> or <b>Plus</b> you get much higher message, image and web-search limits ✨"],
      ["سقف امروزت پر شد. با <b>Suvreno Plus</b> مدل‌های قوی‌تر، تصویرهای باکیفیت‌تر و سقف خیلی بیشتر داری 🚀 اشتراک <b>Start</b> هم برای شروع عالیه.", "Today's limit is used up. <b>Suvreno Plus</b> gives stronger models, sharper images and far higher limits 🚀 <b>Start</b> is a great way to begin."],
      ["نمی‌خوای صبر کنی تا فردا؟ 😉 با یک اشتراک کوتاه (Start یا Plus) همین الان می‌تونی ادامه بدی؛ هم پیام بیشتر، هم تصویر بیشتر.", "Don't want to wait until tomorrow? 😉 A short Start or Plus plan lets you keep going right now, with more messages and images."]
    ];
    const AD_BAR = [
      ["✨ با اشتراک <b>Start</b> یا <b>Plus</b> سقف پیام روزانه چند برابر می‌شه.", "✨ <b>Start</b> or <b>Plus</b> multiplies your daily message limit."],
      ["🎨 تصویر باکیفیت‌تر، ساخت و ویرایش بیشتر و مدل‌های قوی‌تر؛ همه‌ش با <b>Suvreno Plus</b>.", "🎨 Sharper images, more creating and editing, and stronger models, all with <b>Suvreno Plus</b>."],
      ["🔎 جست‌وجوی وب بیشتر و جواب‌های دقیق‌تر با اشتراک؛ کمتر منتظر می‌مونی، بیشتر کار انجام می‌شه.", "🔎 More web search and sharper answers with a plan; less waiting, more done."],
      ["🧠 با <b>Plus</b> مدل‌های پریمیوم داری و Suvreno بهتر می‌شناستت.", "🧠 With <b>Plus</b> you get premium models and Suvreno gets to know you better."],
      ["⚡ اشتراک‌های کوتاه ۷ و ۱۴ روزه: <b>Start</b> برای شروع، <b>Plus</b> برای همه‌چی.", "⚡ Short 7 and 14-day plans: <b>Start</b> to begin, <b>Plus</b> for everything."],
      ["📸 عکس واقعی از اینترنت و ساخت تصویر با سقف خیلی بیشتر؛ همه‌ش با اشتراک <b>Start</b> یا <b>Plus</b>.", "📸 Far higher limits for web photos and image creation with <b>Start</b> or <b>Plus</b>."],
      ["💬 دیگه نگران تموم شدن پیام‌های امروز نباش؛ با <b>Plus</b> سقف پیام چند برابره.", "💬 Stop worrying about today's messages running out; <b>Plus</b> multiplies your limit."],
      ["🚀 فقط ۷ روز <b>Start</b> هم حس‌وحال Suvreno رو عوض می‌کنه؛ امتحانش کن!", "🚀 Even 7 days of <b>Start</b> changes how Suvreno feels; give it a try!"],
      ["🎁 دوستت رو دعوت کن؛ هر دو نفرتون ۲۰۰ اعتبار هدیه می‌گیرید (از «تنظیمات»).", "🎁 Invite a friend; you both get 200 free credits (see Settings)."]
    ];
    function pickAd(list, skipRef) {
      let i = 0;
      try { i = Number(localStorage.getItem("SUV_AD_IDX") || 0) || 0; localStorage.setItem("SUV_AD_IDX", String(i + 1)); } catch { i = adN; }
      adN++;
      for (let k = 0; k < list.length; k++) {
        const it = list[(i + k) % list.length];
        if (skipRef && /🎁/.test(it[0]) && !(state.signedIn && state.refCode)) continue;
        return it;
      }
      return list[0];
    }
    function upsell() {
      if (isPlus() || Date.now() - lastSheet < 90e3 || document.querySelector(".plus-sheet")) return;
      lastSheet = Date.now();
      const ad = pickAd(AD_LIMIT, false);
      const s = document.createElement("div"); s.className = "plus-sheet"; s.dir = isEn() ? "ltr" : "rtl";
      s.innerHTML = `<p>${t(ad[0], ad[1])}</p><button data-a="go">${t("دیدن پلن‌ها", "See plans")}</button><button class="gh" data-a="x">${t("بعداً", "Later")}</button>`;
      document.body.appendChild(s);
      s.addEventListener("click", (e) => {
        const a = e.target && e.target.getAttribute && e.target.getAttribute("data-a");
        if (a === "go") { s.remove(); openPage(); } else if (a === "x") s.remove();
      });
      setTimeout(() => s.remove(), 25000);
    }
    /* ---------- تبلیغ دوره‌ای (نوار کوچک بالای کادر پیام) برای کاربران بدون اشتراک ----------
       هر PROMO_EVERY_H ساعت یک‌بار؛ برای تغییر تعداد ساعت فقط همین عدد رو عوض کن. */
    const PROMO_EVERY_MIN = 40, PROMO_KEY = "SUV_PROMO_LAST"; // هر ۴۰ دقیقه یک نوار تبلیغ (برای تغییر، فقط همین عدد)
    function promoBar(force, gapMin) {
      try {
        if (isPlus() || document.hidden || document.querySelector(".plus-promo") || document.querySelector(".plus-sheet")) return;
        const last = Number(localStorage.getItem(PROMO_KEY) || 0);
        if (!force && Date.now() - last < (gapMin != null ? gapMin : PROMO_EVERY_MIN) * 60e3) return;
        const ad = pickAd(AD_BAR, true);
        const bar = document.createElement("div"); bar.className = "plus-promo"; bar.dir = isEn() ? "ltr" : "rtl";
        bar.innerHTML = `<p>${t(ad[0], ad[1])}</p><button data-a="go">${t("دیدن پلن‌ها", "See plans")}</button><button class="gh" data-a="x" aria-label="${t("بستن", "Close")}">×</button>`;
        const wrap = document.querySelector(".composer-wrap");
        if (wrap) wrap.insertBefore(bar, wrap.firstChild); else { bar.classList.add("fixed"); document.body.appendChild(bar); }
        localStorage.setItem(PROMO_KEY, String(Date.now()));
        bar.addEventListener("click", (e) => {
          const a = e.target && e.target.getAttribute && e.target.getAttribute("data-a");
          if (a === "go") { bar.remove(); openPage(); } else if (a === "x") bar.remove();
        });
        setTimeout(() => { try { bar.remove(); } catch {} }, 20000);
      } catch {}
    }
    /* ---------- کارت «مزایای اشتراک» + یادآوری بعد از چند پیام (فقط کاربر بدون اشتراک) ---------- */
    let nudgeN = 0;
    function benefitsSheet() {
      try {
        if (isPlus() || document.hidden || document.querySelector(".plus-sheet") || document.querySelector(".plus-promo")) return;
        const last = Number(localStorage.getItem("SUV_BEN_LAST") || 0);
        if (Date.now() - last < 3 * 3600e3) return; // حداکثر هر ۳ ساعت یک‌بار
        localStorage.setItem("SUV_BEN_LAST", String(Date.now()));
        const items = isEn()
          ? ["💬 Far higher daily message limit", "🎨 Sharper images, more creating and editing", "📸 More real photos from the web", "🔎 More web search, sharper answers", "🧠 Premium models that know you better"]
          : ["💬 سقف پیام روزانه‌ی خیلی بیشتر", "🎨 تصویر باکیفیت‌تر، ساخت و ویرایش بیشتر", "📸 عکس واقعی بیشتر از اینترنت", "🔎 جست‌وجوی وب بیشتر و جواب دقیق‌تر", "🧠 مدل‌های پریمیوم که بهتر می‌شناسنت"];
        const s = document.createElement("div"); s.className = "plus-sheet"; s.dir = isEn() ? "ltr" : "rtl";
        s.innerHTML = `<p><b>${t("✨ چرا اشتراک Suvreno؟", "✨ Why a Suvreno plan?")}</b></p><ul class="plus-ben">${items.map((x) => `<li>${x}</li>`).join("")}</ul><button data-a="go">${t("دیدن پلن‌ها", "See plans")}</button><button class="gh" data-a="x">${t("بعداً", "Later")}</button>`;
        document.body.appendChild(s);
        s.addEventListener("click", (e) => {
          const a = e.target && e.target.getAttribute && e.target.getAttribute("data-a");
          if (a === "go") { s.remove(); openPage(); } else if (a === "x") s.remove();
        });
        setTimeout(() => { try { s.remove(); } catch {} }, 22000);
      } catch {}
    }
    function msgNudge() {
      try {
        if (isPlus()) return;
        nudgeN++;
        if (nudgeN % 8 === 0) benefitsSheet();   // هر ۸ پیام: کارت مزایا
        else if (nudgeN % 4 === 0) promoBar(false, 12); // هر ۴ پیام: نوار کوچک (حداقل ۱۲ دقیقه فاصله)
      } catch {}
    }
    function startPromo() {
      try {
        const st = document.createElement("style");
        st.textContent = ".plus-promo{display:flex;align-items:center;gap:8px;margin:0 0 8px;padding:9px 12px;border-radius:16px;background:linear-gradient(135deg,rgba(var(--ac1-rgb),.2),rgba(var(--ac3-rgb),.22));border:1px solid rgba(var(--ac3-rgb),.45);color:#fff;font-size:calc(13px * var(--fs,1));line-height:1.7;animation:plusPromoIn .35s ease both}.plus-promo p{margin:0;flex:1}.plus-promo button{border:0;border-radius:11px;padding:7px 12px;font-weight:700;font-size:calc(12.5px * var(--fs,1));color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--ac1),var(--ac3));flex:none}.plus-promo button.gh{background:rgba(255,255,255,.14);padding:6px 10px}.plus-promo.fixed{position:fixed;left:10px;right:10px;bottom:90px;z-index:99997}@keyframes plusPromoIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}.plus-ben{list-style:none;margin:0 0 12px;padding:0;text-align:start;font-size:calc(13px * var(--fs,1));line-height:2}";
        document.head.appendChild(st);
        setTimeout(() => promoBar(false), 25e3);
        setInterval(() => promoBar(false), 2 * 60e3);
        document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(() => promoBar(false), 2500); });
      } catch {}
    }

    /* ---------- نشانگر «در حال جست‌وجو» (فقط وقتی واقعاً جست‌وجو هست) ---------- */
    let searching = false;
    const STRAY = /^\s*(در حال جست‌?وجو\.*|Searching\.*)\s*$/;
    function labelRows() {
      if (window.SuvThink) return;
      if (!searching && !document.querySelector(".plus-search-label")) return;
      document.querySelectorAll(".am-thinking-row").forEach((row) => {
        const has = row.querySelector(".plus-search-label");
        if (searching && !has) { const l = document.createElement("span"); l.className = "plus-search-label"; l.textContent = t("در حال جست‌وجو...", "Searching..."); row.appendChild(l); }
        if (!searching && has) has.remove();
      });
    }
    function setSearching(v) { searching = v; if (window.SuvThink) { window.SuvThink.search(v); return; } labelRows(); }
    const msgs = document.getElementById("messages");
    if (msgs) {
      new MutationObserver((muts) => {
        for (const m of muts) for (const n of m.addedNodes) {
          if (n.nodeType === 1 && !n.classList.contains("plus-search-label") && n.children.length === 0 && STRAY.test(n.textContent || "") && !n.closest(".plus-search-label")) n.remove();
        }
        labelRows();
      }).observe(msgs, { childList: true, subtree: true });
    }

    /* ---------- نوار «حافظه به‌روز شد» بالای پیام Suvreno ---------- */
    function memChip() {
      const m = document.getElementById("messages");
      if (!m) return;
      let last = m.lastElementChild;
      while (last && (last.classList.contains("am-thinking-row") || last.classList.contains("plus-mem-chip"))) last = last.previousElementSibling;
      if (!last) return;
      const c = document.createElement("div"); c.className = "plus-mem-chip"; c.textContent = t("🧠 حافظه به‌روزرسانی شد", "🧠 Memory updated");
      last.parentNode.insertBefore(c, last);
    }
    async function drain(res) {
      try {
        if (res.body && res.body.getReader) { const rd = res.body.getReader(); while (!(await rd.read()).done) {} } else await res.text();
      } catch {}
    }
    async function afterChat(res, message) {
      try {
        if (!findToken()) return;
        await drain(res);
        refreshStatus();
        const mtxt = String(message || "");
        if (mtxt.length < 15 || !/اسمم|اسم من|شغلم|کارم|رشته‌ام|رشته ام|ساکن|زندگی می‌?کنم|دانشجو|متاهل|مجرد|همسرم|بچه‌?هام|بچه‌?ام|دوست دارم|دوست ندارم|علاقه|عاشق|ترجیح|\bmy name\b|\bi am an?\b|\bi'm an?\b|\bi live\b|\bi work\b|\bi like\b|\bi love\b|\bi hate\b|\bi prefer\b|\bmy (?:job|wife|husband|son|daughter|goal)\b/i.test(mtxt)) return;
        await new Promise((r) => setTimeout(r, 1800)); // بعد از ذخیره‌ی تاریخچه‌ی Worker اصلی
        const r = await plusCall({ mode: "auto-memory", message }, 20000);
        if (r && r.updated) memChip();
      } catch {}
    }


    /* پنجرهٔ کوچکِ پیشنهاد پلن (برای تست رایگان Reason و ...) */
    function planSheet(msg, withPlans) {
      try {
        if (document.querySelector(".plus-sheet")) return;
        const s = document.createElement("div"); s.className = "plus-sheet"; s.dir = isEn() ? "ltr" : "rtl";
        s.innerHTML = `<p>${msg}</p>` + (withPlans ? `<button data-a="go">${t("دیدن پلن‌ها", "See plans")}</button>` : "") + `<button class="gh" data-a="x">${t("باشه", "OK")}</button>`;
        document.body.appendChild(s);
        s.addEventListener("click", (e) => { const a = e.target && e.target.getAttribute && e.target.getAttribute("data-a"); if (a === "go") { s.remove(); openPage(); } else if (a === "x") s.remove(); });
        setTimeout(() => { try { s.remove(); } catch {} }, 20000);
      } catch {}
    }
    /* برچسب زیر پاسخ: فقط وقتی Worker اعلام کرده همین مسیر/مدل واقعاً اجرا شده */
    function queueTag(label, tier) {
      try {
        if (!label) return;
        const live = () => Array.from(document.querySelectorAll("#messages .message.ai")).filter((el) => !el.classList.contains("am-thinking-row"));
        const before = live().length; let tries = 0;
        const iv = setInterval(() => {
          const ais = live();
          if (ais.length > before) {
            clearInterval(iv);
            const last = ais[ais.length - 1], col = last.querySelector(".bubble-col") || last;
            if (!col.querySelector(".am-eng-tag")) { const s = document.createElement("div"); s.className = "am-eng-tag " + (tier || ""); s.textContent = label; col.appendChild(s); }
          } else if (++tries > 120) clearInterval(iv);
        }, 150);
      } catch {}
    }
    try {
      const st = document.createElement("style");
      st.textContent = ".am-eng-tag{margin-top:4px;font-size:calc(11px * var(--fs,1));color:var(--ac-soft);opacity:.9}";
      document.head.appendChild(st);
    } catch {}

    /* ---------- انتخابگر سطح مدل: Suvreno Nova / Nova Reason / Nova Max ----------
       سرور (plus-status ← levels) تعیین می‌کند هر سطح برای این کاربر باز/قفل/تست رایگان/سقف‌پر/اعتبار‌ناکافی است؛ کلاینت فقط نشان می‌دهد.
       انتخاب فقط در همین نشست می‌ماند (پیش‌فرض Nova). هر ناکامی سمت سرور بی‌خطا با Nova جواب می‌دهد و پیام روشن نشان داده می‌شود. */
    let lvSel = "nova";
    const LV_NAMES = { nova: "Suvreno Nova", reason: "Suvreno Nova Reason", max: "Suvreno Nova Max" };
    const LV_SHORT = { nova: "Nova", reason: "Reason", max: "Max" };
    const lvPaidBase = () => { const it = (state.levels && Array.isArray(state.levels.items)) ? state.levels.items.find((x) => x.id === "nova") : null; return !!(it && it.paid); };
    const lvName = (id) => { const it = (state.levels && Array.isArray(state.levels.items)) ? state.levels.items.find((x) => x.id === id) : null; return (it && it.name) || LV_NAMES[id] || LV_NAMES.nova; };
    const lvShort = (id) => (id === "nova" && lvPaidBase()) ? lvName("nova") : ("Nova " + (LV_SHORT[id] === "Nova" ? "" : LV_SHORT[id])).trim();
    const lvTag = (id) => id === "reason" ? t("استدلال", "Reasoning") : id === "max" ? t("قوی", "Strongest") : t("سریع", "Fast");
    const lvData = () => (state.levels && typeof state.levels === "object" && Array.isArray(state.levels.items)) ? state.levels : null;
    const lvItem = (id) => { const d = lvData(); return d ? (d.items.find((x) => x.id === id) || null) : null; };
    const lvAvail = () => !!(findToken() && ((lvData() && lvData().ready !== false) || proPick()));
    /* انتخابگر مدل Suvreno Pro: سرور فهرست و هزینه‌ی مدل‌ها را می‌دهد (state.pro.models)؛ کلاینت فقط نشان می‌دهد */
    let proSel = ""; try { proSel = localStorage.getItem("SUV_PRO_MODEL") || ""; if (proSel === "sonnet") { proSel = "max"; localStorage.setItem("SUV_PRO_MODEL", proSel); } } catch {}
    const proList = () => (state.pro && Array.isArray(state.pro.models)) ? state.pro.models : [];
    const proItem = (id) => proList().find((m) => m.id === id) || null;
    const proCur = () => { const m = proItem(proSel); return (m && !m.soon) ? m : (proItem(state.pro && state.pro.def) || proList().find((m2) => !m2.soon) || proList()[0] || null); };
    const proTier = (m) => m.tier === "daily" ? t("روزمره", "Everyday") : m.tier === "light" ? t("سبک و سریع", "Light & fast") : m.tier === "strong" ? t("قوی", "Strong") : t("اوج", "Top");
    const proCost = (m) => m.est ? t("حدود " + num(m.est) + " اعتبار", "~" + m.est + " credits") + " / " + t("پیام", "msg") : "";
    function proSheet() {
      try {
        const old = document.getElementById("lvSheet"); if (old) { old.remove(); return; }
        const cur = proCur(), s = document.createElement("div"); s.id = "lvSheet"; s.className = "lv-sheet"; s.dir = isEn() ? "ltr" : "rtl"; s.style.maxHeight = "82vh"; s.style.overflowY = "auto";
        let h = '<div class="lv-h">' + t("انتخاب مدل · Suvreno Pro", "Choose model · Suvreno Pro") + "</div>";
        for (const m of proList()) h += '<button type="button" class="lv-row' + (cur && m.id === cur.id ? " sel" : "") + (m.soon ? " dim" : "") + '" data-id="' + esc(m.id) + '"><span class="lv-t"><b>' + esc(m.name) + "</b><small>" + esc(m.maker) + " · " + proTier(m) + '</small></span><span class="lv-m">' + (m.soon ? t("به‌زودی", "Coming soon") : proCost(m)) + "</span></button>";
        h += '<div class="lv-f">' + t("هزینه‌ی واقعیِ هر پیام (بر اساس طول و جواب) از اعتبارت کم می‌شه؛ عددها فقط برآورد یک پیام معمولی‌اند. اگه مدل جواب نده، چیزی کم نمی‌شه.", "The real cost of each message (by length and reply) is taken from your credit; figures are estimates for a typical message. If a model fails, nothing is charged.") + '</div><button type="button" class="lv-x" data-id="x">' + t("بستن", "Close") + "</button>";
        s.innerHTML = h; document.body.appendChild(s);
        s.addEventListener("click", (e) => {
          const bt = e.target && e.target.closest ? e.target.closest("[data-id]") : null; if (!bt) return;
          const id = bt.getAttribute("data-id"); if (id === "x") { s.remove(); return; }
          const m = proItem(id); if (!m) return;
          if (m.soon) { toast(t("این مدل به‌زودی اضافه می‌شه ✨", "This model is coming soon ✨"), 3000); return; }
          proSel = id; try { localStorage.setItem("SUV_PRO_MODEL", id); } catch {}
          s.remove(); renderLv(); toast("🧠 " + m.name + t(" برای پیام‌های بعدی روشنه.", " is on for your next messages."), 3000);
        });
      } catch {}
    }
    const lvTrialLeft = () => { const it = lvItem("reason"); return it && it.state === "trial" && it.trial ? Math.max(0, Number(it.trial.left) || 0) : 0; };
    function lvDesc(id) {
      return id === "nova" ? (lvPaidBase() ? t("مدل سریع پلن پولی تو", "The fast model of your paid plan") : t("سریع و روزمره", "Fast and everyday"))
        : id === "reason" ? t("فکر کردن برای ریاضی، منطق و کد", "Thinks it through: math, logic, code")
        : t("قوی‌ترین؛ برای کارهای سخت و پیچیده", "Strongest; for hard and complex tasks");
    }
    function lvMeta(it) {
      if (!it || it.id === "nova") return { txt: "", dim: false };
      const s = it.state, est = it.est ? t("حدود " + num(it.est) + " اعتبار", "~" + it.est + " credits") : "";
      if (s === "open") { const lim = (it.id === "max" && it.approx != null) ? t(" · حدود " + num(it.approx) + " پیام باقی", " · about " + it.approx + " messages left") : (it.cap > 0 ? t(" · امروز " + num(it.left) + " از " + num(it.cap), " · today " + it.left + " of " + it.cap) : ""); return { txt: est + lim, dim: false }; }
      if (s === "trial") return { txt: t("تست رایگان: " + num(it.trial.left) + " از " + num(it.trial.max) + " این هفته", "Free trial: " + it.trial.left + " of " + it.trial.max + " this week"), dim: false };
      if (s === "cap") return { txt: t("سقف امروزِ این مدل پر شد", "Today's limit for this model is reached"), dim: true };
      if (s === "low") return { txt: it.id === "max" ? t("بقیهٔ اعتبارت برای پیام‌های عادی نگه داشته می‌شود؛ Max فعلاً بسته است", "The rest of your credit is kept for regular messages; Max is closed for now") : t("اعتبار کافی نیست (" + est + ")", "Not enough credit (" + est + ")"), dim: true };
      if (s === "off") return { txt: t("موقتاً در دسترس نیست", "Temporarily unavailable"), dim: true };
      if (s === "login") return { txt: t("🔒 اول وارد شو", "🔒 Sign in first"), dim: true };
      return { txt: it.trial ? t("🔒 تستِ این هفته‌ات تموم شد؛ با پلن باز می‌شه", "🔒 This week's trial is used up; unlock with a plan") : t("🔒 با پلن باز می‌شه", "🔒 Unlocks with a plan"), dim: true };
    }
    function renderLv() {
      try {
        let b = document.getElementById("lvBtn");
        if (!lvAvail()) { if (b) b.remove(); lvSel = "nova"; return; }
        const pm = proPick() ? proCur() : null;
        const cur = lvItem(lvSel);
        if (pm) lvSel = "nova";
        else if (lvSel !== "nova" && !(cur && (cur.state === "open" || cur.state === "trial"))) lvSel = "nova";
        if (!b) {
          const plus = document.getElementById("composerPlusBtn"); if (!plus || !plus.parentNode) return;
          b = document.createElement("button"); b.id = "lvBtn"; b.type = "button"; b.className = "lv-btn";
          b.innerHTML = '<span class="lv-ic">🧠</span><span class="lv-w"><span class="lv-n"></span><span class="lv-s"></span></span><span class="lv-ch">▾</span>';
          plus.after(b); b.addEventListener("click", lvSheet);
        }
        /* ظاهر کشیده‌ی دکمه‌ی مدل، فقط برای پلن رایگان (استایل در theme.css) */
        b.classList.toggle("am-free", !pm && !isPlus() && !lvPaidBase());
        if (pm) {
          b.querySelector(".lv-n").textContent = pm.name; b.querySelector(".lv-s").textContent = "Pro"; b.classList.add("on"); b.title = t("مدل پاسخ‌دهی: ", "Answer model: ") + pm.name;
          return;
        }
        b.querySelector(".lv-n").textContent = lvShort(lvSel);
        b.querySelector(".lv-s").textContent = lvTag(lvSel);
        b.classList.toggle("on", lvSel !== "nova");
        b.title = t("مدل پاسخ‌دهی: ", "Answer model: ") + lvName(lvSel);
      } catch {}
    }
    function lvSheet() {
      try {
        if (proPick()) return proSheet();
        const old = document.getElementById("lvSheet"); if (old) { old.remove(); return; }
        const d = lvData(); if (!d) return;
        const s = document.createElement("div"); s.id = "lvSheet"; s.className = "lv-sheet"; s.dir = isEn() ? "ltr" : "rtl";
        let h = '<div class="lv-h">' + t("مدل پاسخ‌دهی", "Answer model") + "</div>";
        for (const it of d.items) {
          const m = lvMeta(it);
          h += '<button type="button" class="lv-row' + (it.id === lvSel ? " sel" : "") + (m.dim ? " dim" : "") + '" data-id="' + it.id + '"><span class="lv-t"><b>' + lvName(it.id) + "</b><small>" + lvDesc(it.id) + "</small></span>" + (m.txt ? '<span class="lv-m">' + m.txt + "</span>" : "") + "</button>";
        }
        h += '<div class="lv-f">' + t("مدل‌های بالاتر قبل از جواب فکر می‌کنند و کندترند. هزینهٔ واقعیِ هر پیام بعد از جواب از اعتبارت کم می‌شود؛ Max فقط تا نیمهٔ اعتبار پلنت خرج می‌کند و بقیه برای پیام‌های عادی می‌ماند. اگر اعتبار یا سقف کافی نباشد، پیام ارسال نمی‌شود و چیزی کم نمی‌شود.", "Higher models think before answering and are slower. The real cost of each message is deducted after the reply; Max only spends up to about half of your plan credit and keeps the rest for regular messages. If credit or the limit isn't enough, the message isn't sent and nothing is charged.") + '</div><button type="button" class="lv-x" data-id="x">' + t("بستن", "Close") + "</button>";
        if (proOn()) h = h.replace('<button type="button" class="lv-x"', '<button type="button" class="lv-row" data-id="pro"><span class="lv-t"><b>🚀 Suvreno Pro</b><small>' + t("Claude، GPT و Gemini، همه در یک جا · ۱۰ مدل قوی", "Claude, GPT and Gemini in one place · 10 strong models") + '</small></span><span class="lv-m">' + t("مشاهده", "View") + '</span></button><button type="button" class="lv-x"');
        s.innerHTML = h; document.body.appendChild(s);
        s.addEventListener("click", (e) => {
          const bt = e.target && e.target.closest ? e.target.closest("[data-id]") : null; if (!bt) return;
          const id = bt.getAttribute("data-id");
          if (id === "x") { s.remove(); return; }
          if (id === "pro") { s.remove(); openPage(); return; }
          const it = lvItem(id); if (!it) return;
          if (id === "nova" || it.state === "open" || it.state === "trial") {
            lvSel = id; s.remove(); renderLv();
            if (id !== "nova") toast(t("🧠 " + lvName(id) + " برای پیام‌های بعدی روشنه.", "🧠 " + lvName(id) + " is on for your next messages."), 3200);
            return;
          }
          if (it.state === "locked" || it.state === "login") { s.remove(); openPage(); return; }
          toast(lvMeta(it).txt, 3500);
        });
      } catch {}
    }
    function lvThink() { toast(t("🧠 دارم فکر می‌کنم… جواب این مدل ممکنه تا نیم دقیقه طول بکشه.", "🧠 Thinking… this model can take up to half a minute."), 6000); }
    function lvApplyTrial(tr) {
      try {
        const d = lvData(); if (!d || !tr || typeof tr !== "object") return;
        const it = d.items.find((x) => x.id === "reason"); if (!it) return;
        it.trial = { ...(it.trial || {}), ...tr };
        if (!isPlus()) it.state = (Number(it.trial.left) > 0 && it.trial.enabled !== false) ? "trial" : "locked";
        localStorage.setItem("SUV_PLUS_STATE", JSON.stringify(state)); renderLv();
      } catch {}
    }
    function lvNotice(j) {
      try {
        if (!j || !j.levelFallback) return;
        const bn = lvName("nova");
        const m = {
          wallet: t("اعتبارت برای این مدل کافی نبود؛ جواب با " + bn + " داده شد و چیزی از اعتبارت برای مدل بالاتر کم نشد.", "Not enough credit for this model; " + bn + " answered and nothing was charged for the higher model."),
          cap: t("سقف امروزِ این مدل پر شد؛ جواب با " + bn + " داده شد.", "Today's limit for this model is reached; " + bn + " answered."),
          locked: t("این مدل برای پلنِ تو باز نیست؛ جواب با " + bn + " داده شد.", "This model isn't included in your plan; " + bn + " answered."),
          error: t("این مدل الان جواب نداد؛ جواب با " + bn + " داده شد و چیزی کم نشد.", "This model didn't respond; " + bn + " answered and nothing was charged."),
          off: t("این مدل موقتاً در دسترس نیست؛ جواب با " + bn + " داده شد.", "This model is temporarily unavailable; " + bn + " answered."),
          vision: t("این مدل فعلاً عکس نمی‌خونه؛ جواب با " + bn + " داده شد.", "This model can't read images yet; " + bn + " answered.")
        }[j.levelFallback];
        if (m) toast(m, 6000);
      } catch {}
    }
    try {
      const st = document.createElement("style");
      st.textContent = /* دکمهٔ مدل: فقط وقتی نوار پیام «باز» است نشان داده می‌شود و زیر کادر متن می‌نشیند (مثل اپ Claude) */
        ".composer .lv-btn{display:none}" +
        ".composer.am-open .lv-btn{display:inline-flex;align-items:center;justify-content:space-between;gap:10px;height:46px;min-width:150px;max-width:64vw;padding:0 18px;border-radius:23px;border:1px solid var(--btn-border);background:var(--btn-bg);color:var(--btn-text);font:inherit;font-size:calc(14px * var(--fs,1));font-weight:600;white-space:nowrap;flex:0 0 auto;-webkit-tap-highlight-color:transparent}" +
        ".lv-btn .lv-ic{font-size:calc(16px * var(--fs,1))}.lv-btn .lv-ch{font-size:calc(11px * var(--fs,1));opacity:.7}" +
        ".lv-btn .lv-w{display:flex;align-items:baseline;gap:7px;min-width:0;flex:1 1 auto}.lv-btn .lv-n{overflow:hidden;text-overflow:ellipsis}.lv-btn .lv-s{font-size:calc(11.5px * var(--fs,1));font-weight:500;opacity:.62}" +
        ".lv-btn.on{background:linear-gradient(135deg,rgba(var(--ac1-rgb),.30),rgba(var(--ac3-rgb),.34),rgba(var(--ac2-rgb),.26));border-color:rgba(var(--ac3-rgb),.65)}" +
        ".composer.am-open{flex-wrap:wrap;align-items:center;row-gap:4px;padding:8px 10px;border-radius:28px}" +
        ".composer.am-open #messageInput{order:0;flex:1 1 100%;width:100%;min-height:50px;padding:10px 12px 4px}" +
        ".composer.am-open .am-att-strip{order:-1;flex:1 1 100%}" +
        ".composer.am-open .send-btn{order:1;margin-inline-end:auto}.composer.am-open .lv-btn{order:2}.composer.am-open #composerPlusBtn{order:3}" +
        "html.am-cmp-open .composer-menu,html.am-cmp-open .prompt-library-menu{bottom:calc(var(--composer-h,100px) - 2px)}" +
        ".lv-sheet{position:fixed;left:0;right:0;bottom:0;z-index:99998;padding:14px 14px 18px;background:#0d1730!important;color:#fff!important;border-top:1px solid rgba(var(--ac3-rgb),.5);border-radius:20px 20px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.5);max-height:82vh;overflow-y:auto;font-family:inherit}" +
        ".lv-sheet .lv-h{font-weight:700;font-size:calc(15px * var(--fs,1));text-align:center;margin-bottom:10px}" +
        ".lv-sheet .lv-row{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;margin:0 0 8px;padding:11px 12px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff!important;font-family:inherit;text-align:start;cursor:pointer}" +
        ".lv-sheet .lv-row.sel{border-color:rgba(var(--ac3-rgb),.8);background:linear-gradient(135deg,rgba(var(--ac1-rgb),.24),rgba(var(--ac3-rgb),.24))}.lv-sheet .lv-row.dim{opacity:.55}" +
        ".lv-sheet .lv-t{display:flex;flex-direction:column;gap:2px}.lv-sheet .lv-t b{font-size:calc(14px * var(--fs,1))}.lv-sheet .lv-t small{font-size:calc(11.5px * var(--fs,1));opacity:.75}.lv-sheet .lv-m{font-size:calc(11.5px * var(--fs,1));opacity:.9;text-align:end;max-width:46%}" +
        ".lv-sheet .lv-f{font-size:calc(11px * var(--fs,1));opacity:.65;line-height:1.7;margin:4px 2px 10px;text-align:center}.lv-sheet .lv-x{display:block;width:100%;border:0;border-radius:12px;padding:11px;font-weight:700;color:#fff;background:rgba(255,255,255,.12);cursor:pointer;font-family:inherit}";
      document.head.appendChild(st);
      setTimeout(renderLv, 1300); setInterval(renderLv, 15000);
    } catch {}

    /* ---------- نوار پیام «بسته/باز»: باز = فوکوس، متن نوشته‌شده، فایل پیوست، منوی ＋ یا برگهٔ انتخاب مدل ---------- */
    function cmpSync() {
      try {
        const c = document.querySelector(".composer"); if (!c) return;
        const ta = document.getElementById("messageInput"), menu = document.getElementById("composerMenu"), lib = document.getElementById("promptLibraryMenu");
        const open = !!((ta && (document.activeElement === ta || ta.value.trim())) || c.matches(":focus-within") || document.getElementById("lvSheet") || document.getElementById("amAttStrip") || (menu && menu.classList.contains("show")) || (lib && lib.classList.contains("show")));
        if (c.classList.contains("am-open") !== open) { c.classList.toggle("am-open", open); document.documentElement.classList.toggle("am-cmp-open", open); }
      } catch {}
    }
    try {
      ["focusin", "input", "click", "keyup"].forEach((ev) => document.addEventListener(ev, () => setTimeout(cmpSync, 0), true));
      document.addEventListener("focusout", () => setTimeout(cmpSync, 160), true);
      setInterval(cmpSync, 500); setTimeout(cmpSync, 600);
    } catch {}

    /* ---------- رهگیر fetch: مسیریابی هوشمند، بدون دست‌زدن به script.js ---------- */
    const ROUTED = new Set(["chat", "search", "image", "generate-image", "file-analysis", "multi-attach"]);
    // فقط «مسیریابیِ عمدی» به Worker اصلی: اشتراک ندارد/وارد نشده، یا خودِ Plus گفته این درخواست (Vision، لینک، اعتبار تموم) مالِ Worker اصلی است.
    // ⚠️ PLUS_INTERNAL، خطای HTTP و قطعیِ شبکه عمداً اینجا نیستن: برای کاربرِ دارای اشتراک، خرابیِ موقتِ Plus نباید بی‌صدا به سرویس رایگان
    // (با سهمیه/حسابِ جدا) برگرده؛ به‌جاش یک خطای روشنِ قابل‌تکرار نشون داده می‌شه (fail-closed) و چیزی از سهمیه/اعتبار مصرف نمی‌شه.
    const FALLBACK = new Set(["NOT_PLUS", "NOT_AUTHENTICATED", "PLUS_PASSTHROUGH"]);
    // سقف‌های اشتراک (پر شدنِ سهمیه) عمداً به سرویس رایگان برنمی‌گردن؛ پیام Worker به کاربر نشون داده می‌شه
    const PLUS_LIMITS = new Set(["PLUS_MSG_LIMIT", "PLUS_GEN_LIMIT", "PLUS_EDIT_LIMIT", "PLUS_CREDIT_EMPTY"]);
    let lastSoftSt = 0;
    function softRefresh() { if (Date.now() - lastSoftSt < 8000) return; lastSoftSt = Date.now(); refreshStatus(); }
    /* وقتی Plus برای کاربرِ دارای اشتراک در دسترس نیست: پاسخِ خطای استانداردِ Suvreno ساخته می‌شه (همون قالبِ ok:false/message که script.js نشون می‌ده)
       و هیچ درخواستی به Worker اصلی فرستاده نمی‌شه. */
    function plusDownResponse(code, serverMessage) {
      console.warn("SUVRENO_PLUS_UNAVAILABLE", code);
      const nm = planLabel(), net = code === "NETWORK";
      const msg = (serverMessage && String(serverMessage).trim())
        ? String(serverMessage).trim().replace("سرور اشتراک", "سرور " + nm).replace("The subscription server", "The " + nm + " server")
        : (net
          ? t("اتصال به سرور " + nm + " برقرار نشد؛ اینترنتت رو چک کن و دوباره امتحان کن. چیزی از سهمیه و اعتبارت کم نشد.", "Couldn't reach the " + nm + " server; check your internet and try again. Nothing was deducted from your quota or credit.")
          : t("سرور " + nm + " این بار نتونست جواب بده (احتمالاً ظرفیت هوش مصنوعی موقتاً پره)؛ چیزی از سهمیه و اعتبارت کم نشد. چند لحظه بعد دوباره امتحان کن.", "The " + nm + " server couldn't answer this time (the AI service may be temporarily busy); nothing was deducted from your quota or credit. Please try again in a moment."));
      return new Response(JSON.stringify({ ok: false, error: "PLUS_INTERNAL", code, message: msg }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    let lastCreditToast = 0;
    function creditNotice() {
      if (Date.now() - lastCreditToast < 6 * 3600e3) return;
      lastCreditToast = Date.now();
      toast(t("اعتبار کیف پولت برای این درخواست کافی نبود؛ این بار با سرویس رایگان انجام شد. جست‌وجوی وب به اعتبار ربطی نداره.", "Your wallet credit wasn't enough for this request; the free service handled it this time. Web search doesn't depend on credit."), 6000);
      refreshStatus();
    }
    let lastSearchToast = 0;
    function searchNotice(j) {
      try {
        if (!j || Date.now() - lastSearchToast < 30 * 60e3) return;
        if (j.searchLimited) { lastSearchToast = Date.now(); toast(t("اعتبار برای جست‌وجوی وب کافی نبود؛ این جواب بدون جست‌وجو داده شد.", "Not enough credit for web search; this answer came without search."), 5500); }
        else if (j.searchUnavailable) { lastSearchToast = Date.now(); toast(t("جست‌وجوی وب الان در دسترس نبود؛ چیزی از سهمیه‌ات کم نشد و جواب بدون جست‌وجو داده شد.", "Web search was unavailable; nothing was deducted from your quota and the answer came without search."), 5500); }
      } catch {}
    }
    async function searchIntent(message) {
      try { const r = await plusCall({ mode: "search-intent", message }, 7000); return r && r.ok ? !!r.search : null; } catch { return null; }
    }
    window.fetch = async function (input, init) {
      let url = ""; try { url = typeof input === "string" ? input : (input && input.url) || ""; } catch {}
      if (!(url && url.indexOf(MAIN_URL) === 0 && init && init.method === "POST" && typeof init.body === "string")) return origFetch(input, init);
      let body; try { body = JSON.parse(init.body); } catch { return origFetch(input, init); }
      if (body.sessionToken) TOKEN = body.sessionToken;
      const mode = String(body.mode || "chat").toLowerCase();
      const chatty = mode === "chat" || mode === "search";
      /* سقف حجم پیام (کاهش هزینه‌ی مدل) */
      if (ROUTED.has(mode) && !body.imageData && !body.image) {
        const lim = ((state.msgMax || {})[isPlus() ? (state.planKey === "pro" ? "pro" : "plus") : "free"]) || (isPlus() ? (state.planKey === "pro" ? { chars: 30000, lines: 1000 } : { chars: 8000, lines: 150 }) : { chars: 4000, lines: 80 });
        const raw = String(body.message || body.prompt || "");
        if (raw.length > lim.chars || raw.split("\n").length > lim.lines) {
          const msg = t("پیامت خیلی طولانیه؛ لطفاً کوتاه‌ترش کن (حداکثر " + num(lim.chars) + " کاراکتر و " + num(lim.lines) + " خط) یا در چند پیام بفرست 🙏", "Your message is too long; please shorten it (max " + lim.chars + " characters / " + lim.lines + " lines) or split it up 🙏");
          toast(msg, 5000);
          return new Response(JSON.stringify({ ok: false, error: "MESSAGE_TOO_LONG", message: msg }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
      }
      let out = { ...body, lang: isEn() ? "en" : "fa" };
            try {
                if (chatty && !body.imageData && !body.image) {
                    const ais = Array.from(document.querySelectorAll("#messages .message.ai")).filter((el) => !el.classList.contains("am-thinking-row"));
                    const last = ais[ais.length - 1];
                    if (last && last.querySelector("img"))
                        out.prevImage = true; // پیام قبلیِ Suvreno یک تصویر بود: «دوباره بساز» یعنی تصویر
                }
            }
            catch { }
      let res = null, plusFailed = null; // بیرون از try تا catch نهایی هم ببینه
      try {
        if (chatty && body.message && !body.agentStep && (body.webSearch === true || mode === "search")) {
          const need = await searchIntent(String(body.message));
          if (need !== null) {
            out.webSearch = need; out.searchDecided = need;
            if (mode === "search" && !need) out.mode = "chat";
            if (need) setSearching(true);
          }
        }
        const sendMain = (b) => origFetch(input, { ...init, body: JSON.stringify(b) });
        /* تست رایگان Reason (کاربر واردشدهٔ بدون اشتراک): هر ناکامی بی‌صدا به مسیر عادی می‌رود و چیزی کم نمی‌شود */
        if (!res && !isPlus() && lvSel === "reason" && mode === "chat" && lvTrialLeft() > 0 && !out.imageData && !out.image && out.generateImage !== true && out.webSearch !== true && out.voiceMode !== true) {
          try {
            lvThink();
            const pr = await origFetch(PLUS_URL, { ...init, body: JSON.stringify({ ...out, level: "reason", rtrial: true }) });
            let j = null; try { j = await pr.clone().json(); } catch {}
            if (pr.ok && j && j.ok === true && j.level === "reason") {
              res = pr; lvApplyTrial(j.trial); queueTag(j.engineLabel, j.engineTier);
              if (j.freeCredits && j.freeCredits.spent > 0) { const fc = j.freeCredits; setTimeout(() => toast(t("از اعتبار روزانهٔ رایگانت " + num(fc.spent) + " کم شد" + (fc.left != null ? " · " + num(fc.left) + " مونده" : ""), num(fc.spent) + " of your free daily credit used" + (fc.left != null ? " · " + num(fc.left) + " left" : "")), 5000), 1200); try { refreshStatus(); } catch {} }
              if (lvTrialLeft() <= 0) setTimeout(() => planSheet(t("این آخرین تست رایگانِ مدل Reason در این هفته بود. برای استفادهٔ بدون محدودیتِ هفتگی، پلن‌ها و بسته‌های اعتبار رو ببین.", "That was your last free Reason trial this week. See plans and credit packs for use without the weekly limit."), true), 2500);
            } else if (j && (j.error === "REASON_TRIAL_LIMIT" || j.error === "REASON_TRIAL_BUSY" || j.error === "REASON_TRIAL_NO_CREDIT")) { res = pr; lvApplyTrial(j.trial); if (j.message) toast(j.message, 5000); }
            else if (j && j.ok === false && (j.error === "MESSAGE_TOO_LONG" || j.error === "LEVEL_BUSY")) { res = pr; }
            else if (j && j.error === "PLUS_PASSTHROUGH") { refreshStatus(); }
          } catch (e) { if (e && e.name === "AbortError") throw e; }
        }
        if (proPick() && (chatty || mode === "file-analysis" || mode === "multi-attach") && out.generateImage !== true && out.voiceMode !== true) { const pm = proCur(); if (pm) out.proModel = pm.id; }
        else if (isPlus() && lvSel !== "nova" && (mode === "chat" || mode === "search") && !out.imageData && !out.image && out.generateImage !== true) { out.level = lvSel; lvThink(); }
        if (!res && isPlus() && ROUTED.has(mode)) {
          try {
            const pr = await origFetch(PLUS_URL, { ...init, body: JSON.stringify(out) });
            let j = null; try { j = await pr.clone().json(); } catch {}
            if (pr.ok && j && j.ok === false && j.error === "PLUS_INTERNAL") plusFailed = plusDownResponse("PLUS_INTERNAL", j.message); // خطای داخلیِ Plus (fail-closed)
            else if (!pr.ok || !j) plusFailed = plusDownResponse("HTTP_" + pr.status);                                                         // خرابیِ پلتفرم/پاسخ نامعتبر
            else if (!(j.ok === false && FALLBACK.has(j.error))) { res = pr; searchNotice(j); lvNotice(j); if (j.ok === true && j.engineLabel) queueTag(j.engineLabel, j.engineTier); if (j.ok === false && PLUS_LIMITS.has(j.error) && j.message) toast(j.message, 5500); softRefresh(); }
            else if (j.error === "PLUS_PASSTHROUGH" && j.reason === "credit") creditNotice();
            else if (j.error === "NOT_PLUS" || j.error === "NOT_AUTHENTICATED") refreshStatus(); // وضعیتِ ذخیره‌شده کهنه بود (اشتراک تموم شده/نشست عوض شده)
          } catch (e) { if (e && e.name === "AbortError") throw e; plusFailed = plusDownResponse("NETWORK"); }
        }
        if (plusFailed) { setSearching(false); return plusFailed; } // هرگز بی‌صدا به سرویس رایگان (Worker اصلی) برنمی‌گردیم
        if (!res) res = await sendMain(out);
        setSearching(false);
        const ct = res.headers.get("content-type") || "";
        if (!isPlus() && /json/i.test(ct)) {
          try { const j = await res.clone().json(); if (j && j.ok === false && LIMIT_CODES.has(j.error)) upsell(); } catch {}
        }
        if (chatty && body.message && res.ok) afterChat(res.clone(), String(body.message));
        if (chatty && body.message && res.ok && !isPlus()) setTimeout(msgNudge, 2500);
        return res;
      } catch (e) {
        try { setSearching(false); } catch {}
        if (e && e.name === "AbortError") throw e;
        if (res) return res; // پاسخ از قبل دریافت شده؛ خطا بعد از آن بوده، درخواست دوباره فرستاده نمی‌شه
        /* ⚠️ کاربر Plus هرگز بی‌صدا به Worker اصلی/سرویس رایگان برنمی‌گرده؛ خطای روشن و قابل‌تکرار (fail-closed). فقط کاربر رایگان مسیر اصلی رو می‌گیره. */
        if (isPlus() && ROUTED.has(mode)) return plusDownResponse("PLUS_CLIENT_ROUTING_ERROR");
        return origFetch(input, init);
      }
    };

    /* ---------- شروع ---------- */
    /* ---------- اتصال حساب به بات‌ها: روبیکا، تلگرام، بله، سروش پلاس (داخل تنظیمات ← بات‌های سوورنو) ----------
       مسیر ۱: «اتصال حساب» کد ۱۰ دقیقه‌ای می‌دهد ← کاربر در بات می‌فرستد: /link کد
       مسیر ۲: کاربر در بات /link را می‌زند و کدی که بات داده را همین‌جا وارد می‌کند. */
    let botLinkInfo = null, botLinkCode = null, botLinkTimer = 0, botLinkErr = "";
    function botLinkStop() { if (botLinkTimer) { clearInterval(botLinkTimer); botLinkTimer = 0; } }
    async function renderBotLink(force) {
      try {
        const box = document.getElementById("botLinkBox");
        if (!box) return;
        if (!state.signedIn) { box.style.display = "none"; botLinkStop(); return; }
        box.style.display = "";
        if (force || !botLinkInfo) {
          try { const r = await plusCall({ mode: "bot-link-status" }, 12000); if (r && r.ok) { botLinkInfo = r; botLinkErr = ""; } else botLinkErr = botOld(r) ? botOldMsg() : ((r && (r.message || r.code)) || ""); } catch { botLinkErr = ""; }
        }
        drawBotLink(box);
      } catch (e) { console.error("bot-link", e); }
    }
    /* ===== پل بات ← اپ: وقتی داخل اپ اندروید باز است، دستورهای گوشی که از بات آمده‌اند را از سرور می‌گیرد و اجرا می‌کند ===== */
    const amPhoneRelay = (() => {
      let timer = null, busy = false, nextMs = 15000; /* فاصله‌ی بعدی را سرور تعیین می‌کند (فیلد next) تا مصرف سقف رایگان کم شود */
      const inApp = () => { try { return !!(window.SuvNative && typeof window.SuvNative.on === "function" && window.SuvNative.on()); } catch { return false; } };
      async function runOne(a) {
        try {
          if (a && a.type === "open_url" && a.url) { window.open(a.url, "_blank") || (location.href = a.url); return { ok: true, message: "سایت رو باز کردم 🌐" }; }
          const x = await window.SuvNative.run(a);
          return { ok: !!(x && x.ok), message: String((x && x.message) || "").slice(0, 200) };
        } catch { return { ok: false, message: "اجرای دستور روی گوشی انجام نشد." }; }
      }
      async function tick() {
        if (busy || document.hidden || !state.signedIn || !inApp()) return;
        busy = true;
        try {
          const r = await plusCall({ mode: "phone-cmd-poll" }, 12000);
          if (!r || !r.ok || !Array.isArray(r.cmds)) return;
          if (Number(r.next) > 0) nextMs = Math.min(300000, Math.max(10000, Number(r.next) * 1000));
          for (const c of r.cmds) {
            const results = [];
            for (const a of (Array.isArray(c.actions) ? c.actions : []).slice(0, 3)) {
              const x = await runOne(a);
              results.push(x);
              if (!x.ok) break;
            }
            try { await plusCall({ mode: "phone-cmd-result", id: c.id, results }, 12000); } catch { }
          }
        } catch { } finally { busy = false; }
      }
      function start() {
        if (timer) return;
        timer = true;
        const loop = () => setTimeout(async () => { try { await tick(); } catch { } loop(); }, nextMs);
        loop();
        setTimeout(tick, 2500);
        document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(tick, 500); });
      }
      start();
      return { tick };
    })();

    const PLAT_NAMES = { rubika: ["روبیکا", "Rubika"], telegram: ["تلگرام", "Telegram"], bale: ["بله", "Bale"], splus: ["سروش پلاس", "Soroush Plus"] };
    const platName = (p) => { const x = PLAT_NAMES[p] || PLAT_NAMES.rubika; return t(x[0], x[1]); };
    const botUrlsOfInfo = (info) => { const o = Object.assign({}, (info && info.bots) || {}); if (!o.rubika) o.rubika = (info && info.botUrl) || "https://rubika.ir/Suvreno_bot"; return o; };
    let botLinkBefore = 0;
    /* دکمه‌های «استفاده از بات سوورنو در …» برای تلگرام، بله و سروش پلاس (روبیکا دکمه‌ی خودش را در index.html دارد).
       لینک‌ها از Worker می‌آید (bot-info)؛ باتی که لینکش تنظیم نشده نمایش داده نمی‌شود. */
    async function renderBotButtons() {
      try {
        const host = document.getElementById("botOtherBtns");
        if (!host) return;
        let bots = null;
        try { const r = await plusCall({ mode: "bot-info" }, 10000); if (r && r.ok) bots = r.bots; } catch {}
        bots = Object.assign({ telegram: "https://t.me/Suvreno_bot", bale: "https://ble.ir/Suvreno_bot", splus: "https://splus.ir/Suvreno_bot" }, bots || {});
        host.textContent = "";
        for (const p of ["telegram", "bale", "splus"]) {
          const url = bots && bots[p];
          if (!url) continue;
          const x = PLAT_NAMES[p];
          const b = document.createElement("button");
          b.type = "button"; b.className = "clear-memory";
          b.textContent = t("💬 استفاده از بات سوورنو در " + x[0], "💬 Use the Suvreno bot in " + x[1]);
          b.onclick = () => { try { if (window.suvOpenBot) window.suvOpenBot(p, url); else { const w = window.open(url, "_blank"); if (!w) location.href = url; } } catch { try { location.href = url; } catch {} } };
          host.appendChild(b);
        }
      } catch (e) { console.error("bot-buttons", e); }
    }
    /* اگر Worker پلاس هنوز نسخه‌ی قدیمی باشد، مودهای بات را نمی‌شناسد و PLUS_PASSTHROUGH برمی‌گرداند */
    const botOld = (r) => !r || r.error === "PLUS_PASSTHROUGH" || r.code === "PLUS_PASSTHROUGH";
    const botOldMsg = () => t("سرور اتصال بات هنوز به‌روز نشده (نسخه‌ی جدید Worker پلاس باید دیپلوی شود). به پشتیبانی خبر بده.", "The bot-link server isn't updated yet (the new Plus Worker must be deployed).");
    function drawBotLink(box) {
      const mk = (tag, text, css) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (css) n.style.cssText = css; return n; };
      const btn = (text, fn, cls) => { const b = mk("button", text); b.type = "button"; b.className = cls || "clear-memory"; b.onclick = fn; return b; };
      box.textContent = "";
      let info = botLinkInfo;
      if (!info) {
        /* وضعیت نیامد؛ دکمه‌ها و کادر کد را باز هم نشان می‌دهیم تا کاربر گیر نکند. */
        box.appendChild(mk("p", t("الان نتونستم وضعیت اتصال رو بگیرم", "Couldn't load the link status") + (botLinkErr ? " (" + botLinkErr + ")" : "") + t("؛ می‌تونی دوباره امتحان کنی یا همین‌جا کد رو وارد کنی.", "; you can retry or enter the code here."), "font-size:12px;opacity:.8;margin:4px 0"));
        box.appendChild(btn(t("🔄 تلاش دوباره", "🔄 Retry"), () => renderBotLink(true)));
        info = { ok: true, enabled: true, linked: false, links: [], bots: {} };
      }
      if (info.enabled === false) return;
      const links = Array.isArray(info.links) ? info.links : [];
      const urls = botUrlsOfInfo(info);
      if (info.linked) {
        const names = [...new Set(links.map((l) => platName(l.p || "rubika")))].join(t("، ", ", "));
        box.appendChild(mk("p", t("✅ حسابت به بات وصله" + (names ? " (" + names + ")" : "") + "؛ حافظه، اشتراک و سقف استفاده با بات مشترکه.", "✅ Your account is linked to the bot" + (names ? " (" + names + ")" : "") + "; memory, plan and limits are shared."), "font-size:13px;margin:6px 0"));
        box.appendChild(btn(t("🔌 قطع اتصال از همه‌ی بات‌ها", "🔌 Disconnect from all bots"), async () => {
          if (!confirm(t("اتصال حساب به همه‌ی بات‌ها قطع بشه؟", "Disconnect your account from all bots?"))) return;
          try { const r = await plusCall({ mode: "bot-unlink" }, 15000); if (r && r.ok) { botLinkInfo = Object.assign({}, botLinkInfo, { linked: false, links: [] }); botLinkCode = null; toast(t("اتصال قطع شد", "Disconnected")); drawBotLink(box); } else toast((r && r.message) || t("نشد؛ دوباره امتحان کن", "Failed; try again")); } catch { toast(t("نشد؛ دوباره امتحان کن", "Failed; try again")); }
        }));
        box.appendChild(mk("p", t("📲 دستور به گوشی از داخل بات (آلارم، تایمر، چراغ‌قوه، تقویم و…) وقتی اپ اندروید سوورنو روی گوشی باز باشه انجام می‌شه. اگه اپ بسته باشه، دستور تا ۱۲ ساعت نگه داشته می‌شه.", "📲 Phone commands from the bot (alarm, timer, flashlight, calendar…) run while the Suvreno Android app is open. If the app is closed, the command is held for 12 hours."), "font-size:12px;opacity:.85;margin:10px 0 4px"));
        { const row = mk("label", null, "display:flex;gap:8px;align-items:flex-start;font-size:12.5px;margin:4px 0 8px;cursor:pointer");
          const cb = document.createElement("input"); cb.type = "checkbox"; cb.disabled = true; cb.style.marginTop = "3px";
          row.appendChild(cb);
          row.appendChild(mk("span", t("کارهای حساس (تماس، پیامک، ایمیل، دوربین) از بات بدون تأیید اجرا شوند", "Run sensitive actions (call, SMS, e-mail, camera) from the bot without asking")));
          box.appendChild(row);
          plusCall({ mode: "phone-prefs" }, 10000).then((r) => { if (r && r.ok) { cb.checked = !!r.direct; cb.disabled = false; } }).catch(() => { });
          cb.onchange = async () => {
            const want = cb.checked; cb.disabled = true;
            try { const r = await plusCall({ mode: "phone-prefs", direct: want }, 10000); if (r && r.ok) { cb.checked = !!r.direct; toast(t("ذخیره شد ✅", "Saved ✅")); } else { cb.checked = !want; toast(t("نشد؛ دوباره امتحان کن", "Failed; try again")); } } catch { cb.checked = !want; toast(t("نشد؛ دوباره امتحان کن", "Failed; try again")); }
            cb.disabled = false;
          }; }
      } else {
        box.appendChild(mk("p", t("برای اینکه حافظه و اشتراکت داخل بات هم کار کنه، حساب سوورنوت رو به بات وصل کن.", "Link your Suvreno account to the bot to share memory and your plan."), "font-size:12px;opacity:.85;margin:6px 0"));
      }
      if (botLinkCode && botLinkCode.expiresAt > Date.now()) {
        const c = botLinkCode;
        box.appendChild(mk("div", c.code, "direction:ltr;font-family:monospace;font-size:26px;font-weight:800;letter-spacing:4px;text-align:center;padding:10px 0"));
        box.appendChild(mk("p", t("تو بات سوورنو (روبیکا، تلگرام، بله یا سروش پلاس) این رو بفرست (۱۰ دقیقه اعتبار داره، فقط یک‌بار کار می‌کنه):", "Send this to the Suvreno bot (Rubika, Telegram, Bale or Soroush Plus) (valid 10 minutes, one use):"), "font-size:12px;margin:2px 0"));
        box.appendChild(mk("div", c.command, "direction:ltr;font-family:monospace;text-align:center;font-size:15px;padding:4px 0 8px"));
        box.appendChild(btn(t("📋 کپی دستور", "📋 Copy command"), async () => { try { await navigator.clipboard.writeText(c.command); toast(t("کپی شد ✅", "Copied ✅")); } catch { toast(c.command, 8000); } }));
        const cu = botUrlsOfInfo(c.bots ? c : info);
        for (const p of ["rubika", "telegram", "bale", "splus"]) {
          if (!cu[p]) continue;
          box.appendChild(btn(t("💬 باز کردن بات " + platName(p), "💬 Open the bot in " + platName(p)), () => { try { if (window.suvOpenBot) window.suvOpenBot(p, cu[p]); else window.open(cu[p], "_blank"); } catch {} }));
        }
        if (!botLinkTimer) {
          botLinkTimer = setInterval(async () => {
            try {
              if (!document.getElementById("botLinkBox") || !botLinkCode || botLinkCode.expiresAt < Date.now()) { botLinkStop(); botLinkCode = null; renderBotLink(false); return; }
              const r = await plusCall({ mode: "bot-link-status" }, 10000);
              const done = r && r.ok && (Array.isArray(r.links) ? r.links.length > botLinkBefore : r.linked);
              if (done) { botLinkInfo = r; botLinkCode = null; botLinkStop(); toast(t("✅ وصل شد!", "✅ Linked!")); drawBotLink(document.getElementById("botLinkBox")); }
            } catch {}
          }, 4000);
        }
      } else {
        botLinkCode = null;
        box.appendChild(btn(info.linked ? t("🔗 اتصال بات دیگر", "🔗 Link another bot") : t("🔗 اتصال حساب به بات", "🔗 Link account to the bot"), async () => {
          try {
            botLinkBefore = links.length;
            const r = await plusCall({ mode: "bot-link-create" }, 15000);
            if (r && r.ok && r.code) { botLinkCode = r; drawBotLink(box); } else toast(botOld(r) ? botOldMsg() : ((r && r.message) || t("نشد؛ دوباره امتحان کن", "Failed; try again")), 7000);
          } catch { toast(t("نشد؛ دوباره امتحان کن", "Failed; try again")); }
        }));
      }
      const row = mk("div", null, "display:flex;flex-direction:column;gap:8px;margin-top:12px;width:100%;box-sizing:border-box");
      row.appendChild(mk("p", t("کد اتصال را از بات گرفته‌ای؟ (در بات /link بزن) همین‌جا وارد کن:", "Got a code from the bot (/link)? Enter it here:"), "font-size:12px;opacity:.85;margin:0"));
      const inp = mk("input"); inp.type = "text"; inp.placeholder = t("کد گرفته‌شده از بات (/link)", "Code from the bot (/link)"); inp.dir = "ltr"; inp.maxLength = 24;
      inp.setAttribute("autocomplete", "off"); inp.setAttribute("autocapitalize", "characters"); inp.setAttribute("autocorrect", "off"); inp.spellcheck = false;
      inp.style.cssText = "display:block;width:100%;box-sizing:border-box;min-height:48px;padding:12px 14px;border-radius:12px;font-size:17px;font-family:monospace;letter-spacing:2px;text-align:center;background:rgba(255,255,255,.07);color:inherit;border:1px solid rgba(255,255,255,.25);outline:none";
      const go = btn(t("تأیید", "Confirm"), async () => {
        const code = inp.value.trim();
        if (!code) { toast(t("اول کد را وارد کن", "Enter the code first")); return; }
        go.disabled = true;
        try {
          const r = await plusCall({ mode: "bot-link-claim", code }, 20000);
          if (r && r.ok) { botLinkInfo = Object.assign({}, botLinkInfo, { linked: true }); botLinkCode = null; toast(t("✅ وصل شد!", "✅ Linked!")); renderBotLink(true); }
          else toast(botOld(r) ? botOldMsg() : ((r && r.message) || t("نشد؛ دوباره امتحان کن", "Failed; try again")), 7000);
        } catch { toast(t("نشد؛ دوباره امتحان کن", "Failed; try again")); }
        go.disabled = false;
      }); go.style.cssText = (go.style.cssText || "") + ";display:block;width:100%;box-sizing:border-box;min-height:46px";
      inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go.click(); });
      row.appendChild(inp); row.appendChild(go);
      box.appendChild(row);
    }
    /* ---------- کد معرف (داخل تنظیمات) ----------
       فقط خودِ «کد» کپی می‌شه، نه لینک؛ دوستت کد رو موقع ثبت‌نام توی مودال «کد معرف» وارد می‌کنه. */
    function renderInviteSettings() {
      try {
        const sec = document.getElementById("settingsInviteSection");
        if (!sec) return;
        const code = String(state.refCode || "").toUpperCase();
        if (!state.signedIn || !code) { sec.style.display = "none"; return; }
        sec.style.display = "";
        const rf = refOf();
        const q = (id) => sec.querySelector(id);
        q("#settingsInviteLabel").textContent = t("🎁 کد معرف", "🎁 Referral code");
        q("#settingsInviteHint").textContent = t(
          "کدت رو به دوستت بده. وقتی تازه ثبت‌نام کرد و کد رو وارد کرد، هر دو نفرتون " + num(rf.credits) + " اعتبار هدیه می‌گیرید (مهلت مصرف " + num(rf.days) + " روز؛ تا " + num(rf.max) + " دعوت). دعوت موفق تا الان: " + num(state.refCount || 0),
          "Give your code to a friend. When they sign up and enter it, you both get " + rf.credits + " free credits (valid " + rf.days + " days; up to " + rf.max + " invites). Successful invites so far: " + (state.refCount || 0));
        q("#settingsInviteCode").textContent = code;
        const btn = q("#settingsInviteCopyBtn");
        btn.textContent = t("📋 کپی کد معرف", "📋 Copy referral code");
        btn.onclick = async () => {
          try { await navigator.clipboard.writeText(code); toast(t("کد معرف کپی شد ✅", "Referral code copied ✅")); } catch { toast(code, 8000); }
        };
      } catch {}
    }
    function welcomeRef() {
      try {
        if (localStorage.getItem("SUV_REF_WELCOME") !== "1") return;
        localStorage.removeItem("SUV_REF_WELCOME");
        const rf = refOf();
        toast(t("🎁 " + num(rf.credits) + " اعتبار هدیه گرفتی!", "🎁 You got " + rf.credits + " free credits!"), 5000);
      } catch {}
    }
    function expiryReminder() {
      try {
        if (!isPlus()) return;
        const d = Math.ceil((state.expiresAt - Date.now()) / 864e5);
        const k = "SUV_REMIND_" + new Date().toISOString().slice(0, 10);
        if (d <= 2 && !localStorage.getItem(k)) { localStorage.setItem(k, "1"); toast(t("اشتراک " + planLabel() + " تا " + num(d) + " روز دیگه تموم می‌شه؛ از کادر Plus تمدید کن ✨", "Your " + planLabel() + " ends in " + d + " day(s); renew from the Plus box ✨"), 6000); }
      } catch {}
    }
    function boot() {
      try { localStorage.removeItem("SUV_REF"); } catch {} // لینک دعوت حذف شد؛ فقط «کد معرف» داریم
      renderBox(); renderPill(); renderInviteSettings(); renderBotLink(false); renderBotButtons();
      try { // لینک «خرید» از pricing.html → index.html?upgrade=1 : صفحه‌ی پلن‌ها رو باز کن
        if (new URLSearchParams(location.search).get("upgrade")) { history.replaceState(null, "", location.pathname); setTimeout(openPage, 700); }
      } catch {}
      const q = new URLSearchParams(location.search).get("plus");
      if (q) {
        history.replaceState(null, "", location.pathname);
        refreshStatus().then(() => {
          if (q === "success" && isPlus()) { toast(t("✨ " + planLabel() + " فعال شد؛ لذت ببر!", "✨ " + planLabel() + " is active — enjoy!"), 5000); renderBox(); }
          else if (q === "success" || q === "pending") {
            toast(t("پرداختت در حال تأییده؛ چند لحظه‌ی دیگه دوباره سر بزن.", "Your payment is being confirmed; check back in a moment."), 5000);
            // Worker خودش سفارش‌های باز رو با زرین‌پال تطبیق می‌ده (reconcile)؛ چند بار وضعیت رو دوباره می‌گیریم تا فعال‌شدن سریع نمایش داده بشه
            [12000, 40000, 90000].forEach((ms) => setTimeout(() => refreshStatus().then(() => { if (isPlus()) { renderBox(); renderPill(); } }), ms));
          }
          else toast(t("پرداخت کامل نشد؛ حسابت روی پلن رایگان موند.", "Payment wasn't completed; you're still on the free plan."), 5000);
        });
      } else refreshStatus().then(() => { welcomeRef(); expiryReminder(); });
      document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshStatus(); });
      setInterval(refreshStatus, 10 * 60e3);
      startPromo();
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  } catch (e) {
    console.error("SUVRENO_PLUS_INIT_FAILED", e); // اپ اصلی ادامه می‌ده
  }
})();
