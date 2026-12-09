/* =====================================================================
   Suvreno — «الان دارم چه‌کار می‌کنم؟»
   زیر لوگوی انتظار، توضیحی می‌آید که هوش مصنوعی برای همان پیام نوشته است (Worker: plus-think).
   - هیچ متن آماده/ثابتی وجود ندارد؛ تا متن نرسیده فقط لوگو دیده می‌شود.
   - زبان: همان زبان انتخابی کاربر (AM_LANG_PREF). با لمس خط، همه‌ی مرحله‌ها در یک پنل دیده می‌شوند.
   - فقط برای کاربرِ وارد‌شده. علامت 🌐 فقط وقتی می‌آید که جست‌وجو واقعاً انجام می‌شود.
   هر خطایی اینجا رخ بده، خودِ چت دست‌نخورده کار می‌کند.
   ===================================================================== */
(function () {
  "use strict";
  try {
    if (window.SuvThink) return;
    var PLUS_URL = "https://suvreno-plus.sydabolfazlmohsenpour.workers.dev/";
    var MAIN_URL = "https://suvreno.sydabolfazlmohsenpour.workers.dev/";
    var MODES = { chat: 1, search: 1, image: 1, "generate-image": 1, "file-analysis": 1, "multi-attach": 1 };
    var PLAN_AFTER = 150, STEP_EVERY = 3500;
    var box = document.getElementById("messages");
    if (!box) return;
    var S = null, ctx = null, searching = false, panel = null;

    function en() { try { return localStorage.getItem("AM_LANG_PREF") === "en"; } catch (e) { return false; } }
    function t(fa, e) { return en() ? e : fa; }
    function token() { try { return localStorage.getItem("SUVRENO_SESSION") || ""; } catch (e) { return ""; } }
    function short(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n).trim() + "…" : s; }
    function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }

    function domText() {
      var all = box.querySelectorAll(".message.user .bubble");
      if (!all.length) return "";
      var c = all[all.length - 1].cloneNode(true);
      c.querySelectorAll(".message-time,.msg-actions,button").forEach(function (x) { x.remove(); });
      return (c.textContent || "").trim();
    }
    function request() { return String((ctx && ctx.message) || domText() || "").slice(0, 1000); }

    function kind(row) {
      if (row.querySelector(".am-image-work-bubble")) return ctx && ctx.edit ? "edit" : "image";
      if (ctx && (ctx.mode === "file-analysis" || ctx.files)) return "file";
      if (ctx && ctx.hasImage) return "vision";
      return searching ? "search" : "answer";
    }

    function steps() { return S.plan || []; }
    function index() { return Math.max(0, Math.min(Math.floor((Date.now() - S.stepFrom) / STEP_EVERY), steps().length - 1)); }
    function secs() { var n = Math.round((Date.now() - S.start) / 1000); return en() ? n + "s" : n.toLocaleString("fa-IR") + " ثانیه"; }
    function nowText() { return (searching ? "🌐 " : "") + steps()[index()]; }

    function css() {
      if (document.getElementById("suvThinkCss")) return;
      var st = el("style"); st.id = "suvThinkCss";
      st.textContent = ".st-line{display:flex;align-items:center;gap:8px;max-width:min(420px,82vw);margin-top:6px;padding:8px 12px;border-radius:14px;border:1px solid rgba(var(--ac1-rgb,123,92,255),.35);background:rgba(var(--ac1-rgb,123,92,255),.08);color:inherit;font:inherit;font-size:13px;line-height:1.8;text-align:start;cursor:pointer}"
        + ".st-txt{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;background:linear-gradient(90deg,currentColor 35%,rgba(var(--ac1-rgb,123,92,255),1) 50%,currentColor 65%);background-size:250% 100%;animation:stShine 2.4s linear infinite}.st-more{opacity:.6;font-size:16px;flex:none}"
        + ".am-image-work-bubble .st-line{order:2;z-index:1;margin:0}"
        + ".st-txt span{opacity:1}.st-in{animation:stIn .35s ease}@keyframes stIn{from{opacity:0;transform:translateY(4px)}}@keyframes stShine{from{background-position:100% 0}to{background-position:-150% 0}}"
        + "@supports (-webkit-background-clip:text){.st-txt{-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}}"
        + ".am-thinking-row.st-on .am-image-work-label,.am-thinking-row.st-on .plus-search-label{display:none}"
        + ".st-ov{position:fixed;inset:0;z-index:100001;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55);padding:10px}"
        + ".st-box{width:min(520px,100%);max-height:80vh;display:flex;flex-direction:column;border-radius:22px;background:var(--surface,#10151c);color:var(--text,#fff);border:1px solid rgba(127,127,127,.35);box-shadow:0 10px 40px rgba(0,0,0,.45)}"
        + ".st-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid rgba(127,127,127,.25)}.st-x{width:36px;height:36px;border-radius:50%;border:1px solid rgba(127,127,127,.4);background:rgba(127,127,127,.18);color:inherit;font-size:22px;line-height:1;cursor:pointer;flex:none}"
        + ".st-body{overflow:auto;padding:12px 16px 18px}.st-q{padding:8px 12px;border-radius:12px;background:rgba(127,127,127,.14);font-size:13px;line-height:1.9;margin-bottom:10px;overflow-wrap:anywhere}"
        + ".st-step{display:flex;gap:10px;align-items:flex-start;padding:7px 0;font-size:14px;line-height:1.8}.st-dot{width:18px;height:18px;margin-top:3px;flex:none;border-radius:50%;border:2px solid rgba(127,127,127,.45);display:flex;align-items:center;justify-content:center;font-size:11px;box-sizing:border-box}"
        + ".st-step.todo{opacity:.45}.st-step.done .st-dot{border-color:#2ecc71;background:#2ecc71;color:#fff}.st-step.now{font-weight:700}.st-step.now .st-dot{border-color:rgba(var(--ac1-rgb,123,92,255),1);border-top-color:transparent;animation:stSpin .9s linear infinite}@keyframes stSpin{to{transform:rotate(360deg)}}"
        + ".st-foot{margin-top:10px;font-size:12px;opacity:.65;line-height:1.8}"
        + "@media (prefers-reduced-motion:reduce){.st-txt,.st-in,.st-step.now .st-dot{animation:none}}";
      document.head.appendChild(st);
    }

    function attach(row) {
      var col = row.querySelector(".bubble-col") || row;
      var b = el("button", "st-line"); b.type = "button";
      b.setAttribute("aria-label", t("دیدن توضیح کامل", "See what is happening"));
      b.appendChild(el("span", "st-txt")); b.appendChild(el("span", "st-more", en() ? "›" : "‹"));
      b.dir = en() ? "ltr" : "rtl";
      b.addEventListener("click", openPanel);
      S.row = row; S.line = b; S.host = row.querySelector(".am-image-work-bubble") || col;
    }

    /* خط فقط وقتی متن هوش مصنوعی رسیده باشد اضافه می‌شود؛ آن‌وقت متن ثابتِ کادر تصویر/جست‌وجو هم پنهان می‌شود */
    function mount() {
      if (S.line.isConnected) return;
      S.row.classList.add("st-on");
      S.host.appendChild(S.line);
      if (window.amFollow) window.amFollow(); else box.scrollTop = box.scrollHeight;
    }

    function render() {
      if (!S) return;
      if (S.plan && S.row && S.row.isConnected) {
        mount();
        var tx = S.line.firstChild, v = nowText();
        if (tx.textContent !== v) { tx.textContent = v; S.line.classList.remove("st-in"); void S.line.offsetWidth; S.line.classList.add("st-in"); }
      }
      if (panel && !S.ended) drawPanel();
    }

    function drawPanel() {
      if (!panel || !panel.data) return;
      var d = panel.data, i = d.ended ? d.list.length : null, body = panel.body;
      if (!d.ended) { d.list = steps(); i = index(); }
      var top = body.scrollTop;
      var key = [d.ended, i, d.list.join("|")].join("#");
      if (panel.key !== key) {
        panel.key = key; body.textContent = "";
        if (d.q) body.appendChild(el("div", "st-q", short(d.q, 300)));
        d.list.forEach(function (s, n) {
          if (d.ended && n > d.reached) return;
          var state = d.ended || n < i ? "done" : n === i ? "now" : "todo";
          var r = el("div", "st-step " + state); r.appendChild(el("span", "st-dot", state === "done" ? "✓" : "")); r.appendChild(el("span", "", s)); body.appendChild(r);
        });
        panel.foot = el("div", "st-foot"); body.appendChild(panel.foot);
        body.scrollTop = top;
      }
      panel.title.textContent = d.ended ? t("کار این پیام تمام شد", "Finished with this message") : t("سوورنو دارد کار می‌کند…", "Suvreno is working…");
      panel.foot.textContent = d.ended ? t("برای دیدن نتیجه، این پنجره را ببند.", "Close this window to see the result.") : t("زمان سپری‌شده: ", "Elapsed: ") + secs() + t(" · مرحله‌ها خلاصه‌ای از روند کار است.", " · Steps are a summary of the process.");
    }

    function openPanel() {
      if (!S || panel) return;
      css();
      var ov = el("div", "st-ov"), b = el("div", "st-box"), h = el("div", "st-head"), title = el("b"), x = el("button", "st-x", "×"), body = el("div", "st-body");
      b.dir = en() ? "ltr" : "rtl"; x.type = "button"; x.setAttribute("aria-label", t("بستن", "Close"));
      b.setAttribute("role", "dialog");
      h.appendChild(title); h.appendChild(x); b.appendChild(h); b.appendChild(body); ov.appendChild(b);
      panel = { ov: ov, title: title, body: body, data: { q: S.q, list: steps(), ended: false, reached: 0 }, key: "" };
      var close = function () { ov.remove(); panel = null; };
      x.addEventListener("click", close);
      ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
      document.body.appendChild(ov);
      drawPanel();
    }

    function askPlan(session) {
      if (session !== S || S.asked || !token() || S.q.length < 2 || !window.fetch) return;
      S.asked = true;
      /* text/plain تا مرورگر درخواستِ اضافه‌ی OPTIONS نفرستد (صرفه‌جویی در سقف درخواست‌ها) */
      rawFetch(PLUS_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify({ mode: "plus-think", sessionToken: token(), text: S.q.slice(0, 400), kind: S.kind, search: searching, lang: en() ? "en" : "fa" }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (session !== S || !j || !j.ok || !Array.isArray(j.steps)) return;
          var list = j.steps.filter(function (s) { return typeof s === "string" && s.trim(); }).slice(0, 3);
          if (!list.length) return;
          S.plan = list; S.stepFrom = Date.now(); render();
        })
        .catch(function () { });
    }

    function start(row) {
      css();
      S = { start: Date.now(), stepFrom: Date.now(), q: "", kind: "answer", plan: null, asked: false, ended: false };
      S.q = domText();
      S.kind = kind(row);
      attach(row);
      var me = S;
      me.tick = setInterval(render, 700);
      me.planTimer = setTimeout(function () { askPlan(me); }, PLAN_AFTER);
    }
    function end() {
      if (!S) return;
      clearInterval(S.tick); clearTimeout(S.planTimer);
      if (panel) { panel.data.list = steps(); panel.data.reached = index(); panel.data.ended = true; drawPanel(); }
      S.ended = true; S = null; ctx = null; searching = false;
    }
    function sync() {
      var rows = box.querySelectorAll(".am-thinking-row"), row = rows[rows.length - 1];
      if (!row) { end(); return; }
      if (!S) { start(row); return; }
      if (S.row !== row) { S.line.remove(); attach(row); S.kind = kind(row); render(); }
    }
    function refresh() {
      if (!S) return;
      S.q = request(); S.kind = kind(S.row); render();
      /* اگر موقع شروع هنوز متن پیام معلوم نبود، حالا که معلوم شد بپرس */
      var me = S; clearTimeout(me.planTimer); me.planTimer = setTimeout(function () { askPlan(me); }, PLAN_AFTER);
    }

    /* نوع و متن درخواست از همان درخواستی که برنامه می‌فرستد خوانده می‌شود (بدون تغییر در آن) */
    var rawFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      try {
        var url = typeof input === "string" ? input : (input && input.url) || "";
        if (url.indexOf(MAIN_URL) === 0 && init && typeof init.body === "string") {
          var b = JSON.parse(init.body), mode = String(b.mode || "chat").toLowerCase();
          if (MODES[mode]) {
            ctx = { mode: mode, message: String(b.message || b.prompt || ""), hasImage: !!(b.imageData || b.image), files: !!(b.fileData || (b.attachments && b.attachments.length)), edit: !!(b.imageData && b.imgIntent && b.imgIntent.intent === "edit") };
            refresh();
          }
        }
      } catch (e) { }
      return rawFetch(input, init);
    };

    window.SuvThink = {
      /* علامت «خاموش» نادیده گرفته می‌شود: درخواست‌های پس‌زمینه زود خاموشش می‌کنند؛ تا پایان همین پیام معتبر است */
      search: function (v) { if (!v || searching || !S) return; searching = true; refresh(); }
    };
    new MutationObserver(sync).observe(box, { childList: true, subtree: true });
    sync();
  } catch (e) { console.error("suv-think", e); }
})();
