"use strict";
/* نمایش اطلاعیه‌ها و بنرهای پنل مدیریت داخل سایت */
(function () {
  var URL_ = "https://suvreno-plus.sydabolfazlmohsenpour.workers.dev/";
  var SEEN = "SUV_NOTICES_SEEN";
  var ICONS = { news: "📰", urgent: "🚨", update: "🆕", banner: "✨" };
  var seen = function () { try { return JSON.parse(localStorage.getItem(SEEN) || "[]"); } catch (e) { return []; } };
  var markSeen = function (k) { try { localStorage.setItem(SEEN, JSON.stringify(seen().concat(k).slice(-60))); } catch (e) {} };

  function el(tag, css, text) {
    var x = document.createElement(tag);
    if (css) x.style.cssText = css;
    if (text) x.textContent = text;
    return x;
  }

  function show(list) {
    var done = seen();
    var fresh = list.filter(function (n) { return done.indexOf(n.id + ":" + n.title + ":" + n.body) < 0; });
    if (!fresh.length || document.getElementById("suvNotice")) return;
    var n = fresh[0], urgent = n.kind === "urgent";
    var box = el("div", "position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 62px);max-width:520px;margin:0 auto;z-index:9000;direction:rtl;text-align:right;padding:14px 16px;border-radius:16px;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.45);font-family:inherit;line-height:1.8;max-height:50vh;overflow:auto;background:" +
      (urgent ? "#7a1f2b" : "#151d33") + ";border:1px solid " + (urgent ? "#ff6b6b" : "rgba(123,92,255,.6)"));
    box.id = "suvNotice";
    box.setAttribute("role", urgent ? "alert" : "status");
    var x = el("button", "float:left;background:none;border:0;color:inherit;font-size:22px;cursor:pointer;padding:0 6px", "×");
    x.type = "button";
    x.setAttribute("aria-label", "بستن");
    x.onclick = function () { markSeen(n.id + ":" + n.title + ":" + n.body); box.remove(); show(list); };
    box.appendChild(x);
    box.appendChild(el("b", "display:block", (ICONS[n.kind] || "📣") + " " + n.title));
    if (n.body) box.appendChild(el("div", "font-size:13px;white-space:pre-wrap", n.body));
    if (n.link && /^https:\/\//.test(n.link)) {
      var a = el("a", "color:#8fd8ff;font-size:13px", "مشاهده");
      a.href = n.link; a.target = "_blank"; a.rel = "noopener noreferrer";
      box.appendChild(a);
    }
    document.body.appendChild(box);
  }

  var last = 0;
  function load() {
    if (Date.now() - last < 5 * 60000) return;
    last = Date.now();
    var token = "";
    try { token = localStorage.getItem("SUVRENO_SESSION") || ""; } catch (e) {}
    fetch(URL_, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "am-notices", sessionToken: token }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.ok && d.notices) show(d.notices); })
      .catch(function () {});
  }

  setTimeout(load, 2500);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
})();
