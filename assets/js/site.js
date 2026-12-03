/* Association Al Jiwar — motion & interactions (no library).
   Loaded in <head> so the "js" class is set before first paint: without JS everything stays visible. */
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.className += " js m-enter mo-js" + (reduce ? " reduce" : "");
  setTimeout(function () { root.classList.add("m-enter-done"); }, 700);   /* the kit's safety marks (motion.md, moments.md) */
  setTimeout(function () { root.classList.add("mo-safe"); }, 2500);

  document.addEventListener("DOMContentLoaded", function () {
    /* mobile menu */
    var b = document.querySelector(".burger"), nav = document.getElementById("nav");
    if (b && nav) b.addEventListener("click", function () { var o = nav.classList.toggle("open"); b.setAttribute("aria-expanded", o ? "true" : "false"); });


    /* v2 : onglets « Vous êtes… » */
    Array.prototype.forEach.call(document.querySelectorAll("[data-tabs]"), function (box) {
      var tabs = box.querySelectorAll("[role=tab]"), panels = box.querySelectorAll("[role=tabpanel]");
      var show = function (i, focus) {
        Array.prototype.forEach.call(tabs, function (t, k) { t.setAttribute("aria-selected", k === i ? "true" : "false"); t.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; });
        if (focus) tabs[i].focus();
      };
      Array.prototype.forEach.call(tabs, function (t, i) {
        t.addEventListener("click", function () { show(i); });
        t.addEventListener("keydown", function (e) {
          var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
          if (root.dir === "rtl") d = -d; e.preventDefault(); show((i + d + tabs.length) % tabs.length, true);
        });
      });
      show(0);
    });

    /* v2 : calcul de la part d'un partenaire (page Ramadan) */
    var calc = document.querySelector("[data-calc]");
    if (calc) {
      var range = calc.querySelector("input[type=range]"), price = +calc.getAttribute("data-price"), rate = +calc.getAttribute("data-rate"), stepN = +calc.getAttribute("data-step"),
          loc = calc.getAttribute("data-loc"), mail = calc.getAttribute("data-mail"), presets = calc.querySelectorAll("[data-n]");
      var out = function (k) { return calc.querySelector('[data-o="' + k + '"]'); };
      var fmt = function (n) { try { return Math.round(n).toLocaleString(loc); } catch (e) { return String(Math.round(n)); } };
      var setN = function (n) {
        n = Math.max(1, Math.min(+range.max, Math.round(+n) || 1)); range.value = n;
        var e = n * price / rate; e = e >= 1000 ? Math.round(e / 100) * 100 : e >= 100 ? Math.round(e / 10) * 10 : Math.round(e);
        out("n").textContent = fmt(n); out("dh").textContent = fmt(n * price); out("eur").textContent = "≈ " + fmt(e);
        out("fam").textContent = fmt(n); out("pct").textContent = fmt(n / stepN * 100) + " %";
        if (mail) out("cta").setAttribute("href", mail + encodeURIComponent(" (" + n + ")"));
        Array.prototype.forEach.call(presets, function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-n") === n ? "true" : "false"); });
      };
      range.addEventListener("input", function () { setN(range.value); });
      Array.prototype.forEach.call(presets, function (b) { b.addEventListener("click", function () { setN(b.getAttribute("data-n")); }); });
      setN(range.value);
    }

    /* v3 : les chiffres de preuve comptent une fois, quand ils entrent à l'écran (600 ms, exception voulue aux durées courtes) */
    var counts = [];   /* figures stand as written: no count on this kind of page */
    if (counts.length && "IntersectionObserver" in window && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      var cio = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return; cio.unobserve(e.target);
          var el = e.target, txt = el.textContent, m = txt.match(/\d+/); if (!m) return;
          var end = +m[0], t0 = null;
          var step = function (ts) { if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / 600), v = Math.round(end * (1 - Math.pow(1 - p, 3))); el.textContent = txt.replace(/\d+/, v); if (p < 1) requestAnimationFrame(step); };
          requestAnimationFrame(step);
        });
      }, { threshold: .6 });
      Array.prototype.forEach.call(counts, function (el) { cio.observe(el); });
    }

    /* carte : un lieu de la liste allume son point ; un point ouvre sa fiche */
    Array.prototype.forEach.call(document.querySelectorAll("[data-field]"), function (f) {
      var set = function (id, on) { var p = f.querySelector('[data-pin="' + id + '"]'); if (p) p.classList.toggle("on", on); };
      Array.prototype.forEach.call(f.querySelectorAll("[data-p]"), function (a) {
        var id = a.getAttribute("data-p");
        a.addEventListener("mouseenter", function () { set(id, true); }); a.addEventListener("mouseleave", function () { set(id, false); });
        a.addEventListener("focus", function () { set(id, true); }); a.addEventListener("blur", function () { set(id, false); });
      });
      Array.prototype.forEach.call(f.querySelectorAll("[data-pin]"), function (g) {
        var id = g.getAttribute("data-pin");
        g.addEventListener("mouseenter", function () { set(id, true); }); g.addEventListener("mouseleave", function () { set(id, false); });
        g.addEventListener("click", function () { var h = f.getAttribute("data-href"), t = g.getAttribute("data-first"); if (h && t) location.href = h + "#" + t; });
      });
    });

    /* header shadow once scrolled */
    var top = document.querySelector(".top");
    var onScroll = function () { if (top) top.classList.toggle("scrolled", window.scrollY > 10); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

    /* arriving on a #section: the scroll moments change the page height while they start, so land again once they have */
    if (location.hash.length > 1) window.addEventListener("load", function () { setTimeout(function () { var t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) t.scrollIntoView({ behavior: "instant", block: "start" }); }, 700); });

    /* one page: the menu marks the section on screen, and a menu tap closes the mobile menu */
    var secLinks = document.querySelectorAll("a[data-sec]");
    if (secLinks.length && "IntersectionObserver" in window) {
      var mark = function (id) { secLinks.forEach(function (l) { if (l.getAttribute("data-sec") === id) l.setAttribute("aria-current", "page"); else l.removeAttribute("aria-current"); }); };
      var ids = []; secLinks.forEach(function (l) { var id = l.getAttribute("data-sec"); if (ids.indexOf(id) < 0 && document.getElementById(id)) ids.push(id); });
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) mark(e.target.id); }); }, { rootMargin: "-45% 0px -50% 0px" });
      ids.forEach(function (id) { io.observe(document.getElementById(id)); });
      secLinks.forEach(function (l) { l.addEventListener("click", function () { var n = document.getElementById("nav"), b = document.querySelector(".burger"); if (n && n.classList.contains("open")) { n.classList.remove("open"); if (b) b.setAttribute("aria-expanded", "false"); document.body.classList.remove("nav-open"); } }); });
    }

    /* reveal on scroll (staggered with --d) */
    var items = document.querySelectorAll(".rv");
    if (!reduce && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
      items.forEach(function (el) { io.observe(el); });
    } else items.forEach(function (el) { el.classList.add("in"); });

    /* count-up for numbers in stat tiles ("120", "1 500+", "50,000+") */
    if (!reduce && "IntersectionObserver" in window) {
      var co = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return; co.unobserve(e.target);
          var el = e.target, raw = el.textContent, m = raw.match(/^(\D*)([\d\s.,]+)(.*)$/); if (!m) return;
          var digits = m[2].replace(/[^\d]/g, ""), end = parseInt(digits, 10); if (!end) return;
          var sep = (m[2].match(/[\s.,]/) || [""])[0], t0 = performance.now(), dur = 1400;
          var fmt = function (n) { var s = String(n); return sep ? s.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : s; };
          (function tick(t) { var p = Math.min(1, (t - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - p, 3))); el.textContent = m[1] + fmt(v) + m[3]; if (p < 1) requestAnimationFrame(tick); })(t0);
        });
      }, { threshold: 0.6 });
      document.querySelectorAll(".stat strong").forEach(function (el) { co.observe(el); });
    }

    /* hero: cards follow the pointer a little */
    var art = document.querySelector("[data-tilt]"), box = document.querySelector(".hero-box");
    if (art && box && !reduce && window.matchMedia("(pointer: fine)").matches) {
      box.addEventListener("pointermove", function (e) {
        var r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        art.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg"); art.style.setProperty("--ry", (x * 8).toFixed(2) + "deg");
      });
      box.addEventListener("pointerleave", function () { art.style.setProperty("--rx", "0deg"); art.style.setProperty("--ry", "0deg"); });
    }

    /* gallery: drag to scroll on desktop, arrows with keyboard */
    var g = document.querySelector(".gallery");
    if (g) {
      var down = false, sx = 0, sl = 0, moved = false;
      g.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse") return; down = true; moved = false; sx = e.clientX; sl = g.scrollLeft; g.classList.add("drag"); });
      window.addEventListener("pointerup", function () { down = false; g.classList.remove("drag"); });
      g.addEventListener("pointermove", function (e) { if (!down) return; var dx = e.clientX - sx; if (Math.abs(dx) > 4) moved = true; g.scrollLeft = sl - dx; });
      g.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
      g.addEventListener("dragstart", function (e) { e.preventDefault(); });
    }

    /* copy buttons (RIB) */
    document.querySelectorAll(".copy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var txt = btn.getAttribute("data-copy"), label = btn.textContent;
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () {
          btn.textContent = btn.getAttribute("data-done"); btn.classList.add("ok");
          setTimeout(function () { btn.textContent = label; btn.classList.remove("ok"); }, 1800);
        }, function () { window.prompt("", txt); });
      });
    });

    /* contact form -> WhatsApp */
    var f = document.querySelector(".waform");
    if (f) f.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = f.msg.value.trim() + "\n\n— " + f.name.value.trim();
      window.open("https://wa.me/" + f.getAttribute("data-wa") + "?text=" + encodeURIComponent(text), "_blank", "noopener");
    });
  });
})();

/* ---------- FAQ assistant (no AI: answers only from the association's FAQ) ---------- */
document.addEventListener("DOMContentLoaded", function () {
  var box = document.querySelector("[data-chat]"); if (!box) return;
  var data; try { data = JSON.parse(box.querySelector(".chat-data").textContent); } catch (e) { return; }
  var fab = box.querySelector(".chat-fab"), panel = box.querySelector(".chat-panel"), log = box.querySelector(".chat-log"), form = box.querySelector(".chat-form");
  var norm = function (t) { return String(t).toLowerCase().normalize("NFD").replace(/[̀-ًͯ-ٰٟ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}\s]/gu, " "); };
  var words = function (t) { return norm(t).split(/\s+/).filter(function (w) { return w.length > 2; }); };
  var stem = function (w) { return w.slice(0, Math.max(4, Math.ceil(w.length * 0.7))); };
  var index = data.faq.map(function (f) { return { f: f, q: words(f.q).map(stem), a: words(f.a).map(stem) }; });
  function say(text, who) { var p = document.createElement("div"); p.className = "msg " + (who || "bot"); p.textContent = text; log.appendChild(p); log.scrollTop = log.scrollHeight; return p; }
  function chips(skip) {
    var wrap = document.createElement("div"); wrap.className = "chips-q";
    data.faq.filter(function (f) { return f !== skip; }).slice(0, 4).forEach(function (f) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = f.q;
      b.addEventListener("click", function () { wrap.remove(); ask(f.q, f); }); wrap.appendChild(b);
    });
    log.appendChild(wrap); log.scrollTop = log.scrollHeight;
  }
  function links() {
    var wrap = document.createElement("div"); wrap.className = "chips-q";
    data.links.forEach(function (l) { var a = document.createElement("a"); a.href = l[1]; a.textContent = l[0]; if (/^https/.test(l[1])) { a.target = "_blank"; a.rel = "noopener"; } wrap.appendChild(a); });
    log.appendChild(wrap); log.scrollTop = log.scrollHeight;
  }
  function best(q) {
    var t = words(q).map(stem); if (!t.length) return null;
    var top = null, score = 0;
    index.forEach(function (it) {
      var sc = 0; t.forEach(function (w) { if (it.q.indexOf(w) >= 0) sc += 2; else if (it.a.indexOf(w) >= 0) sc += 1; });
      if (sc > score) { score = sc; top = it.f; }
    });
    return score >= 2 ? top : null;
  }
  function ask(q, known) {
    say(q, "me");
    var f = known || best(q);
    setTimeout(function () { if (f) { say(f.a); chips(f); } else { say(data.ui.no); links(); } }, 350);
  }
  function open(o) {
    panel.hidden = !o; fab.setAttribute("aria-expanded", o ? "true" : "false"); box.classList.toggle("open", o);
    if (o && !log.childNodes.length) { say(data.ui.hello); chips(); }
    if (o) setTimeout(function () { form.q.focus(); }, 50);
  }
  fab.addEventListener("click", function () { open(panel.hidden); });
  box.querySelector(".chat-x").addEventListener("click", function () { open(false); fab.focus(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) open(false); });
  form.addEventListener("submit", function (e) { e.preventDefault(); var q = form.q.value.trim(); if (!q) return; form.q.value = ""; ask(q); });
});

/* ---------- polish: headline reveal, smart header, card shuffle, image fade, lightbox ---------- */
document.addEventListener("DOMContentLoaded", function () {
  var reduce = document.documentElement.classList.contains("reduce");

  /* headline words rise one after another (a title cut into sentences keeps one block per sentence) */
  if (false) document.querySelectorAll(".a-hero h1, .phead h1, .article h1").forEach(function (h) {
    var parts = h.querySelectorAll(":scope > span.s"), i = 0;
    var split = function (el) {
      var words = el.textContent.trim().split(/\s+/);
      el.textContent = "";
      words.forEach(function (w, k) {
        var o = document.createElement("span"), n = document.createElement("span");
        o.className = "w"; n.className = "wi"; n.style.setProperty("--i", i++); n.textContent = w;
        o.appendChild(n); el.appendChild(o); if (k < words.length - 1) el.appendChild(document.createTextNode(" "));
      });
    };
    if (parts.length) Array.prototype.forEach.call(parts, split); else split(h);
    h.classList.add("words");
  });

  /* header hides when scrolling down, comes back when scrolling up */
  var top = document.querySelector(".top"), nav = document.getElementById("nav"), last = window.scrollY;
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    /* the header stays the same at every scroll position */
    last = y;
  }, { passive: true });

  /* images fade in once loaded */
  document.querySelectorAll("main img").forEach(function (im) {
    if (im.complete && im.naturalWidth) return;
    im.classList.add("fade");
    im.addEventListener("load", function () { im.classList.add("loaded"); }, { once: true });
    im.addEventListener("error", function () { im.classList.add("loaded"); }, { once: true });
  });

  /* hero cards take turns in front */
  var fan = document.querySelector(".fan"), cards = fan ? fan.querySelectorAll(".fan-card") : [];
  if (!reduce && cards.length === 3) {
    var order = ["f0", "f1", "f2"], paused = false;
    fan.addEventListener("mouseenter", function () { paused = true; });
    fan.addEventListener("mouseleave", function () { paused = false; });
    setInterval(function () {
      if (paused || document.hidden) return;
      order.unshift(order.pop());
      cards.forEach(function (cd, i) { cd.classList.remove("f0", "f1", "f2"); cd.classList.add(order[i]); });
    }, 4200);
  }

  /* gallery lightbox */
  var items = Array.prototype.slice.call(document.querySelectorAll(".g-item"));
  if (items.length && window.HTMLDialogElement) {
    var dlg = document.createElement("dialog"); dlg.className = "lightbox";
    dlg.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure><button class="lb-x" type="button" aria-label="×">×</button><button class="lb-p" type="button" aria-label="‹">‹</button><button class="lb-n" type="button" aria-label="›">›</button>';
    document.body.appendChild(dlg);
    var cur = 0, im = dlg.querySelector("img"), cap = dlg.querySelector("figcaption"), rtl = document.documentElement.dir === "rtl";
    var show = function (i) {
      cur = (i + items.length) % items.length;
      var src = items[cur].querySelector("img"), fc = items[cur].querySelector("figcaption");
      im.src = src.getAttribute("src") || src.currentSrc; im.alt = src.alt; cap.textContent = fc ? fc.textContent : "";
    };
    items.forEach(function (it, i) {
      it.tabIndex = 0; it.setAttribute("role", "button");
      var go = function () { show(i); dlg.showModal(); };
      it.addEventListener("click", function () { if (!document.querySelector(".gallery.drag")) go(); });
      it.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });
    dlg.querySelector(".lb-x").addEventListener("click", function () { dlg.close(); });
    dlg.querySelector(".lb-p").addEventListener("click", function () { show(cur + (rtl ? 1 : -1)); });
    dlg.querySelector(".lb-n").addEventListener("click", function () { show(cur + (rtl ? -1 : 1)); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") show(cur - 1); if (e.key === "ArrowRight") show(cur + 1); });
  }
});

/* ---------- light / dark mode (remembered per visitor; follows the system by default) ---------- */
(function () {
  var root = document.documentElement, saved = null;
  try { saved = localStorage.getItem("aj-theme"); } catch (e) { /* private mode */ }
  var dark = saved === "dark";   // light on first visit; dark only if the visitor chose it
  root.setAttribute("data-theme", dark ? "dark" : "light");
  document.addEventListener("DOMContentLoaded", function () {
    var b = document.querySelector(".theme-btn"); if (!b) return;
    var label = function () { var d = root.getAttribute("data-theme") === "dark"; b.setAttribute("aria-label", d ? b.dataset.l : b.dataset.d); b.title = b.getAttribute("aria-label"); };
    label();
    b.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.classList.add("theme-anim");
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("aj-theme", next); } catch (e) { /* ignore */ }
      label();
      setTimeout(function () { root.classList.remove("theme-anim"); }, 450);
    });
  });
})();
