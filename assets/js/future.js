/* Association Al Jiwar — the dynamic layer: scroll progress, arrivals, pointer light, magnetic buttons,
   tilting hero cards, a particle network in the hero. Nothing hides without this script; reduced motion rests. */
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  root.classList.add("fx");

  function ready(fn) { if (document.readyState !== "loading") fn(); else document.addEventListener("DOMContentLoaded", fn); }

  ready(function () {
    /* hero title: each sentence resolves out of blur */
    document.querySelectorAll(".a-title .s").forEach(function (s, i) { s.style.setProperty("--i", i); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add("fx-ready"); }); }); setTimeout(function () { root.classList.add("fx-ready"); }, 350);

    /* scroll progress */
    var bar = document.createElement("div"); bar.className = "fx-progress"; bar.setAttribute("aria-hidden", "true"); document.body.appendChild(bar);
    var ticking = false;
    function prog() { ticking = false; var h = document.documentElement.scrollHeight - innerHeight; bar.style.setProperty("--p", h > 0 ? Math.min(1, scrollY / h).toFixed(4) : 0); }
    addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(prog); } }, { passive: true }); prog();

    if (reduce) return;

    /* arrivals: groups stagger, photographs wipe open; never inside the scroll moments */
    var groups = [
      [".one-head, .story-head, .a-end .wrap > *, #collaborer > .wrap > h2, #collaborer > .wrap > .pill-label, #collaborer > .wrap > .one-lead", ""],
      [".act-grid > li, .act-mini > li, .proj-row, .forces > li, .rm-two > *, .rm-cal > li, .rm-get > li, .one-goals > li, .proj-nav > *, .split > *, .proj-body > *, .statement .wrap > *", ""],
      [".lean-fig, .proj-fig2, .rm-fig", "wipe"]
    ];
    var els = [];
    groups.forEach(function (g) {
      document.querySelectorAll(g[0]).forEach(function (el) {
        if (el.closest("[data-moment]") || el.closest(".hero")) return;
        var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
        el.setAttribute("data-fx", g[1]); el.style.setProperty("--i", Math.min(sib, 6)); els.push(el);
      });
    });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("fx-on"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: .08 });
      els.forEach(function (el) { io.observe(el); });
    } else els.forEach(function (el) { el.classList.add("fx-on"); });
    /* anything already above the fold or jumped past arrives at once */
    setTimeout(function () { els.forEach(function (el) { if (el.getBoundingClientRect().bottom < 0) el.classList.add("fx-on"); }); }, 900);

    if (!fine) return;

    /* the light that follows the pointer on glass surfaces */
    document.addEventListener("pointermove", function (e) {
      var t = e.target.closest && e.target.closest(".act-card, .card, .proj-facts, .proj-nav-a, .split > div, .proj-row");
      if (!t) return;
      var r = t.getBoundingClientRect();
      t.style.setProperty("--mx", (e.clientX - r.left) + "px"); t.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });

    /* the pointer's aura */
    var aura = document.createElement("div"); aura.className = "fx-aura"; aura.setAttribute("aria-hidden", "true"); document.body.appendChild(aura);
    var ax = innerWidth / 2, ay = innerHeight / 3, tx = ax, ty = ay, moving = false;
    function follow() { ax += (tx - ax) * .12; ay += (ty - ay) * .12; aura.style.setProperty("--ax", ax.toFixed(1) + "px"); aura.style.setProperty("--ay", ay.toFixed(1) + "px"); if (Math.abs(tx - ax) + Math.abs(ty - ay) > .5) requestAnimationFrame(follow); else moving = false; }
    addEventListener("pointermove", function (e) { tx = e.clientX; ty = e.clientY; if (!moving) { moving = true; requestAnimationFrame(follow); } }, { passive: true });

    /* magnetic buttons */
    document.querySelectorAll(".btn-lg, .btn-orange, .btn-line").forEach(function (b) {
      b.addEventListener("pointermove", function (e) { var r = b.getBoundingClientRect(); var dx = (e.clientX - r.left - r.width / 2) / r.width, dy = (e.clientY - r.top - r.height / 2) / r.height; b.style.transform = "translate(" + (dx * 10).toFixed(1) + "px," + (dy * 8).toFixed(1) + "px)"; });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });

    /* hero cards tilt toward the pointer */
    var hero = document.querySelector(".a-hero"), doors = hero && hero.querySelector(".doors");
    if (hero && doors) {
      hero.addEventListener("pointermove", function (e) { var r = doors.getBoundingClientRect(); var dx = (e.clientX - (r.left + r.width / 2)) / innerWidth, dy = (e.clientY - (r.top + r.height / 2)) / innerHeight; doors.style.setProperty("--ry", (dx * 16).toFixed(2) + "deg"); doors.style.setProperty("--rx", (-dy * 12).toFixed(2) + "deg"); });
      hero.addEventListener("pointerleave", function () { doors.style.setProperty("--ry", "0deg"); doors.style.setProperty("--rx", "0deg"); });
    }
  });

  /* a quiet network of points in the hero, in the brand's blue and orange */
  ready(function () {
    if (reduce) return;
    var hero = document.querySelector(".a-hero"); if (!hero || !window.HTMLCanvasElement) return;
    var cv = document.createElement("canvas"); cv.className = "fx-net"; cv.setAttribute("aria-hidden", "true"); hero.insertBefore(cv, hero.firstChild);
    var ctx = cv.getContext("2d"); if (!ctx) return;
    var dpr = Math.min(1.5, window.devicePixelRatio || 1), W = 0, H = 0, pts = [], on = true, mx = -1e4, my = -1e4;
    function size() {
      var r = hero.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(70, W * H / 16000)); pts = [];
      for (var i = 0; i < n; i++) pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, o: Math.random() < .22 });
    }
    function dark() { return root.getAttribute("data-theme") === "dark"; }
    function frame() {
      if (!on) return;
      ctx.clearRect(0, 0, W, H);
      var d = dark(), lc = d ? "95,184,224" : "19,126,173";
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i]; p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1;
        var mdx = p.x - mx, mdy = p.y - my, md = mdx * mdx + mdy * mdy;
        if (md < 14400) { p.x += mdx / 60; p.y += mdy / 60; }
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j], dx = p.x - q.x, dy = p.y - q.y, dd = dx * dx + dy * dy;
          if (dd < 15000) { ctx.strokeStyle = "rgba(" + lc + "," + ((1 - dd / 15000) * (d ? .35 : .22)).toFixed(3) + ")"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
        ctx.fillStyle = p.o ? "rgba(242,156,43,.9)" : "rgba(" + lc + "," + (d ? .8 : .55) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.o ? 2.2 : 1.6, 0, 6.283); ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    size(); addEventListener("resize", function () { size(); });
    hero.addEventListener("pointermove", function (e) { var r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    hero.addEventListener("pointerleave", function () { mx = my = -1e4; });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { var v = es[0].isIntersecting && !document.hidden; if (v && !on) { on = true; requestAnimationFrame(frame); } else if (!v) on = false; }).observe(hero);
    document.addEventListener("visibilitychange", function () { if (document.hidden) on = false; else if (!on) { on = true; requestAnimationFrame(frame); } });
    requestAnimationFrame(frame);
  });
})();
