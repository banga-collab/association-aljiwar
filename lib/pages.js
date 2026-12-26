/* Association Al Jiwar — the public pages: the one-page site, a page per project, an article, the 404.
   Every word comes from data/content.json (edited in /admin) or from the interface strings below. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");

module.exports = function (k) {
  const { ROOT, UI, icon, esc, tr, paras, img, safeUrl, digits, LANGS, LANG_NAMES, LOCALES, DEFAULT_URL, rmLive, sec, projList, fmtDate, faqItems } = k;

  const T = {
    fr: { brand: "Association Al Jiwar", see: "Voir nos projets", part: "Choisir ma part", when: "Quand", where: "Où", share: "Partager", shared: "Lien copié", copyMail: "Copier l'adresse", mailCopied: "Adresse copiée", call: "Appeler", faqT: "Questions fréquentes", back: "Retour à l'accueil", close: "Fermer", prev: "Photo précédente", next: "Photo suivante", nf: "Cette page n'existe pas.", also: "À voir aussi", photos: "photos", skip: "Aller au contenu", menu: "Menu", top: "Accueil", langs: "Langues", until: "Partenaires : répondez jusqu'au {d}", days: "encore {n} jours", day1: "dernier jour", hello: "Bonjour,\n\nNotre organisation souhaite réserver {n} paniers ({dh} DH) pour {r}.\n\nOrganisation :\nPersonne à contacter :\nTéléphone :\n", copyAsk: "Copier la demande", copied: "Demande copiée", doc: "Dossier partenaire", docText: "Tout le projet en quelques pages, à lire, à imprimer ou à envoyer à votre conseil.", docOpen: "Ouvrir le dossier", docPrint: "Imprimer ou enregistrer en PDF", stages: "Étape", contact: "Nous écrire", did: "Nos actions depuis 2016", hist: "Qui nous sommes", read: "Voir le projet" },
    ar: { brand: "جمعية الجوار", see: "شاهدوا مشاريعنا", part: "اختاروا مساهمتكم", when: "التاريخ", where: "المكان", share: "مشاركة", shared: "تم نسخ الرابط", copyMail: "نسخ العنوان", mailCopied: "تم نسخ العنوان", call: "اتصال", faqT: "أسئلة شائعة", back: "العودة إلى الرئيسية", close: "إغلاق", prev: "الصورة السابقة", next: "الصورة التالية", nf: "الصفحة غير موجودة.", also: "مشاريع أخرى", photos: "صور", skip: "تخطَّ إلى المحتوى", menu: "القائمة", top: "الرئيسية", langs: "اللغات", until: "للشركاء: راسلونا إلى غاية {d}", days: "بقي {n} يوماً", day1: "اليوم الأخير", hello: "السلام عليكم،\n\nترغب هيئتنا في التكفل بـ {n} قفة ({dh} درهم) ضمن مشروع {r}.\n\nالهيئة:\nالشخص المكلف بالتواصل:\nالهاتف:\n", copyAsk: "نسخ الطلب", copied: "تم نسخ الطلب", doc: "ملف الشركاء", docText: "المشروع كله في صفحات قليلة، للقراءة أو الطباعة أو العرض على مجلسكم.", docOpen: "فتح الملف", docPrint: "طباعة أو حفظ بصيغة PDF", stages: "المرحلة", contact: "راسلونا", did: "أعمالنا منذ 2016", hist: "من نحن", read: "شاهدوا المشروع" },
    en: { brand: "Al Jiwar Association", see: "See our projects", part: "Choose your share", when: "When", where: "Where", share: "Share", shared: "Link copied", copyMail: "Copy the address", mailCopied: "Address copied", call: "Call", faqT: "Frequently asked questions", back: "Back to the home page", close: "Close", prev: "Previous photo", next: "Next photo", nf: "This page does not exist.", also: "More projects", photos: "photos", skip: "Skip to content", menu: "Menu", top: "Home", langs: "Languages", until: "Partners: write to us by {d}", days: "{n} days left", day1: "last day", hello: "Hello,\n\nOur organisation would like to reserve {n} baskets ({dh} MAD) for {r}.\n\nOrganisation:\nContact person:\nPhone:\n", copyAsk: "Copy the request", copied: "Request copied", doc: "Partner file", docText: "The whole project in a few pages, to read, print or send to your board.", docOpen: "Open the file", docPrint: "Print or save as PDF", stages: "Stage", contact: "Write to us", did: "Our work since 2016", hist: "Who we are", read: "See the project" }
  };

  /* ---------- assets: light photographs, share pictures, versions ---------- */
  const list = d => { try { return fs.readdirSync(path.join(ROOT, d)); } catch (e) { return []; } };
  const WEB = {}; list("assets/img/terrain/web").forEach(f => { const m = /^([\w-]+)-(\d+)\.webp$/.exec(f); if (m) (WEB[m[1]] = WEB[m[1]] || []).push(+m[2]); });
  Object.values(WEB).forEach(a => a.sort((x, y) => x - y));
  const SHARE = new Set(list("assets/img/share").map(f => f.replace(/\.jpg$/, "")));
  const ver = {}; const asset = f => { if (!ver[f]) { let h = "1"; try { h = crypto.createHash("md5").update(fs.readFileSync(path.join(ROOT, f))).digest("hex").slice(0, 8); } catch (e) { /* missing file */ } ver[f] = "/" + f + "?v=" + h; } return ver[f]; };
  const nameOf = s => (/^\/assets\/img\/terrain\/([\w-]+)\.jpg$/.exec(String(s || "")) || [])[1];
  const webp = (n, w) => "/assets/img/terrain/web/" + n + "-" + w + ".webp";
  const full = s => { const n = nameOf(s), a = n && WEB[n]; return a ? webp(n, a[a.length - 1]) : s; };
  const setOf = s => { const n = nameOf(s), a = n && WEB[n]; return a ? a.map(w => webp(n, w) + " " + w + "w").join(", ") : ""; };
  function photo(src, alt, sizes, o) {
    const s = img(src); if (!s) return ""; o = o || {}; const set = setOf(s);
    return '<img src="' + esc(s) + '"' + (set ? ' srcset="' + set + '" sizes="' + sizes + '"' : "") + ' alt="' + esc(alt || "") + '"' + (o.pos ? ' style="object-position:' + esc(o.pos) + '"' : "") + (o.eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async">';
  }

  const BOOT = "(function(d){d.classList.add('js');try{if(localStorage.getItem('aj-theme')==='dark')d.dataset.theme='dark'}catch(e){}})(document.documentElement)";
  const bootHash = "'sha256-" + crypto.createHash("sha256").update(BOOT).digest("base64") + "'";

  const nb = x => String(x).replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u202f").replace(/ (DH|MAD|€|%|kg|درهم)/g, "\u00a0$1").replace(/(≈|«) /g, "$1\u00a0").replace(/ ([:;?!»])/g, "\u00a0$1").replace(/e-mail/g, "e\u2011mail");
  const firstPara = t => String(t || "").split(/\n\s*\n/)[0];
  const yearOf = p => (String(tr(p.when, "fr")).match(/\b(20\d\d)\b/) || [])[1] || "";
  const num = (v, lang) => String(v).replace(/[\s\u202f\u00a0]/g, lang === "en" ? "," : "\u202f");
  const unit = (q, lang) => lang === "ar" ? String(q).replace("kg", "كلغ").replace(/ L$/, " لتر").replace(/ g$/, " غ") : q;
  const cur = lang => lang === "en" ? "MAD" : lang === "ar" ? "درهم" : "DH";
  const mailto = (c, subject) => { const e = c.site && c.site.email; return e ? "mailto:" + e + (subject ? "?subject=" + encodeURIComponent(subject) : "") : ""; };
  const mailBody = (href, body) => href ? href + (href.includes("?") ? "&" : "?") + "body=" + encodeURIComponent(body) : "";
  /* the partners' deadline: shown while it is ahead, gone the day after */
  function until(c, lang) {
    const d = String((c.ramadan || {}).deadline || "").trim(); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Casablanca" }), n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5); if (!(n >= 0)) return null;
    return { text: T[lang].until.replace("{d}", fmtDate(d, lang)), left: n > 1 ? T[lang].days.replace("{n}", n) : n ? "" : T[lang].day1 };
  }
  const ld = o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";
  const baseOf = c => (safeUrl(c.site && c.site.siteUrl) || DEFAULT_URL).replace(/\/+$/, "");

  function navItems(c, lang) {
    const u = UI[lang], a = [["", T[lang].top, "top", "home"], ["about", u.about, "histoire", "book"], ["projects", u.projects, "projets", "pin"], ["donate", u.donate, "collaborer", "mail"]];
    if (rmLive(c)) a.splice(1, 0, ["ramadan", tr(c.ramadan.nav, lang), "ramadan", "moonsm"]);
    return a;
  }

  /* ---------- the frame of every page ---------- */
  function layout(c, lang, page, o) {
    const u = UI[lang], t = T[lang], s = c.site || {}, name = tr(s.name, lang) || t.brand, href = p => sec(lang, p), base = baseOf(c), url = l => base + "/" + l + "/" + page;
    const desc = esc(String(o.desc || "").replace(/\s+/g, " ").trim().slice(0, 170)), title = o.title ? o.title + " · " + name : name + " · " + tr(s.tagline, lang);
    const nav = navItems(c, lang), shareName = nameOf(img(o.image)), share = base + (shareName && SHARE.has(shareName) ? "/assets/img/share/" + shareName + ".jpg" : "/assets/img/og.jpg");
    const langs = cls => '<div class="langs ' + (cls || "") + '" role="group" aria-label="' + t.langs + '">' + LANGS.map(l => '<a href="/' + l + "/" + page + '" lang="' + l + '" hreflang="' + l + '" aria-label="' + LANG_NAMES[l] + '"' + (l === lang ? ' aria-current="true"' : "") + ">" + ({ ar: "ع", fr: "FR", en: "EN" })[l] + "</a>").join("") + "</div>";
    const socials = [["insta", s.instagram, "Instagram"], ["fb", s.facebook, "Facebook"], ["yt", s.youtube, "YouTube"]].filter(x => safeUrl(x[1])).map(x => '<a href="' + esc(safeUrl(x[1])) + '" target="_blank" rel="noopener">' + icon(x[0]) + x[2] + "</a>").join("");
    return '<!doctype html><html lang="' + lang + '" dir="' + (lang === "ar" ? "rtl" : "ltr") + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + esc(title) + '</title><meta name="description" content="' + desc + '">' +
      (o.noindex ? '<meta name="robots" content="noindex">' : '<link rel="canonical" href="' + url(lang) + '">' + LANGS.map(l => '<link rel="alternate" hreflang="' + l + '" href="' + url(l) + '">').join("") + '<link rel="alternate" hreflang="x-default" href="' + url(s.defaultLang || "fr") + '">') +
      '<meta property="og:type" content="' + (o.type || "website") + '"><meta property="og:site_name" content="' + esc(name) + '"><meta property="og:title" content="' + esc(o.title || name) + '"><meta property="og:description" content="' + desc + '"><meta property="og:url" content="' + url(lang) + '"><meta property="og:locale" content="' + LOCALES[lang] + '"><meta property="og:image" content="' + share + '"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">' +
      '<meta name="theme-color" content="#0a3f59"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" sizes="32x32" href="/assets/img/icon-32.png"><link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png"><link rel="manifest" href="/assets/site.webmanifest">' +
      '<link rel="preload" href="/assets/fonts/' + (lang === "ar" ? "baloo-ar" : "readex") + '.woff2" as="font" type="font/woff2" crossorigin>' + (o.preload || "") +
      "<script>" + BOOT + '</script><link rel="stylesheet" href="' + asset("assets/css/main.css") + '"><script src="' + asset("assets/js/main.js") + '" defer></script>' + (o.ld || []).map(ld).join("") + "</head>" +
      '<body class="' + (o.cls || "") + '" data-close="' + t.close + '" data-prev="' + t.prev + '" data-next="' + t.next + '"><a class="skip" href="#main">' + t.skip + "</a>" + (c._demo ? '<div class="demo">' + esc(u.demo) + "</div>" : "") +
      '<header class="top"><div class="wrap top-in"><a class="brand" href="/' + lang + '/"><img src="/assets/img/symbole.png" alt="" width="48" height="36"><span>' + esc(name) + '</span></a><nav class="nav" aria-label="' + t.menu + '">' +
        nav.map(n => '<a href="' + href(n[0]) + '" data-sec="' + n[2] + '"' + (n[0] === "ramadan" ? ' class="now"' : "") + ">" + esc(n[1]) + "</a>").join("") + '</nav><div class="top-end">' + langs() +
        '<button class="theme" type="button" data-l="' + esc(u.themeLight) + '" data-d="' + esc(u.themeDark) + '" aria-label="' + esc(u.themeDark) + '">' + icon("sun", "i-sun") + icon("moonsm", "i-moon") + '</button><a class="btn btn-main top-cta" href="/' + lang + '/#ecrire">' + esc(u.writeUs) + "</a></div></div></header>" +
      '<main id="main">' + o.body + "</main>" +
      '<footer class="foot"><div class="wrap foot-in"><a class="foot-logo" href="/' + lang + '/"><img src="/assets/img/logo-blanc.png" alt="' + esc(name) + '" width="150" height="138" loading="lazy"></a><div class="foot-mid"><p class="foot-say">' + esc(tr(s.tagline, lang)) + "</p>" + (tr(s.address, lang) ? "<p>" + esc(tr(s.address, lang)) + "</p>" : "") + "<p>" + esc(u.privacy) + '</p></div><nav aria-label="' + t.menu + ' 2">' + nav.map(n => '<a href="' + href(n[0]) + '">' + esc(n[1]) + "</a>").join("") + "</nav>" + (socials ? '<div class="foot-social">' + socials + "</div>" : "") +
        '</div><div class="wrap foot-end"><span>© ' + new Date().getFullYear() + " " + esc(name) + "</span><span>" + LANGS.map(l => '<a href="/' + l + "/" + page + '" lang="' + l + '" hreflang="' + l + '">' + LANG_NAMES[l] + "</a>").join("") + "</span></div></footer>" +
      '<nav class="tabs" aria-label="' + t.menu + ' 3">' + nav.map(n => '<a href="' + href(n[0]) + '" data-sec="' + n[2] + '">' + icon(n[3]) + "<span>" + esc(n[0] === "ramadan" ? n[1].replace(/\s*\d+$/, "") : n[1]) + "</span></a>").join("") + "</nav>" +
      (process.env.VERCEL && s.analytics !== "off" ? '<script defer src="/_vercel/insights/script.js"></script>' : "") + "</body></html>";
  }

  /* ---------- the map: every place of action, drawn from its coordinates ---------- */
  const COAST = [[31.80, -9.58], [31.65, -9.67], [31.51, -9.77], [31.39, -9.83], [31.10, -9.83], [30.84, -9.82], [30.70, -9.85], [30.63, -9.89], [30.54, -9.72], [30.43, -9.63], [30.36, -9.60], [30.20, -9.64], [30.08, -9.67], [29.95, -9.71]];
  /* the High Atlas as three rows of peaks, far to near: decoration, not relief data */
  const CHAIN = [[[30.98, -9.12], [31.12, -8.7], [31.2, -8.25], [31.34, -7.88], [31.52, -7.5]], [[30.84, -9.2], [30.98, -8.78], [31.03, -8.35], [31.17, -7.95], [31.36, -7.5]], [[30.70, -9.1], [30.82, -8.72], [30.80, -8.2], [30.98, -7.85], [31.14, -7.48]]];
  const xy = (lat, lng) => [((Number(lng) + 10.25) * 227.6).toFixed(1), ((31.80 - Number(lat)) * 264.9).toFixed(1)];
  const PEAKS = CHAIN.map((row, k) => { const pts = row.map(p => xy(p[0], p[1]).map(Number)), out = [];
    for (let i = 0; i < 9; i++) { const f = (i + (k % 2 ? .5 : 0)) / 9 * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), t = f - j, x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t, h = 30 + ((i * 7 + k * 5) % 5) * 6, w = h * .95, n = v => v.toFixed(1);
      out.push('<path class="pk pk' + k + '" d="M' + n(x - w) + " " + n(y) + "L" + n(x) + " " + n(y - h) + "L" + n(x + w) + " " + n(y) + 'Z"/><path class="pk-s" d="M' + n(x) + " " + n(y - h) + "L" + n(x + w) + " " + n(y) + "H" + n(x + w * .12) + "L" + n(x - w * .1) + " " + n(y - h * .45) + 'Z"/><path class="pk-n" d="M' + n(x) + " " + n(y - h) + "l" + n(w * .3) + " " + n(h * .3) + "l" + n(-w * .17) + " " + n(-h * .07) + "l" + n(-w * .13) + " " + n(h * .12) + "l" + n(-w * .15) + " " + n(-h * .1) + "l" + n(-w * .15) + " " + n(h * .05) + 'Z"/>'); }
    return out.join(""); }).join("");
  function map(c, lang, only) {
    const x = c.ui2 || {}, pl = (c.places || []).filter(p => isFinite(p.lat) && isFinite(p.lng)); if (!pl.length) return "";
    const line = a => a.map(p => xy(p[0], p[1]).join(",")).join(" "), lab = (s, px, py, cls) => '<text class="' + cls + '" x="' + px + '" y="' + py + '">' + esc(s) + "</text>";
    const one = only && pl.find(p => p.id === only), seat = pl.find(p => p.seat);
    return '<svg class="map' + (only ? " solo" : "") + '" viewBox="70 0 590 460" role="img" aria-label="' + esc(one ? tr(one.name, lang) : tr(x.mapAlt, lang)) + '"><polygon class="m-sea" points="0,0 ' + line(COAST) + ' 0,490"/><polyline class="m-coast" points="' + line(COAST) + '"/>' +
      PEAKS + '<text class="m-area" transform="translate(90 200) rotate(-90)">' + esc(tr(x.sea, lang)) + "</text>" + lab(tr(x.atlas, lang), 420, 92, "m-area") +
      (c.mapRefs || []).map(r => { const [px, py] = xy(r.lat, r.lng); return '<circle class="m-ref" cx="' + px + '" cy="' + py + '" r="3.5"/>' + lab(tr(r.name, lang), px, +py - 12, "m-ref-t"); }).join("") +
      (seat ? pl.filter(p => p !== seat).map(p => { const [ax, ay] = xy(seat.lat, seat.lng).map(Number), [bx, by] = xy(p.lat, p.lng).map(Number), d = Math.hypot(bx - ax, by - ay), up = Math.min(70, d * .28); return '<path class="route' + (p.id === only ? " on" : "") + '" data-pin="' + esc(p.id) + '" pathLength="1" d="M' + ax + " " + ay + "Q" + ((ax + bx) / 2).toFixed(1) + " " + ((ay + by) / 2 + (p.id === "askaouen" ? up : -up * .4)).toFixed(1) + " " + bx + " " + by + '"/>'; }).join("") : "") +
      pl.map(p => { const [px, py] = xy(p.lat, p.lng); return '<g class="pin' + (p.id === only ? " on" : "") + '" data-pin="' + esc(p.id) + '" transform="translate(' + px + " " + py + ')"><circle class="pin-halo" r="20"/><circle class="pin-dot" r="8"/>' + lab(tr(p.name, lang), 0, p.lp === "t" ? -17 : 31, "pin-t") + "</g>"; }).join("") + "</svg>";
  }

  /* open on a computer, folded on a phone (main.js) */
  const fold = (title, body) => '<details class="fold" open><summary><h3>' + title + '</h3><i aria-hidden="true"></i></summary>' + body + "</details>";

  /* ---------- the one page ---------- */
  function hero(c, lang, live) {
    const h = c.home || {}, u = UI[lang], rm = c.ramadan || {}, parts = String(tr(h.heroTitle, lang)).split(/(?<=[.!?؟])\s+/);
    const lim = live && until(c, lang);
    return '<section class="hero" id="top"><div class="hero-pic">' + photo(h.heroImage, tr(h.heroAlt, lang), "(max-width: 860px) 160vw, 72vw", { eager: 1, pos: /^\d{1,3}% \d{1,3}%$/.test(String(h.heroPos || "")) ? h.heroPos : "" }) + '</div><div class="wrap hero-in"><h1>' + parts.map(p => "<span>" + esc(nb(p)) + "</span>").join(" ") + '</h1><p class="hero-p">' + esc(nb(tr(h.heroText, lang))) + '</p><div class="row"><a class="btn btn-main btn-lg" href="#ecrire">' + esc(u.writeUs) + '</a><a class="btn btn-glass btn-lg" href="#projets">' + T[lang].see + "</a></div>" +
      (live ? '<a class="now-bar" href="#ramadan"><b>' + esc(tr(rm.tag, lang)) + "</b><span>" + esc(nb(tr(rm.bar, lang) || tr(rm.title, lang))) + (lim ? "<small>" + esc(nb(lim.text.replace(/\s*20\d\d$/, ""))) + "</small>" : "") + "</span>" + icon("arrow", "flip") + "</a>" : "") + "</div></section>";
  }

  function ramadan(c, lang) {
    const rm = c.ramadan || {}, t = f => esc(nb(tr(rm[f], lang))), steps = rm.steps || [], k = c.campaign || {}, goal = parseFloat(k.goal) || 0, got = parseFloat(k.current) || 0;
    const n1 = (steps[0] && steps[0].n) || 200, start = 20, lim = until(c, lang), hello = T[lang].hello.replace("{r}", tr(rm.nav, lang)), ask0 = hello.replace("{n}", start).replace("{dh}", num((start * rm.price).toLocaleString("fr-FR"), lang));
    const more = (title, body) => '<details class="more"><summary>' + title + '<i aria-hidden="true"></i></summary><div class="more-in">' + body + "</div></details>";
    return '<section class="sec paper" id="ramadan"><div class="wrap"><div class="duo rm-head"><div class="rv"><p class="tag">' + t("nav") + "</p><h2>" + t("title") + '</h2><p class="lead">' + t("lead") + '</p><a class="btn btn-main btn-lg" href="#part">' + T[lang].part + '</a></div><figure class="pic r43 rv">' + photo(rm.image, tr(rm.imageCaption, lang), "(max-width: 860px) 100vw, 560px") + "</figure></div>" +
      '<div class="path rv"><ol style="--cols:' + steps.map(x => (+x.add || 1) + "fr").join(" ") + '">' + steps.map((x, i) => '<li style="--i:' + i + '"><span class="path-bar"></span><small>' + esc(tr(rm.stepWord, lang)) + " " + (i + 1) + "</small><strong>" + (i && tr(rm.famMore, lang) ? esc(tr(rm.famMore, lang)).replace("{n}", num(x.add, lang)) : num(x.n, lang) + " " + esc(tr(rm.famWord, lang))) + "</strong><span>" + esc(tr(x.who, lang)) + "</span><em>" + esc(num(x.dh, lang)) + "\u00a0" + cur(lang) + "</em></li>").join("") + "</ol>" +
        (k.active === "yes" && goal > 0 ? '<div class="fund"><div role="progressbar" aria-valuemin="0" aria-valuemax="' + goal + '" aria-valuenow="' + got + '" aria-label="' + esc(tr(k.title, lang)) + '"><i style="width:' + Math.min(100, got / goal * 100).toFixed(1) + '%"></i></div><p><strong>' + num(got, lang) + "</strong> / " + num(goal, lang) + " " + esc(tr(k.unit, lang)) + "</p></div>" : "") + '<p class="note">' + t("stepsNote") + "</p></div>" +
      '<div class="duo rm-act" id="part"><div class="calc rv" data-calc data-price="' + esc(rm.price) + '" data-rate="' + esc(rm.rate) + '" data-step="' + n1 + '" data-loc="' + (lang === "en" ? "en-GB" : "fr-FR") + '" data-mail="' + esc(mailto(c, tr(rm.calcSubject, lang))) + '" data-hello="' + esc(hello) + '"><h3>' + t("calcTitle") + "</h3><p>" + t("calcText") + '</p><output class="calc-n"><b data-o="n">' + start + "</b> " + t("calcBaskets") + '</output><input type="range" min="1" max="' + n1 + '" value="' + start + '" aria-label="' + t("calcRange") + '"><div class="calc-set">' + [1, 10, 20, 50, 100, n1].filter((x, i, a) => a.indexOf(x) === i).map(n => '<button type="button" data-n="' + n + '" aria-pressed="' + (n === start) + '">' + n + "</button>").join("") + '</div><dl><div><dt>' + cur(lang) + '</dt><dd data-o="dh">' + num((start * rm.price).toLocaleString("fr-FR"), lang) + "</dd></div><div><dt>" + (lang === "ar" ? "أورو" : "€") + '</dt><dd data-o="eur">≈ ' + Math.round(start * rm.price / rm.rate / 10) * 10 + '</dd></div><div><dt>' + t("calcShare") + '</dt><dd data-o="pct">' + Math.round(start / n1 * 100) + '\u00a0%</dd></div></dl><a class="btn btn-main btn-lg" data-o="cta" href="' + esc(mailBody(mailto(c, tr(rm.calcSubject, lang) + " (" + start + ")"), ask0)) + '">' + icon("mail") + t("calcCta") + '</a><button class="calc-copy" type="button" data-copy="' + esc(ask0) + '" data-done="' + T[lang].copied + '">' + T[lang].copyAsk + "</button>" + (lim ? '<p class="lim"><strong>' + esc(nb(lim.text)) + "</strong>" + (lim.left ? "<span>" + esc(lim.left) + "</span>" : "") + "</p>" : "") + '<p class="note">' + t("priceNote") + "</p></div>" +
        '<div class="rm-info rv"><div class="deal"><div><h3>' + t("askTitle") + "</h3><p><strong>" + t("askHead") + "</strong> " + t("askText") + "</p></div>" + fold(t("oursTitle"), "<p>" + t("oursText") + "</p>") + "</div>" +
          more(t("basketTitle"), '<ul class="basket">' + (rm.basket || []).map(b => "<li><span>" + esc(tr(b[1], lang)) + '</span><b>' + esc(nb(unit(b[0], lang))) + "</b></li>").join("") + '</ul><p class="note">' + t("basketNote") + "</p>") +
          more(t("calTitle"), '<ol class="cal">' + (rm.cal || []).map(r => "<li><strong>" + esc(tr(r[0], lang)) + "</strong><p>" + esc(nb(tr(r[1], lang))) + "</p></li>").join("") + '</ol><p class="note">' + t("calNote") + "</p>") +
          more(t("whoTitle"), "<p>" + t("whoText") + "</p>") +
          more(t("getTitle"), '<ul class="ticks">' + (rm.get || []).map(g => "<li>" + esc(tr(g, lang)) + "</li>").join("") + "</ul>") + "</div></div>" +
      '<p class="notice">' + t("notice") + "</p></div></section>";
  }

  function road(c, lang) {
    const R = (c.lean || {}).road || {}, it = (R.items || []).filter(x => img(x.image)); if (it.length < 3) return "";
    return '<section class="road" aria-labelledby="road-t"><div class="wrap rv"><h2 id="road-t">' + esc(nb(tr(R.title, lang))) + '</h2><p class="lead">' + esc(nb(tr(R.text, lang))) + '</p></div><ol class="road-in" tabindex="0" aria-labelledby="road-t">' + it.map((x, i) => '<li class="rv" style="--i:' + i + '"><figure class="pic">' + photo(x.image, tr(x.text, lang), "(max-width: 860px) 78vw, 26vw") + '</figure><div><h3>' + esc(tr(x.title, lang)) + "</h3><p>" + esc(nb(tr(x.text, lang))) + "</p></div></li>").join("") + "</ol></section>";
  }

  function story(c, lang) {
    const u = UI[lang], a = c.about || {}, L = c.lean || {}, am = (c.home || {}).ambition || {};
    const chs = (c.chapters || []).filter(x => x.id !== "aujourdhui"), pic = x => img(x.image);
    return '<section class="sec" id="histoire"><div class="wrap"><div class="head rv"><h2>' + esc(u.about) + '</h2><p class="lead">' + esc(nb(tr(a.intro, lang))) + '</p></div><ol class="years">' +
      chs.map((x, i) => '<li class="rv" style="--i:' + i + '">' + (pic(x) ? '<figure class="pic">' + photo(pic(x), "", "(max-width: 860px) 70vw, 280px") + "</figure>" : "") + '<b>' + esc(x.year) + "</b><h3>" + esc(tr(x.title, lang)) + "</h3><p>" + esc(nb(tr(x.text, lang))) + "</p></li>").join("") + "</ol></div></section>" + road(c, lang) +
      '<section class="sec axes"><div class="wrap"><h2 class="rv">' + esc(nb(tr(L.axesTitle, lang))) + '</h2><div class="axes-in">' + (c.axes || []).map((x, i) => '<article class="axis rv" style="--i:' + i + '">' + (img(x.image) ? '<figure class="pic">' + photo(x.image, tr(x.caption, lang), "(max-width: 860px) 100vw, 380px") + "</figure>" : "") + "<h3>" + esc(tr(x.title, lang)) + "</h3><p>" + esc(nb(tr(x.text, lang))) + "</p></article>").join("") + "</div></div></section>" +
      '<section class="sec night vision"><div class="wrap"><p class="tag">' + esc(tr(L.visionLabel, lang)) + '</p><p class="say rv">' + esc(nb(tr(L.vision, lang))) + "</p>" +
        ((am.goals || []).length ? '<div class="goals rv">' + fold(esc(tr(am.goalsTitle, lang)), "<ul>" + am.goals.map(g => "<li>" + esc(nb(tr(g, lang))) + "</li>").join("") + "</ul>") + "</div>" : "") + "</div></section>";
  }

  function projects(c, lang) {
    const u = UI[lang], x = c.ui2 || {}, all = projList(c).slice().reverse(), lead = all.find(p => p.featured && img(p.image)), l = all.filter(p => p !== lead);
    return '<section class="sec paper" id="projets"><div class="wrap"><div class="head rv"><h2>' + esc(u.projects) + '</h2><p class="lead">' + esc(u.projIntro) + "</p></div>" + (lead ? '<a class="big rv" id="' + esc(lead.id) + '" href="/' + lang + "/projets/" + esc(lead.id) + '"><span class="pic">' + photo(lead.image, tr(lead.imageCaption, lang), "(max-width: 1200px) 100vw, 1160px") + '</span><span class="big-t"><b>' + esc(yearOf(lead)) + "</b><strong>" + esc(nb(tr(lead.title, lang))) + '</strong><span class="big-d">' + esc(nb(firstPara(tr(lead.text, lang)))) + '</span><span class="big-go">' + T[lang].read + icon("arrow", "flip") + "</span></span></a>" : "") + '<div class="field" data-field><div class="field-map"><h3>' + esc(tr(x.mapTitle, lang)) + "</h3>" + map(c, lang) + '<p class="note">' + esc(tr(x.mapNote, lang)) + '</p></div><div><ol class="plist">' +
      l.map(p => { const pic = img(p.image), place = (c.places || []).find(q => q.id === p.place); return '<li class="prow' + (pic ? "" : " bare") + '" id="' + esc(p.id) + '" data-p="' + esc(p.place || "") + '"><a href="/' + lang + "/projets/" + esc(p.id) + '"><span class="prow-t"><b>' + esc(yearOf(p)) + "</b><strong>" + esc(nb(tr(p.title, lang))) + "</strong><small>" + esc([place ? tr(place.name, lang) : tr(p.where, lang), tr(p.when, lang)].filter(Boolean).join(" · ")) + '</small><span class="prow-d">' + esc(nb(firstPara(tr(p.text, lang)))) + "</span></span>" + (pic ? '<span class="pic">' + photo(pic, "", "(max-width: 860px) 110px, 260px") + "</span>" : "") + "</a></li>"; }).join("") + '</ol><button class="btn btn-line all" type="button">' + esc(u.backProj) + " (" + all.length + ")</button></div></div></div></section>";
  }

  function collab(c, lang) {
    const u = UI[lang], h = c.home || {}, L = c.lean || {}, w = c.who || {}, tst = c.trust || {}, s = c.site || {}, wa = digits(s.whatsapp), who = w.list || [], fq = faqItems(c, lang), pl = ((c.partners || {}).list || []).filter(p => p && p.name);
    const tel = n => '<a class="line" href="tel:' + esc(n.replace(/\s/g, "")) + '">' + icon("phone") + '<span dir="ltr">' + esc(n) + "</span></a>";
    return '<section class="sec" id="collaborer"><div class="wrap"><div class="duo co-head"><div class="rv"><h2>' + esc(tr(L.stepsTitle, lang)) + '</h2><p class="lead">' + esc(nb(tr(h.cardText, lang))) + '</p></div><figure class="pic r169 rv">' + photo((L.collabFig || {}).image, tr((L.collabFig || {}).caption, lang), "(max-width: 860px) 100vw, 560px") + '</figure></div><ol class="four">' +
        (L.steps || []).map((x, i) => '<li class="rv" style="--i:' + i + '"><b>' + (i + 1) + "</b><h3>" + esc(tr(x.title, lang)) + "</h3><p>" + esc(nb(tr(x.text, lang))) + "</p></li>").join("") + "</ol>" +
      (who.length ? '<div class="who rv" data-tabs><h3 class="who-h">' + esc(tr(w.title, lang)) + '</h3><div class="who-t" role="tablist" aria-label="' + esc(tr(w.title, lang)) + '">' + who.map((p, i) => '<button type="button" role="tab" id="wt-' + esc(p.id) + '" aria-controls="wp-' + esc(p.id) + '" aria-selected="' + !i + '">' + esc(tr(p.label, lang)) + "</button>").join("") + "</div>" +
        who.map((p, i) => '<div class="who-p" role="tabpanel" id="wp-' + esc(p.id) + '" aria-labelledby="wt-' + esc(p.id) + '"><p class="who-want">' + esc(nb(tr(p.want, lang))) + '</p><div><h4>' + esc(tr(w.giveLabel, lang)) + '</h4><ul class="ticks">' + (p.give || []).map(g => "<li>" + esc(nb(tr(g, lang))) + "</li>").join("") + '</ul><a class="btn btn-line" href="' + esc(mailto(c, tr(p.subject, lang)) || "#ecrire") + '">' + icon("mail") + esc(tr(w.cta, lang)) + "</a></div></div>").join("") + "</div>" : "") +
      '<a class="doc rv" href="/' + lang + '/dossier"><span class="doc-i" aria-hidden="true"><i></i></span><span><strong>' + T[lang].doc + "</strong><span>" + esc(nb(T[lang].docText)) + '</span></span><span class="btn btn-line">' + T[lang].docOpen + "</span></a>" +
      (pl.length ? '<div class="logos"><h3>' + esc(u.partners) + "</h3><ul>" + pl.map(p => { const inn = img(p.logo) ? '<img src="' + esc(img(p.logo)) + '" alt="' + esc(p.name) + '" loading="lazy">' : esc(p.name); return "<li>" + (safeUrl(p.url) ? '<a href="' + esc(safeUrl(p.url)) + '" target="_blank" rel="noopener">' + inn + "</a>" : inn) + "</li>"; }).join("") + "</ul></div>" : "") +
      '<div class="duo proof"><div class="rv">' + fold(esc(tr(tst.title, lang)), '<ul class="ticks">' + (tst.items || []).map(i => "<li>" + esc(nb(tr(i, lang))) + "</li>").join("") + "</ul>") + "</div>" + (fq.length ? '<div class="rv">' + fold(T[lang].faqT, fq.map(f => '<details class="more"><summary>' + esc(nb(f.q)) + '<i aria-hidden="true"></i></summary><div class="more-in">' + paras(nb(f.a)) + "</div></details>").join("")) + "</div>" : "") + "</div></div></section>" +
      '<section class="sec night write" id="ecrire"><div class="wrap duo"><div class="rv"><h2>' + esc(nb(tr(L.endTitle, lang))) + '</h2><p class="lead">' + esc(nb(tr((c.contact || {}).intro, lang))) + '</p></div><div class="contact rv">' +
        (s.email ? '<a class="mail" href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a><div class="row"><a class="btn btn-main btn-lg" href="mailto:' + esc(s.email) + '">' + icon("mail") + esc(u.writeUs) + '</a><button class="btn btn-glass btn-lg" type="button" data-copy="' + esc(s.email) + '" data-done="' + T[lang].mailCopied + '">' + T[lang].copyMail + "</button></div>" : "") +
        '<div class="lines">' + (wa ? '<a class="line" href="https://wa.me/' + wa + "?text=" + encodeURIComponent(u.whatsappMsg) + '" target="_blank" rel="noopener">' + icon("wa") + "<span>WhatsApp</span></a>" : "") + [s.phone, s.phone2].filter(Boolean).map(tel).join("") + (tr((c.contact || {}).hours, lang) ? '<p class="line">' + icon("clock") + "<span>" + esc(tr(c.contact.hours, lang)) + "</span></p>" : "") + "</div></div></div></section>";
  }

  function org(c, lang) {
    const s = c.site || {}, base = baseOf(c), name = tr(s.name, lang);
    return { "@context": "https://schema.org", "@type": "NGO", "@id": base + "/#association", name, alternateName: LANGS.map(l => tr(s.name, l)).filter(x => x !== name), url: base + "/" + lang + "/", logo: base + "/assets/img/logo.png", image: base + "/assets/img/og.jpg", description: tr(c.about && c.about.intro, lang) || undefined, slogan: tr(s.tagline, lang), foundingDate: "2016-03-28", knowsLanguage: ["ar", "fr", "en"],
      address: { "@type": "PostalAddress", streetAddress: "Douar El Bid", addressLocality: "Oulad Dahou", addressRegion: "Souss-Massa", addressCountry: "MA" }, areaServed: ["Agadir", "Inezgane-Aït Melloul", "Taroudant"], sameAs: [s.instagram, s.facebook, s.youtube].map(safeUrl).filter(Boolean), email: s.email || undefined, telephone: s.phone || undefined };
  }
  function home(c, lang) {
    const live = rmLive(c), h = c.home || {}, fq = faqItems(c, lang), set = setOf(img(h.heroImage));
    return layout(c, lang, "", { cls: "home", desc: tr(h.heroText, lang), body: hero(c, lang, live) + (live ? ramadan(c, lang) : "") + story(c, lang) + projects(c, lang) + collab(c, lang),
      preload: set ? '<link rel="preload" as="image" imagesrcset="' + set + '" imagesizes="(max-width: 860px) 160vw, 72vw" fetchpriority="high">' : "",
      ld: [org(c, lang)].concat(fq.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: fq.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []) });
  }

  /* ---------- a project's own page ---------- */
  function project(c, lang, p) {
    const u = UI[lang], t = T[lang], all = projList(c), i = all.indexOf(p), base = baseOf(c), url = base + "/" + lang + "/projets/" + p.id, title = tr(p.title, lang), im = img(p.image);
    const did = (p.did || []).map(d => tr(d, lang)).filter(Boolean), by = tr(p.by, lang), caps = {}; (c.gallery || []).forEach(g => { if (img(g.image)) caps[img(g.image)] = tr(g.caption, lang); });
    const seen = new Set(), pics = [{ image: p.image, caption: p.imageCaption }, { image: p.image2, caption: p.image2Caption }].concat(p.gallery || []).map(g => ({ src: img(g && g.image), cap: tr(g && g.caption, lang) })).filter(g => g.src && !seen.has(g.src) && seen.add(g.src)), rest = pics.slice(im ? 1 : 0);
    const shot = (g, sizes, o) => { const cap = g.cap || caps[g.src] || title; return '<button class="pic shot" type="button" data-full="' + esc(full(g.src)) + '" aria-label="' + esc(cap) + '">' + photo(g.src, cap, sizes, o) + "</button>"; };
    const other = all.slice(i + 1).concat(all.slice(0, i)).sort((a, b) => !!img(b.image) - !!img(a.image)).slice(0, 2);
    const facts = [["cal", t.when, tr(p.when, lang)], ["pin", t.where, tr(p.where, lang)], ["users", u.withProj, by]].filter(f => f[2]);
    const body = '<article><header class="p-head' + (im ? "" : " bare") + '"><div class="wrap"><a class="back" href="/' + lang + "/#" + esc(p.id) + '">' + icon("arrow", "flip back-i") + esc(u.backProj) + "</a><h1>" + esc(nb(title)) + "</h1></div>" + (im ? '<div class="wrap p-pic">' + shot(pics[0], "(max-width: 1200px) 100vw, 1160px", { eager: 1 }) + "</div>" : "") + '</header><div class="wrap p-body"><div class="p-text">' + paras(nb(tr(p.text, lang))) +
        (did.length ? "<h2>" + esc(tr(p.didLabel, lang) || u.didProj) + '</h2><ul class="ticks">' + did.map(d => "<li>" + esc(nb(d)) + "</li>").join("") + "</ul>" : "") + '<button class="btn btn-line" type="button" data-share="' + esc(url) + '" data-title="' + esc(title) + '" data-done="' + t.shared + '">' + icon("arrow", "share-i") + t.share + '</button></div><aside class="p-side"><dl>' + facts.map(f => "<div><dt>" + icon(f[0]) + esc(f[1]) + "</dt><dd>" + esc(nb(f[2])) + "</dd></div>").join("") + "</dl>" + (p.place ? map(c, lang, p.place) : "") + "</aside></div>" +
      (rest.length ? '<div class="wrap p-gal" data-n="' + Math.min(rest.length, 6) + '"><h2>' + esc(u.galProj) + '</h2><div class="gal">' + rest.map((g, n) => shot(g, n ? "(max-width: 860px) 50vw, 380px" : "(max-width: 860px) 100vw, 770px")).join("") + "</div></div>" : "") + "</article>" +
      '<section class="sec paper p-more"><div class="wrap"><h2>' + t.also + '</h2><div class="p-next">' + other.map(q => '<a href="/' + lang + "/projets/" + esc(q.id) + '">' + (img(q.image) ? '<span class="pic">' + photo(q.image, "", "(max-width: 860px) 100vw, 560px") + "</span>" : "") + '<b>' + esc(yearOf(q)) + "</b><strong>" + esc(nb(tr(q.title, lang))) + "</strong></a>").join("") + '</div></div></section><section class="sec night p-end"><div class="wrap"><h2>' + esc(nb(tr((c.lean || {}).endTitle, lang))) + '</h2><a class="btn btn-main btn-lg" href="/' + lang + '/#ecrire">' + esc(u.writeUs) + "</a></div></section>";
    const abs = s => /^\//.test(s) ? base + s : s, desc = firstPara(tr(p.text, lang));
    return layout(c, lang, "projets/" + p.id, { cls: "project", title, desc, image: p.image, type: "article", body, ld: [
      { "@context": "https://schema.org", "@type": "Article", headline: title, description: desc, inLanguage: lang, url, image: pics.length ? pics.map(g => abs(g.src)) : [base + "/assets/img/og.jpg"], author: { "@id": base + "/#association", "@type": "NGO", name: tr(c.site.name, lang) }, publisher: { "@id": base + "/#association", "@type": "NGO", name: tr(c.site.name, lang) }, contentLocation: tr(p.where, lang) ? { "@type": "Place", name: tr(p.where, lang) } : undefined },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [[tr(c.site.name, lang), base + "/" + lang + "/"], [u.projects, base + "/" + lang + "/#projets"], [title, url]].map((x, n) => ({ "@type": "ListItem", position: n + 1, name: x[0], item: x[1] })) }] });
  }

  function article(c, lang, n) {
    const u = UI[lang], title = tr(n.title, lang);
    return layout(c, lang, "news/" + n.id, { cls: "project", title, desc: tr(n.text, lang), image: n.image, type: "article", body: '<article><header class="p-head bare"><div class="wrap"><a class="back" href="/' + lang + '/">' + icon("arrow", "flip back-i") + T[lang].back + "</a><h1>" + esc(nb(title)) + '</h1><p class="note"><time datetime="' + esc(n.date) + '">' + esc(fmtDate(n.date, lang)) + '</time></p></div></header><div class="wrap p-body"><div class="p-text">' + paras(nb(tr(n.text, lang))) + "</div>" + (img(n.image) ? '<aside class="p-side"><figure class="art">' + photo(n.image, title, "380px") + "</figure></aside>" : "") + '</div></article><section class="sec night p-end"><div class="wrap"><a class="btn btn-main btn-lg" href="/' + lang + '/#ecrire">' + esc(u.writeUs) + "</a></div></section>" });
  }
  /* the partner file: A4 sheets on screen, one page each on paper */
  function dossier(c, lang) {
    const u = UI[lang], t = T[lang], s = c.site || {}, rm = c.ramadan || {}, L = c.lean || {}, live = rmLive(c), w = f => esc(nb(tr(rm[f], lang))), name = tr(s.name, lang), lim = until(c, lang), all = projList(c).slice().reverse(), li = a => (a || []).map(x => "<li>" + esc(nb(tr(x, lang))) + "</li>").join("");
    const date = new Date().toLocaleDateString(lang === "ar" ? "ar-MA-u-nu-latn" : lang === "en" ? "en-GB" : "fr-FR", { month: "long", year: "numeric", timeZone: "Africa/Casablanca" });
    let n = 1; const sheet = (cls, h, inner) => { n++; return '<section class="sheet ' + cls + '"><h2>' + h + "</h2>" + inner + '<p class="sheet-f"><span>' + esc(name) + " · " + t.doc + "</span><span>" + n + "</span></p></section>"; };
    const chs = (c.chapters || []).filter(x => x.id !== "aujourdhui"), pics = all.filter(p => img(p.image)).slice(0, 4);
    const lines = '<p class="d-lines">' + [s.email && '<a href="mailto:' + esc(s.email) + '">' + esc(s.email) + "</a>"].concat([s.phone, s.phone2].filter(Boolean).map(x => '<a href="tel:' + esc(x.replace(/\s/g, "")) + '" dir="ltr">' + esc(x) + "</a>"), [esc(baseOf(c).replace(/^https?:\/\//, ""))]).filter(Boolean).join("<br>") + "</p>";
    const body = '<div class="d-bar"><div class="wrap"><p>' + esc(nb(t.docText)) + '</p><button class="btn btn-main" type="button" data-print>' + t.docPrint + '</button></div></div><div class="sheets">' +
      '<section class="sheet d-cover"><div class="d-pic">' + photo((c.home || {}).heroImage, tr((c.home || {}).heroAlt, lang), "794px", { eager: 1 }) + '</div><div class="d-in"><img class="d-logo" src="/assets/img/logo-blanc.png" alt="' + esc(name) + '" width="150" height="138"><h1>' + t.doc + "</h1><p>" + esc(nb(live ? tr(rm.title, lang) : tr(L.vision, lang))) + '</p><p class="d-date">' + esc(date) + "</p></div></section>" +
      sheet("d-who", t.hist, '<p class="d-lead">' + esc(nb(tr((c.about || {}).intro, lang))) + '</p><ol class="d-years">' + chs.map(x => "<li>" + (img(x.image) ? '<span class="pic">' + photo(x.image, "", "190px") + "</span>" : "") + "<b>" + esc(x.year) + "</b><h3>" + esc(tr(x.title, lang)) + "</h3><p>" + esc(nb(tr(x.text, lang))) + "</p></li>").join("") + '</ol><div class="d-3">' + (c.axes || []).map(x => "<div><h3>" + esc(tr(x.title, lang)) + "</h3><p>" + esc(nb(tr(x.text, lang))) + "</p></div>").join("") + '</div><p class="d-say">' + esc(nb(tr(L.vision, lang))) + "</p>") +
      (live ? sheet("d-rm", w("title"), '<p class="d-lead">' + w("lead") + '</p><table><tbody>' + (rm.steps || []).map((x, i) => "<tr><th scope=\"row\">" + esc(tr(rm.stepWord, lang)) + " " + (i + 1) + "</th><td>" + num(x.add || x.n, lang) + " " + esc(tr(rm.famWord, lang)) + "</td><td>" + esc(tr(x.who, lang)) + "</td><td><b>" + esc(num(x.dh, lang)) + "\u00a0" + cur(lang) + "</b></td></tr>").join("") + '</tbody></table><div class="d-2"><div><h3>' + w("askTitle") + "</h3><p>" + w("askHead") + " " + w("askText") + "</p></div><div><h3>" + w("oursTitle") + "</h3><p>" + w("oursText") + "</p></div></div><h3>" + w("basketTitle") + '</h3><p class="d-basket">' + (rm.basket || []).map(b => esc(nb(tr(b[1], lang))) + "\u00a0<b dir=\"" + (lang === "ar" ? "rtl" : "ltr") + "\">" + esc(unit(b[0], lang)) + "</b>").join(" · ") + '</p><p class="note">' + w("priceNote") + "</p><h3>" + w("calTitle") + '</h3><dl class="d-cal">' + (rm.cal || []).map(r => "<div><dt>" + esc(tr(r[0], lang)) + "</dt><dd>" + esc(nb(tr(r[1], lang))) + "</dd></div>").join("") + "</dl>") : "") +
      sheet("d-did", t.did, '<div class="d-pics">' + pics.map(p => '<span class="pic">' + photo(p.image, tr(p.title, lang), "360px") + "</span>").join("") + '</div><ol class="d-list">' + all.map(p => "<li><b>" + esc(yearOf(p)) + "</b><span><strong>" + esc(nb(tr(p.title, lang))) + "</strong><small>" + esc([tr(p.where, lang), tr(p.when, lang)].filter(Boolean).join(" · ")) + "</small></span></li>").join("") + "</ol>") +
      sheet("d-co", esc(tr(L.stepsTitle, lang)), '<ol class="d-years">' + (L.steps || []).map((x, i) => "<li><b>" + (i + 1) + "</b><h3>" + esc(tr(x.title, lang)) + "</h3><p>" + esc(nb(tr(x.text, lang))) + "</p></li>").join("") + '</ol><div class="d-2"><div><h3>' + esc(tr((c.trust || {}).title, lang)) + '</h3><ul class="ticks">' + li((c.trust || {}).items) + "</ul></div>" + (live ? "<div><h3>" + w("getTitle") + '</h3><ul class="ticks">' + li(rm.get) + "</ul></div>" : "") + '</div><div class="d-end"><div><p class="d-say">' + esc(nb(tr(L.endTitle, lang))) + "</p>" + (live && lim ? "<p>" + esc(nb(lim.text)) + "</p>" : "") + "</div>" + lines + "</div>" + (live ? '<p class="note">' + w("notice") + "</p>" : "")) + "</div>";
    return layout(c, lang, "dossier", { cls: "dossier", title: t.doc, desc: t.docText, body });
  }
  function notFound(c, lang) {
    return layout(c, lang, "", { cls: "project", title: "404", desc: T[lang].nf, noindex: 1, body: '<section class="sec lost"><div class="wrap"><h1>' + T[lang].nf + '</h1><div class="row"><a class="btn btn-main btn-lg" href="/' + lang + '/">' + T[lang].back + '</a><a class="btn btn-line btn-lg" href="/' + lang + '/#projets">' + T[lang].see + "</a></div></div></section>" });
  }
  return { home, project, article, dossier, notFound, bootHash };
};
