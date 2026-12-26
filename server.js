/* Association Al Jiwar — site + admin. Zero dependencies (Node 18+).
   Local:   node server.js         -> http://localhost:3000   (admin: /admin)
   Env:     PORT, ADMIN_PASSWORD (if unset locally, a password is generated in .admin-password)
   Vercel:  see api/index.js — content saved by the admin is committed to GitHub (lib/vfs.js). */
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");

const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, "data", "content.json");
const UPLOADS = path.join(ROOT, "assets", "uploads");
const SERVERLESS = !!process.env.VERCEL;
const LANGS = ["ar", "fr", "en"];
const ANCHOR = { "": "top", about: "histoire", activities: "activites", projects: "projets", ramadan: "ramadan", donate: "collaborer" };
const sec = (lang, p) => "/" + lang + "/" + (p ? "#" + (ANCHOR[p] || p) : "");
const MOVED = { about: "about", histoire: "about", activities: "projects", activites: "projects", projects: "projects", projets: "projects", ramadan: "ramadan", donate: "donate", transparency: "donate", contact: "donate", faq: "donate", partners: "donate", news: "" };   // anciennes pages, renvoyées vers les quatre pages
const DEFAULT_URL = process.env.SITE_URL || "https://www.al-jiwar.com";
const LANG_NAMES = { ar: "العربية", fr: "Français", en: "English" };
const LOCALES = { ar: "ar_MA", fr: "fr_FR", en: "en_US" };

/* ---------------- admin password & sessions (stateless signed cookie) ---------------- */
function adminPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (SERVERLESS) return "";                       // on Vercel the password must be set in the environment
  const f = path.join(ROOT, ".admin-password");
  try { return fs.readFileSync(f, "utf8").trim(); } catch (e) { /* first start */ }
  const pw = crypto.randomBytes(9).toString("base64url");
  fs.writeFileSync(f, pw + "\n");
  console.log("\n  Mot de passe admin créé : " + pw + "\n  (fichier .admin-password — définissez ADMIN_PASSWORD pour le changer)\n");
  return pw;
}
const PW = adminPassword();
const KEY = crypto.createHash("sha256").update("aljiwar|" + PW + "|" + (process.env.APP_SECRET || process.env.GH_TOKEN || "")).digest();
const SESSION_MS = 12 * 3600e3;
const sign = s => crypto.createHmac("sha256", KEY).update(s).digest("base64url");
function cookies(req) { const o = {}; (req.headers.cookie || "").split(";").forEach(c => { const i = c.indexOf("="); if (i > 0) o[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); }); return o; }
function isHttps(req) { return !!req.socket.encrypted || String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https"; }
function sessionCookie(req, val, maxAge) { return "aj_admin=" + val + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + maxAge + (isHttps(req) ? "; Secure" : ""); }
function authed(req) {
  const t = String(cookies(req).aj_admin || ""), i = t.indexOf(".");
  if (i < 1 || !PW) return false;
  const exp = +t.slice(0, i), sig = Buffer.from(t.slice(i + 1)), good = Buffer.from(sign(t.slice(0, i)));
  return exp > Date.now() && sig.length === good.length && crypto.timingSafeEqual(sig, good);
}
function pwOk(pw) { const a = crypto.createHash("sha256").update(String(pw)).digest(), b = crypto.createHash("sha256").update(PW).digest(); return !!PW && crypto.timingSafeEqual(a, b); }
const attempts = new Map();
function clientIp(req) { return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim(); }

/* ---------------- content ---------------- */
function load() { try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch (e) { return {}; } }
const DEMO = (process.env.DEMO === "1" || process.argv.includes("--demo")) && !SERVERLESS;
function merge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object" && !Array.isArray(a[k])) merge(a[k], b[k]); else a[k] = b[k]; } return a; }
function loadPublic() {
  const c = load(); if (!DEMO) return c;
  let d = {}; try { d = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "demo.json"), "utf8")); } catch (e) { return c; }
  const extra = d.newsExtra || []; delete d.newsExtra; delete d._note;
  merge(c, d); c.news = extra.concat(c.news || []); c._demo = true; return c;
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function tr(o, lang) { if (!o) return ""; if (typeof o === "string") return o; return o[lang] || o.fr || o.ar || o.en || ""; }
const isTodo = p => /^\[[^\]]*\]$/.test(String(p || "").trim());
function paras(text) { return String(text || "").split(/\n\s*\n/).map(p => p.trim()).filter(p => p && !isTodo(p)).map(p => "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>").join(""); }
const digits = s => String(s || "").replace(/[^0-9]/g, "");
function safeUrl(u) { u = String(u || "").trim(); return /^https?:\/\//i.test(u) ? u : ""; }
function img(u) { u = String(u || "").trim(); return /^\/assets\/[\w\-./]+\.(jpe?g|png|webp|gif)$/i.test(u) && !u.includes("..") ? u : safeUrl(u); }

/* ---------------- interface strings ---------------- */
const UI = {
  ar: { demo: "بيانات تجريبية للعرض فقط", themeLight: "الوضع الفاتح", themeDark: "الوضع الداكن", news: "المستجدات", latestNews: "آخر المستجدات", allNews: "كل المستجدات", readMore: "اقرؤوا المقال", backNews: "العودة إلى المستجدات", noNews: "لا مستجدات في الوقت الحالي.", faq: "أسئلة شائعة", faqMore: "لم تجدوا جوابكم؟", collected: "تم جمعه", goal: "الهدف", chatOpen: "عندكم سؤال؟", chatTitle: "مساعد الجوار", chatHello: "مرحبًا! اختاروا سؤالًا أو اكتبوا سؤالكم.", chatPh: "اكتبوا سؤالكم…", chatSend: "إرسال", chatNo: "لم أجد جوابًا دقيقًا. راسلونا مباشرة وسنرد عليكم:", chatClose: "إغلاق", learnMore: "اقرؤوا المزيد", support: "تعاونوا في هذا العمل", youSupport: "موضوع التعاون:", askInsta: "راسلونا: نجيب كل منظمة.", instaMsg: "راسلونا على إنستغرام", transparency: "الشفافية", legalTitle: "الجمعية في سطور", l_status: "الصفة القانونية", l_registration: "رقم الوصل / الترخيص", l_founded: "سنة التأسيس", l_office: "المكتب المسير", l_report: "التقرير الأدبي والمالي", privacyTitle: "المعطيات الشخصية", download: "تحميل", home: "الرئيسية", about: "من نحن", activities: "قضايانا", projects: "قصصنا", partners: "شركاؤنا", donate: "تعاونوا معنا", contact: "اتصلوا بنا",
    donateNow: "تعاونوا معنا", seeActivities: "اكتشفوا قضايانا", allActivities: "كل قضايانا", allProjects: "كل قصصنا", inNumbers: "الجوار بالأرقام",
    values: "قيمنا", story: "قصتنا", current: "مشاريع جارية", upcoming: "مشاريع قادمة", done: "ما أنجزناه", needs: "ما نحتاجه", s_current: "جارٍ", s_upcoming: "قادم", s_done: "منجز",
    ctaTitle: "لنبنِ عملاً مشتركاً", ctaText: "جمعيات ومنظمات من المغرب وخارجه: لنتحدث عشرين دقيقة.",
    partnersSoon: "قائمة الشركاء قيد التحديث.", becomePartner: "اقترحوا تعاوناً", writeUs: "راسلونا",
    bank: "دعم برنامج", bankName: "البنك", holder: "صاحب الحساب", rib: "رقم الحساب (RIB)", swift: "SWIFT", copy: "نسخ", copied: "تم النسخ",
    bankAsk: "في إطار اتفاقية، مع تقرير بعد كل عمل. راسلونا للحديث في الأمر.", inKind: "تنظيم عمل مشترك", volunteer: "تقاسم الخبرة", whatsapp: "واتساب", whatsappMsg: "السلام عليكم، نود دراسة تعاون مع جمعية الجوار",
    phone: "الهاتف", email: "البريد الإلكتروني", address: "العنوان", hours: "أوقات الاستقبال", follow: "تابعونا", gallery: "أنشطتنا في صور",
    formName: "الاسم", formMsg: "رسالتكم", formSend: "إرسال عبر واتساب", formNoWa: "أسهل طريقة للتواصل معنا حاليًا: رسالة على إنستغرام.",
    rights: "جميع الحقوق محفوظة", stay: "لنبقَ على تواصل", stayTitle: "لديكم فكرة تعاون؟ راسلونا.", menu: "القائمة", privacy: "لا ننشر أي معطيات شخصية عن المستفيدين." },
  fr: { demo: "Données de démonstration — aperçu uniquement", themeLight: "Mode clair", themeDark: "Mode sombre", news: "Actualités", latestNews: "Dernières actualités", allNews: "Toutes les actualités", readMore: "Lire l'article", backNews: "Retour aux actualités", noNews: "Aucune actualité pour le moment.", faq: "Questions fréquentes", faqMore: "Vous ne trouvez pas votre réponse ?", collected: "réunis", goal: "objectif", chatOpen: "Une question ?", chatTitle: "Assistant Al Jiwar", chatHello: "Bonjour ! Choisissez une question ou écrivez la vôtre.", chatPh: "Votre question…", chatSend: "Envoyer", chatNo: "Je n'ai pas de réponse précise. Écrivez-nous directement, nous vous répondrons :", chatClose: "Fermer", learnMore: "En savoir plus", support: "Collaborer sur cette action", youSupport: "Votre collaboration porte sur :", askInsta: "Écrivez-nous : nous répondons à chaque organisation.", instaMsg: "Écrivez-nous sur Instagram", transparency: "Transparence", legalTitle: "L'association en bref", l_status: "Statut", l_registration: "Récépissé / autorisation", l_founded: "Création", l_office: "Bureau", l_report: "Rapport moral et financier", privacyTitle: "Données personnelles", download: "Télécharger", home: "Accueil", about: "Qui sommes-nous", activities: "Nos causes", projects: "Nos histoires", partners: "Partenaires", donate: "Collaborer", contact: "Contact",
    donateNow: "Collaborer avec nous", seeActivities: "Découvrir nos causes", allActivities: "Toutes nos causes", allProjects: "Toutes nos histoires", inNumbers: "Al Jiwar en chiffres",
    values: "Nos valeurs", story: "Notre histoire", current: "Projets en cours", upcoming: "Projets à venir", done: "Ce que nous avons fait", needs: "Nos besoins", s_current: "En cours", s_upcoming: "À venir", s_done: "Réalisé",
    ctaTitle: "Construisons une action ensemble", ctaText: "Associations et organisations, du Maroc et d'ailleurs : parlons-en vingt minutes.",
    partnersSoon: "La liste de nos partenaires arrive bientôt.", becomePartner: "Proposer une collaboration", writeUs: "Nous écrire",
    bank: "Soutenir un programme", bankName: "Banque", holder: "Titulaire", rib: "RIB", swift: "SWIFT", copy: "Copier", copied: "Copié",
    bankAsk: "Par convention, avec un rapport après chaque action. Écrivez-nous pour en parler.", inKind: "Monter une action commune", volunteer: "Partager un savoir-faire", whatsapp: "WhatsApp", whatsappMsg: "Bonjour, nous souhaitons étudier une collaboration avec l'Association Al Jiwar",
    phone: "Téléphone", email: "E-mail", address: "Adresse", hours: "Horaires", follow: "Suivez-nous", gallery: "Nos actions en images",
    formName: "Votre nom", formMsg: "Votre message", formSend: "Envoyer sur WhatsApp", formNoWa: "Le plus simple pour nous joindre aujourd'hui : un message sur Instagram.",
    rights: "Tous droits réservés", stay: "Restons en contact", stayTitle: "Une idée de collaboration ? Écrivez-nous.", menu: "Menu", privacy: "Nous ne publions aucune donnée personnelle sur les bénéficiaires." },
  en: { demo: "Demo data — preview only", themeLight: "Light mode", themeDark: "Dark mode", news: "News", latestNews: "Latest news", allNews: "All news", readMore: "Read more", backNews: "Back to news", noNews: "No news yet.", faq: "FAQ", faqMore: "Didn't find your answer?", collected: "collected", goal: "goal", chatOpen: "Got a question?", chatTitle: "Al Jiwar assistant", chatHello: "Hello! Pick a question or type your own.", chatPh: "Your question…", chatSend: "Send", chatNo: "I don't have a precise answer. Write to us directly and we'll reply:", chatClose: "Close", learnMore: "Learn more", support: "Collaborate on this", youSupport: "Your collaboration is about:", askInsta: "Write to us: we answer every organisation.", instaMsg: "Message us on Instagram", transparency: "Transparency", legalTitle: "The association at a glance", l_status: "Legal status", l_registration: "Registration", l_founded: "Founded", l_office: "Board", l_report: "Annual report", privacyTitle: "Personal data", download: "Download", home: "Home", about: "About us", activities: "Our causes", projects: "Our stories", partners: "Partners", donate: "Collaborate", contact: "Contact",
    donateNow: "Collaborate with us", seeActivities: "See our causes", allActivities: "All our causes", allProjects: "All our stories", inNumbers: "Al Jiwar in numbers",
    values: "Our values", story: "Our story", current: "Current projects", upcoming: "Upcoming projects", done: "What we have done", needs: "What we need", s_current: "In progress", s_upcoming: "Upcoming", s_done: "Completed",
    ctaTitle: "Let's build an action together", ctaText: "Associations and organisations, in Morocco and abroad: let's talk for twenty minutes.",
    partnersSoon: "Our partner list is coming soon.", becomePartner: "Propose a collaboration", writeUs: "Write to us",
    bank: "Support a programme", bankName: "Bank", holder: "Account holder", rib: "Account number (RIB)", swift: "SWIFT", copy: "Copy", copied: "Copied",
    bankAsk: "Under a signed agreement, with a report after each action. Write to us to discuss it.", inKind: "Run a joint action", volunteer: "Share know-how", whatsapp: "WhatsApp", whatsappMsg: "Hello, we would like to explore a collaboration with Al Jiwar Association",
    phone: "Phone", email: "Email", address: "Address", hours: "Opening hours", follow: "Follow us", gallery: "Our work in pictures",
    formName: "Your name", formMsg: "Your message", formSend: "Send on WhatsApp", formNoWa: "The easiest way to reach us for now: a message on Instagram.",
    rights: "All rights reserved", stay: "Stay connected", stayTitle: "An idea for a collaboration? Write to us.", menu: "Menu", privacy: "We never publish personal data about the people we help." }
};

/* ---------------- icons ---------------- */
Object.assign(UI.fr, { ramadan: "Ramadan 1448", activities: "Nos axes", projects: "Sur le terrain", seeActivities: "Découvrir nos axes", allActivities: "Tous nos axes", support: "Collaborer sur cet axe", formNoWa: "Écrivez-nous par e-mail : nous répondons à chaque organisation." });
Object.assign(UI.en, { ramadan: "Ramadan 1448", activities: "What we do", projects: "From the field", seeActivities: "See what we do", allActivities: "All our areas of work", support: "Collaborate on this", formNoWa: "Write to us by email: we answer every organisation." });
Object.assign(UI.ar, { ramadan: "رمضان 1448", activities: "محاور عملنا", projects: "من الميدان", partners: "الشراكة", donate: "تعاونوا معنا", donateNow: "كونوا شركاءنا", contact: "اتصلوا بنا", writeUs: "راسلونا", learnMore: "للمزيد",
  seeActivities: "تعرفوا على محاور عملنا", allActivities: "كل المحاور", allProjects: "كل الحكايات", story: "حكايتنا", support: "شاركونا في هذا المحور", becomePartner: "اقترحوا شراكة",
  bankAsk: "في إطار اتفاقية، مع تقرير بعد كل نشاط. راسلونا لنتحدث في الأمر.", ctaText: "جمعيات ومنظمات من المغرب وخارجه: عشرون دقيقة تكفي لنتعارف.", formNoWa: "راسلونا عبر البريد الإلكتروني: نجيب كل هيئة تكتب لنا.", askInsta: "راسلونا: نجيب كل هيئة تكتب لنا." });
Object.assign(UI.fr, { about: "Notre histoire", donate: "Collaborer", donateNow: "Nous écrire", activities: "Nos activités", projects: "Nos projets", actIntro: "Ce que l'association fait, toute l'année, avec ses bénévoles.", projIntro: "Dix ans d'actions, de la première remise de paniers à la route du séisme.", alsoAct: "Et aussi", seeProj: "Voir le projet", backProj: "Tous nos projets", didProj: "Ce que nous avons fait", withProj: "Avec", prevProj: "Projet précédent", nextProj: "Projet suivant", galProj: "En images", galHint: "Touchez une photo pour l'agrandir." });
Object.assign(UI.ar, { about: "قصتنا", donate: "الشراكة", donateNow: "راسلونا", activities: "أنشطتنا", projects: "مشاريعنا", actIntro: "ما تقوم به الجمعية طوال السنة مع متطوعيها.", projIntro: "عشر سنوات من العمل، من أول توزيع للقفف إلى طريق الزلزال.", alsoAct: "وأيضاً", seeProj: "عرض المشروع", backProj: "كل مشاريعنا", didProj: "ما قمنا به", withProj: "بمشاركة", prevProj: "المشروع السابق", nextProj: "المشروع التالي", galProj: "بالصور", galHint: "انقروا على صورة لتكبيرها." });
Object.assign(UI.en, { about: "Our story", donate: "Partner with us", donateNow: "Write to us", activities: "Our activities", projects: "Our projects", actIntro: "What the association does all year round, with its volunteers.", projIntro: "Ten years of action, from the first food baskets to the earthquake road.", alsoAct: "Also", seeProj: "See the project", backProj: "All our projects", didProj: "What we did", withProj: "With", prevProj: "Previous project", nextProj: "Next project", galProj: "In pictures", galHint: "Tap a photo to enlarge it." });
const ICONS = {
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  heart: '<path d="M12 20s-7-4.4-9-9.2C1.6 7.4 4 4 7.3 4c2 0 3.4 1.1 4.7 2.8C13.3 5.1 14.7 4 16.7 4 20 4 22.4 7.4 21 10.8 19 15.6 12 20 12 20z"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/><path d="m17 3 .6 1.6L19 5l-1.4.5L17 7l-.6-1.5L15 5l1.4-.4z"/>',
  table: '<path d="M3 10h18M5 10v9M19 10v9M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="3.5" r="1"/>',
  hands: '<path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 10V5a1.5 1.5 0 0 1 3 0v5M13 10V6a1.5 1.5 0 0 1 3 0v6"/><path d="M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 6 17.3L4.2 13.6a1.5 1.5 0 0 1 2.6-1.5L7 12.5"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 5.5 4.8"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z"/><path d="M9 9.5c.3 2 1.8 3.8 4 4.6l1.2-1.1 1.8.8c-.2 1-1 1.6-2 1.6A6.5 6.5 0 0 1 8 9.2c0-1 .7-1.8 1.6-2l.8 1.8z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moonsm: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  insta: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>',
  fb: '<path d="M14 21v-7.5h2.6l.4-3H14V8.7c0-.9.3-1.5 1.5-1.5H17V4.5a20 20 0 0 0-2.3-.1C12.4 4.4 11 5.8 11 8.3v2.2H8.5v3H11V21"/>',
  yt: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10 9.3 4.8 2.7L10 14.7z" fill="currentColor"/>'
};
const icon = (n, cls) => '<svg class="ico ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || ICONS.heart) + "</svg>";

/* the Ramadan campaign shows on the home page and in the menu until its end date (Morocco time), then steps aside on its own */
const todayMa = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Casablanca" });
function rmLive(c) { const rm = c.ramadan || {}; if (!tr(rm.title, "fr") && !tr(rm.title, "ar")) return false; const end = String(rm.endDate || "").trim(); return !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(end) || todayMa() <= end; }

/* ---------------- pages (lib/pages.js) ---------------- */
function fmtDate(d, lang) {
  const t = Date.parse(String(d || "")); if (!t) return "";
  try { return new Date(t).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return String(d); }
}
function newsList(c) { return (c.news || []).filter(n => n && tr(n.title, "fr") + tr(n.title, "ar") + tr(n.title, "en")).slice().sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0)); }
function faqItems(c, lang) { return (c.faq || []).map(f => ({ q: tr(f && f.q, lang), a: tr(f && f.a, lang) })).filter(f => f.q && f.a && !isTodo(f.a)); }
function projList(c) { return (c.projects || []).filter(p => p && p.id && tr(p.title, "fr") + tr(p.title, "ar") && p.status !== "current"); }
const pages = require("./lib/pages")({ ROOT, UI, icon, esc, tr, paras, img, safeUrl, digits, LANGS, LANG_NAMES, LOCALES, DEFAULT_URL, rmLive, sec, projList, fmtDate, faqItems });

/* ---------------- content validation (admin save) ---------------- */
function clean(v, depth) {
  if (depth > 8) return null;
  if (typeof v === "string") return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, 6000);
  if (typeof v === "number" || typeof v === "boolean") return v;
  if (Array.isArray(v)) return v.slice(0, 200).map(x => clean(x, depth + 1));
  if (v && typeof v === "object") { const o = {}; Object.keys(v).slice(0, 80).forEach(k => { if (/^[\w-]{1,40}$/.test(k)) o[k] = clean(v[k], depth + 1); }); return o; }
  return null;
}
function slugId(s, seen) { let id = String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "item"; let b = id, k = 2; while (seen.has(id)) id = b + "-" + k++; seen.add(id); return id; }
function normalize(c) {
  c = clean(c, 0) || {};
  for (const key of ["site", "home", "about", "partners", "donate", "contact", "legal", "campaign"]) if (!c[key] || typeof c[key] !== "object" || Array.isArray(c[key])) c[key] = {};
  for (const key of ["stats", "activities", "projects", "gallery", "news", "faq"]) if (!Array.isArray(c[key])) c[key] = [];
  if (!Array.isArray(c.partners.list)) c.partners.list = [];
  if (!Array.isArray(c.about.values)) c.about.values = [];
  if (!LANGS.includes(c.site.defaultLang)) c.site.defaultLang = "ar";
  const seenA = new Set(), seenP = new Set(), seenN = new Set();
  c.news.forEach(n => { n.id = slugId(n.id || tr(n.title, "fr") || tr(n.title, "en"), seenN); n.date = /^\d{4}-\d{2}-\d{2}$/.test(String(n.date || "")) ? n.date : new Date().toISOString().slice(0, 10); });
  if (!["yes", "no"].includes(c.campaign.active)) c.campaign.active = "no";
  c.activities.forEach(a => { a.id = slugId(a.id || tr(a.title, "fr") || tr(a.title, "en"), seenA); if (!ICONS[a.icon]) a.icon = "heart"; });
  c.projects.forEach(p => { p.id = slugId(p.id || tr(p.title, "fr") || tr(p.title, "en"), seenP); if (p.icon && !ICONS[p.icon]) p.icon = "home"; if (!["current", "upcoming", "done"].includes(p.status)) p.status = "current"; });
  return c;
}

/* ---------------- http ---------------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml; charset=utf-8" };
const CSP = "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self' " + pages.bootHash + "; frame-src https://www.google.com https://maps.google.com; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
function send(res, code, body, headers) {
  const isJson = typeof body === "object" && !Buffer.isBuffer(body);
  res.writeHead(code, Object.assign({ "Content-Type": isJson ? "application/json; charset=utf-8" : "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "Content-Security-Policy": CSP, "Cache-Control": "no-store" }, headers || {}));
  res.end(isJson ? JSON.stringify(body) : body);
}
function readBody(req, limit) {
  return new Promise((ok, ko) => { let n = 0; const parts = []; req.on("data", d => { n += d.length; if (n > limit) { ko(new Error("Fichier trop lourd")); req.destroy(); } else parts.push(d); }); req.on("end", () => ok(Buffer.concat(parts).toString("utf8"))); req.on("error", ko); });
}
function sameOrigin(req) { const o = req.headers.origin; if (!o) return true; try { return new URL(o).host === req.headers.host; } catch (e) { return false; } }

async function api(req, res, url) {
  const p = url.pathname;
  if (req.method !== "GET" && !sameOrigin(req)) return send(res, 403, { error: "Origine refusée" });
  if (p === "/api/session") return send(res, 200, { authed: authed(req), configured: !!PW, repo: process.env.GH_REPO || "" });
  if (p === "/api/login" && req.method === "POST") {
    const ip = clientIp(req), a = attempts.get(ip) || { n: 0, until: 0 };
    if (a.n >= 8 && a.until > Date.now()) return send(res, 429, { error: "Trop d'essais. Réessayez dans 15 minutes." });
    let body = {}; try { body = JSON.parse(await readBody(req, 4096)); } catch (e) { /* bad json */ }
    if (!pwOk(body.password || "")) { if (a.until < Date.now()) a.n = 0; a.n++; a.until = Date.now() + 15 * 60e3; attempts.set(ip, a); return send(res, 401, { error: PW ? "Mot de passe incorrect" : "ADMIN_PASSWORD n'est pas défini sur le serveur." }); }
    attempts.delete(ip);
    const exp = String(Date.now() + SESSION_MS);
    return send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, exp + "." + sign(exp), SESSION_MS / 1000) });
  }
  if (p === "/api/logout" && req.method === "POST") return send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, "", 0) });
  if (!authed(req)) return send(res, 401, { error: "Connexion requise" });
  if (p === "/api/content" && req.method === "GET") return send(res, 200, load());
  if (p === "/api/content" && req.method === "POST") {
    let c; try { c = JSON.parse(await readBody(req, 2e6)); } catch (e) { return send(res, 400, { error: "Données invalides" }); }
    c = normalize(c);
    try { fs.copyFileSync(DATA_FILE, path.join(ROOT, "data", "content.backup.json")); } catch (e) { /* first save */ }
    fs.writeFileSync(DATA_FILE, JSON.stringify(c, null, 2) + "\n");
    return send(res, 200, { ok: true, content: c });
  }
  if (p === "/api/upload" && req.method === "POST") {
    let b; try { b = JSON.parse(await readBody(req, 8e6)); } catch (e) { return send(res, 413, { error: e.message || "Fichier invalide" }); }
    const m = /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ""));
    if (!m) return send(res, 400, { error: "Formats acceptés : JPG, PNG, WEBP, GIF" });
    const buf = Buffer.from(m[2], "base64"); if (buf.length > 5e6) return send(res, 413, { error: "Image trop lourde (5 Mo max)" });
    const ext = m[1] === "jpeg" ? "jpg" : m[1];
    const base = String(b.name || "photo").replace(/\.[^.]+$/, "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "photo";
    const name = Date.now().toString(36) + "-" + base + "." + ext;
    try { fs.mkdirSync(UPLOADS, { recursive: true }); } catch (e) { /* exists */ }
    fs.writeFileSync(path.join(UPLOADS, name), buf);
    return send(res, 200, { ok: true, url: "/assets/uploads/" + name });
  }
  return send(res, 404, { error: "Introuvable" });
}

function serveStatic(req, res, rel) {
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || !/^(assets|admin)\//.test(rel) || rel.includes("..")) return false;
  let st; try { st = fs.statSync(file); } catch (e) { return false; }
  if (!st.isFile()) return false;
  const ext = path.extname(file).toLowerCase();
  if (!TYPES[ext] || ext === ".svg" && rel.startsWith("assets/uploads/")) return false;
  res.writeHead(200, { "Content-Type": TYPES[ext], "X-Content-Type-Options": "nosniff", "Cache-Control": rel.startsWith("admin/") ? "no-cache" : /[?&]v=/.test(req.url) || ext === ".woff2" ? "public, max-age=31536000, immutable" : "public, max-age=86400" });
  if (req.method === "HEAD") { res.end(); return true; }
  const s = fs.createReadStream(file); s.on("error", () => res.end()); s.pipe(res); return true;
}

async function handle(req, res) {
  let url; try { url = new URL(req.url, "http://x"); } catch (e) { return send(res, 400, "Bad request"); }
  const p = decodeURIComponent(url.pathname);
  try {
    if (p.startsWith("/api/")) return await api(req, res, url);
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed");
    const c = loadPublic();
    if (p === "/") return send(res, 302, "", { Location: "/" + ((c.site && c.site.defaultLang) || "ar") + "/" });
    if (p === "/admin" || p === "/admin/") return serveStatic(req, res, "admin/index.html") || send(res, 404, "Not found");
    const base = (safeUrl(c.site && c.site.siteUrl) || DEFAULT_URL).replace(/\/+$/, ""), fresh = { "Cache-Control": url.search ? "no-store" : "public, max-age=0, s-maxage=60, stale-while-revalidate=86400" };
    if (p === "/llms.txt") {
      const st = c.site || {}, en = x => tr(x, "en"), rm = c.ramadan || {};
      return send(res, 200, "# " + en(st.name) + " (" + tr(st.name, "ar") + ", " + tr(st.name, "fr") + ")\n\n> " + en(c.about && c.about.intro) + "\n\n## Areas of work\n" + (c.axes || []).map(a => "- " + en(a.title) + ": " + en(a.text)).join("\n") +
        (rmLive(c) ? "\n\n## Current project\n[" + en(rm.nav) + "](" + base + "/en/#ramadan): " + en(rm.title) + ". " + en(rm.lead) : "") +
        "\n\n## Projects\n" + projList(c).map(x => "- [" + en(x.title) + "](" + base + "/en/projets/" + x.id + "): " + [en(x.when), en(x.where)].filter(Boolean).join(", ")).join("\n") +
        "\n\n## Questions\n" + faqItems(c, "en").map(f => "- " + f.q + " " + f.a).join("\n") +
        "\n\n## Contact\n" + [st.email, st.phone, st.phone2, en(st.address)].filter(Boolean).map(x => "- " + x).join("\n") + "\n\nAlso available in Arabic (" + base + "/ar/) and French (" + base + "/fr/).\n", { "Content-Type": "text/plain; charset=utf-8" });
    }
    if (p === "/favicon.ico") return serveStatic(req, res, "assets/img/favicon.ico") || send(res, 404, "Not found");
    if (p === "/robots.txt") return send(res, 200, "User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: " + base + "/sitemap.xml\n", { "Content-Type": "text/plain; charset=utf-8" });
    if (p === "/sitemap.xml") {
      const alts = pg => LANGS.map(l => '<xhtml:link rel="alternate" hreflang="' + l + '" href="' + esc(base + "/" + l + "/" + pg) + '"/>').join("");
      return send(res, 200, '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' + LANGS.flatMap(l => ["", "dossier"].concat(projList(c).map(x => "projets/" + x.id)).map(pg => "<url><loc>" + esc(base + "/" + l + "/" + pg) + "</loc>" + alts(pg) + "</url>")).join("") + "</urlset>", { "Content-Type": "application/xml; charset=utf-8" });
    }
    const pj = /^\/(ar|fr|en)\/projets\/([a-z0-9-]{1,60})\/?$/.exec(p), pr = pj && projList(c).find(x => x.id === pj[2]);
    if (pr) return send(res, 200, pages.project(c, pj[1], pr), fresh);
    const ds = /^\/(ar|fr|en)\/dossier\/?$/.exec(p);
    if (ds) return send(res, 200, pages.dossier(c, ds[1]), fresh);
    const na = /^\/(ar|fr|en)\/news\/([a-z0-9-]{1,60})\/?$/.exec(p), nw = na && newsList(c).find(x => x.id === na[2]);
    if (nw) return send(res, 200, pages.article(c, na[1], nw), fresh);
    const m = /^\/(ar|fr|en)(?:\/([a-z]*))?\/?$/.exec(p);
    if (m) {
      if (!m[2]) return p.endsWith("/") ? send(res, 200, pages.home(c, m[1]), fresh) : send(res, 301, "", { Location: "/" + m[1] + "/" });
      const page = m[2] === "collaborer" ? "donate" : m[2];
      if (Object.prototype.hasOwnProperty.call(MOVED, page)) return send(res, 301, "", { Location: sec(m[1], MOVED[page]) });
    }
    if (serveStatic(req, res, p.replace(/^\/+/, ""))) return;
    return send(res, 404, pages.notFound(c, LANGS.find(l => p.startsWith("/" + l + "/")) || (c.site && c.site.defaultLang) || "fr"));
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: "Erreur serveur : " + e.message });
  }
}

module.exports = handle;
if (require.main === module) {
  const port = +process.env.PORT || 3000;
  http.createServer(handle).listen(port, () => console.log("Association Al Jiwar → http://localhost:" + port + "   (admin : http://localhost:" + port + "/admin)"));
}
