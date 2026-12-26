/* Association Al Jiwar — the behaviour of the site. Without this script everything stays readable. */
(function () {
  "use strict";
  var root = document.documentElement, $ = function (s, b) { return Array.prototype.slice.call((b || document).querySelectorAll(s)); }, rtl = root.dir === "rtl", IO = "IntersectionObserver" in window;

  /* a photo whose light version fails falls back to the original */
  var rescue = function (i) { if (i.hasAttribute("srcset")) { i.removeAttribute("srcset"); i.src = i.getAttribute("src"); } };
  document.addEventListener("error", function (e) { if (e.target && e.target.tagName === "IMG") rescue(e.target); }, true);
  $("img[srcset]").forEach(function (i) { if (i.complete && !i.naturalWidth && i.loading !== "lazy") rescue(i); });

  /* arrivals */
  var rv = $(".rv");
  if (IO) { var seen = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add("in"); seen.unobserve(e.target); } }); }, { rootMargin: "0px 0px -6% 0px" }); rv.forEach(function (e) { seen.observe(e); }); }
  else rv.forEach(function (e) { e.classList.add("in"); });

  /* the menu marks the section on screen */
  var links = $("[data-sec]"), ids = links.map(function (l) { return l.getAttribute("data-sec"); }).filter(function (x, i, a) { return a.indexOf(x) === i && document.getElementById(x); });
  if (IO && ids.length) {
    var mark = function (id) { links.forEach(function (l) { if (l.getAttribute("data-sec") === id) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current"); }); };
    var on = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) mark(e.target.id); }); }, { rootMargin: "-40% 0px -55% 0px" });
    ids.forEach(function (id) { on.observe(document.getElementById(id)); });
  }

  /* the map follows the project list: the row at mid-screen, or under the pointer, lights its place */
  $("[data-field]").forEach(function (f) {
    var rows = $("[data-p]", f), light = function (id) { $("[data-pin]", f).forEach(function (p) { p.classList.toggle("on", p.getAttribute("data-pin") === id); }); };
    if (IO) { var mid = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) light(e.target.getAttribute("data-p")); }); }, { rootMargin: "-45% 0px -50% 0px" }); rows.forEach(function (r) { mid.observe(r); }); }
    rows.forEach(function (r) { var go = function () { light(r.getAttribute("data-p")); }; r.addEventListener("mouseenter", go); r.addEventListener("focusin", go); });
  });

  /* on a phone the project list starts with three */
  $(".plist").forEach(function (l) {
    var b = l.parentNode.querySelector(".all"), t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (l.children.length < 6 || (t && l.contains(t))) return;
    l.classList.add("cut"); b.addEventListener("click", function () { var n = l.children[3]; l.classList.remove("cut"); n.querySelector("a").focus({ preventScroll: true }); });
  });

  /* tabs « Vous êtes… » */
  $("[data-tabs]").forEach(function (box) {
    var tabs = $("[role=tab]", box), panels = $("[role=tabpanel]", box);
    var show = function (i, focus) { tabs.forEach(function (t, k) { t.setAttribute("aria-selected", k === i ? "true" : "false"); t.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; }); if (focus) tabs[i].focus(); };
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { show(i); });
      t.addEventListener("keydown", function (e) { var d = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); show((i + d + tabs.length) % tabs.length, true); });
    });
    show(0);
  });

  /* a partner's share: baskets, cost, part of stage 1 */
  $("[data-calc]").forEach(function (box) {
    var g = function (k) { return box.getAttribute("data-" + k); }, range = box.querySelector("input"), out = function (k) { return box.querySelector('[data-o="' + k + '"]'); }, fmt = function (n) { return Math.round(n).toLocaleString(g("loc")); };
    var set = function (n) {
      n = Math.max(1, Math.min(+range.max, Math.round(+n) || 1)); range.value = n;
      var e = n * g("price") / g("rate"); e = e >= 1000 ? Math.round(e / 100) * 100 : e >= 100 ? Math.round(e / 10) * 10 : Math.round(e);
      out("n").textContent = fmt(n); out("dh").textContent = fmt(n * g("price")); out("eur").textContent = "≈ " + fmt(e); out("pct").textContent = Math.max(1, Math.round(n / g("step") * 100)) + "\u00a0%";
      if (g("mail")) { var ask = g("hello").replace("{n}", n).replace("{dh}", fmt(n * g("price"))); out("cta").href = g("mail") + encodeURIComponent(" (" + n + ")") + "&body=" + encodeURIComponent(ask); box.querySelector("[data-copy]").setAttribute("data-copy", ask); }
      $("[data-n]", box).forEach(function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-n") === n ? "true" : "false"); });
    };
    range.addEventListener("input", function () { set(range.value); });
    $("[data-n]", box).forEach(function (b) { b.addEventListener("click", function () { set(b.getAttribute("data-n")); }); });
    set(range.value);
  });

  /* on a phone the long check-list starts folded */
  var small = matchMedia("(max-width: 860px)"), folds = function () { $(".fold").forEach(function (d) { d.open = !small.matches; }); }; folds(); if (small.addEventListener) small.addEventListener("change", folds);
  $("[data-print]").forEach(function (b) { b.addEventListener("click", function () { $("img[loading=lazy]").forEach(function (i) { i.loading = "eager"; }); Promise.race([Promise.all($(".sheets img").map(function (i) { return i.complete ? 0 : new Promise(function (ok) { i.onload = i.onerror = ok; }); })), new Promise(function (ok) { setTimeout(ok, 6000); })]).then(function () { window.print(); }); }); });

  /* copy and share */
  var copy = function (b, text) {
    var label = b.innerHTML, done = function () { b.textContent = b.getAttribute("data-done"); setTimeout(function () { b.innerHTML = label; }, 2000); };
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(done, function () { window.prompt("", text); });
  };
  $("[data-copy]").forEach(function (b) { b.addEventListener("click", function () { copy(b, b.getAttribute("data-copy")); }); });
  $("[data-share]").forEach(function (b) { b.addEventListener("click", function () {
    var url = b.getAttribute("data-share");
    if (navigator.share && matchMedia("(pointer: coarse)").matches) navigator.share({ title: b.getAttribute("data-title"), url: url }).catch(function () { /* closed */ }); else copy(b, url);
  }); });

  /* photo viewer */
  var shots = $(".shot");
  if (shots.length && window.HTMLDialogElement) {
    var d = document.createElement("dialog"), w = document.body.dataset, cur = 0, x0 = null;
    d.className = "view"; d.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure><button class="v-x" type="button">×</button>' + (shots.length > 1 ? '<button class="v-p" type="button">‹</button><button class="v-n" type="button">›</button>' : "");
    document.body.appendChild(d);
    var q = function (s) { return d.querySelector(s); }, show = function (i) { cur = (i + shots.length) % shots.length; var s = shots[cur], im = q("img"); im.src = s.getAttribute("data-full"); im.alt = s.getAttribute("aria-label"); q("figcaption").textContent = im.alt + (shots.length > 1 ? "  ·  " + (cur + 1) + " / " + shots.length : ""); };
    var left = function () { show(cur + (rtl ? 1 : -1)); }, right = function () { show(cur + (rtl ? -1 : 1)); };
    q(".v-x").setAttribute("aria-label", w.close); q(".v-x").addEventListener("click", function () { d.close(); });
    if (shots.length > 1) { q(".v-p").setAttribute("aria-label", rtl ? w.next : w.prev); q(".v-n").setAttribute("aria-label", rtl ? w.prev : w.next); q(".v-p").addEventListener("click", left); q(".v-n").addEventListener("click", right); }
    shots.forEach(function (s, i) { s.addEventListener("click", function () { show(i); d.showModal(); }); });
    d.addEventListener("click", function (e) { if (e.target === d || e.target.tagName === "FIGURE") d.close(); });
    d.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") left(); if (e.key === "ArrowRight") right(); });
    d.addEventListener("pointerdown", function (e) { x0 = e.clientX; }); d.addEventListener("pointerup", function (e) { if (x0 !== null && Math.abs(e.clientX - x0) > 50) (e.clientX > x0 ? left : right)(); x0 = null; });
  }

  /* light or dark, remembered */
  $(".theme").forEach(function (b) {
    var name = function () { b.setAttribute("aria-label", root.dataset.theme === "dark" ? b.dataset.l : b.dataset.d); b.title = b.getAttribute("aria-label"); }; name();
    b.addEventListener("click", function () { var n = root.dataset.theme === "dark" ? "light" : "dark"; if (n === "dark") root.dataset.theme = n; else delete root.dataset.theme; try { localStorage.setItem("aj-theme", n); } catch (e) { /* private mode */ } name(); });
  });
})();
