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
const PAGES = [""];
const NAV = ["", "about", "projects", "ramadan", "donate"];   // menu du haut : les sections de la page unique
const TABS = ["", "about", "projects", "ramadan", "donate"];           // barre du bas sur mobile
const ANCHOR = { "": "top", about: "histoire", activities: "activites", projects: "projets", ramadan: "ramadan", donate: "collaborer" };
const sec = (lang, p) => "/" + lang + "/" + (p ? "#" + (ANCHOR[p] || p) : "");
const SLUG = { donate: "collaborer" };                       // adresse publique d'une page
const EXTRA = [];
const MOVED = { about: "about", histoire: "about", activities: "projects", activites: "projects", projects: "projects", projets: "projects", ramadan: "ramadan", donate: "donate", transparency: "donate", contact: "donate", faq: "donate", partners: "donate", news: "" };   // anciennes pages, renvoyées vers les quatre pages
const FOOT = ["", "about", "projects", "ramadan", "donate"];                       // reachable from the footer, not in the top menu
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
const TAB_ICON = { "": "home", about: "book", activities: "hands", projects: "pin", ramadan: "moonsm", donate: "mail" };
const SMALL = new Set(["montagne", "ruelle", "porter2", "village", "porter", "poing", "porteurs-neige", "douar-neige", "convoi-neige", "tente-tri", "tente-benevoles", "dechargement", "sentier-soldats", "douar-familles"]);
const srcset = (s, sizes) => { const m = /^\/assets\/img\/terrain\/([\w-]+)\.jpg$/.exec(String(s || "")); return m && SMALL.has(m[1]) ? ' srcset="/assets/img/terrain/' + m[1] + '-m.jpg 720w, ' + s + ' 1200w" sizes="' + (sizes || "(max-width: 800px) 100vw, 50vw") + '"' : ""; };
const icon = (n, cls) => '<svg class="ico ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || ICONS.heart) + "</svg>";

/* the Ramadan campaign shows on the home page and in the menu until its end date (Morocco time), then steps aside on its own */
const todayMa = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Casablanca" });
function rmLive(c) { const rm = c.ramadan || {}; if (!tr(rm.title, "fr") && !tr(rm.title, "ar")) return false; const end = String(rm.endDate || "").trim(); return !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(end) || todayMa() <= end; }
const RM_GO = { fr: "Découvrir", ar: "اكتشفوا", en: "Find out more" };

/* ---------------- page rendering ---------------- */
function layout(c, lang, page, title, body, desc) {
  const u = UI[lang], s = c.site || {}, name = tr(s.name, lang), href = p => sec(lang, p);
  const live = rmLive(c), keep = p => p !== "ramadan" || live, tabs = TABS.filter(keep);
  const nav = NAV.filter(keep).map(p => '<a href="' + href(p) + '"' + (p === "ramadan" ? ' class="nav-now"' : "") + (p === "" && page === "" ? ' aria-current="page"' : "") + ' data-sec="' + ANCHOR[p] + '">' + (p === "ramadan" ? '<i aria-hidden="true"></i>' : "") + esc(p ? u[p] : u.home) + "</a>").join("");
  const rmBar = "";
  const langs = LANGS.map(l => '<a href="/' + l + "/" + (SLUG[page] || page) + '" lang="' + l + '" aria-label="' + ({ ar: "ع", fr: "FR", en: "EN" })[l] + " " + LANG_NAMES[l] + '" title="' + LANG_NAMES[l] + '"' + (l === lang ? ' aria-current="true"' : "") + ">" + ({ ar: "ع", fr: "FR", en: "EN" })[l] + "</a>").join("");
  const base = (safeUrl(s.siteUrl) || DEFAULT_URL).replace(/\/+$/, "");
  const alt = LANGS.map(l => '<link rel="alternate" hreflang="' + l + '" href="' + base + "/" + l + "/" + (SLUG[page] || page) + '">').join("") + '<link rel="alternate" hreflang="x-default" href="' + base + "/" + (s.defaultLang || "fr") + "/" + (SLUG[page] || page) + '">';
  const metaDesc = esc(String(desc || tr(c.home && c.home.heroText, lang)).replace(/\s+/g, " ").slice(0, 160));
  const ld = { "@context": "https://schema.org", "@type": "NGO", name: name, description: tr(c.about && c.about.intro, lang) || undefined, foundingDate: "2016-03-28", knowsLanguage: ["ar", "fr", "en"],
    address: { "@type": "PostalAddress", streetAddress: "Douar El Bid", addressLocality: "Oulad Dahou", addressRegion: "Souss-Massa", addressCountry: "MA" }, areaServed: ["Agadir", "Inezgane-Aït Melloul", "Taroudant"], alternateName: [tr(s.name, "ar"), tr(s.name, "fr")].filter(x => x && x !== name), url: base + "/" + lang + "/", logo: base + "/assets/img/logo.png", slogan: tr(s.tagline, lang),
    sameAs: [safeUrl(s.instagram), safeUrl(s.facebook), safeUrl(s.youtube)].filter(Boolean), email: s.email || undefined, telephone: s.phone || undefined };
  const wa = digits(s.whatsapp);
  return '<!doctype html><html lang="' + lang + '" dir="' + (lang === "ar" ? "rtl" : "ltr") + '" data-type="service" data-motion><head><meta name="site-kind" content="other"><meta name="page-type" content="service"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    "<title>" + esc(title ? title + " · " + name : name + " · " + tr(s.tagline, lang)) + "</title>" +
    '<meta name="description" content="' + metaDesc + '"><link rel="canonical" href="' + base + "/" + lang + "/" + (SLUG[page] || page) + '">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="' + esc(name) + '"><meta property="og:title" content="' + esc(title ? title + " · " + name : name) + '"><meta property="og:description" content="' + metaDesc + '">' +
    '<meta property="og:url" content="' + base + "/" + lang + "/" + (SLUG[page] || page) + '"><meta property="og:locale" content="' + LOCALES[lang] + '"><meta property="og:image" content="' + base + '/assets/img/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0a3f59">' + alt +
    '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>" +
    '<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" sizes="32x32" href="/assets/img/icon-32.png"><link rel="icon" type="image/png" sizes="16x16" href="/assets/img/icon-16.png"><link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png"><link rel="manifest" href="/assets/site.webmanifest"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@300;400;500;600;700&display=swap">' +
    '<link rel="stylesheet" href="/assets/css/site.css?v=48"><link rel="stylesheet" href="/assets/kit/motion/motion.css?v=1"><link rel="stylesheet" href="/assets/css/taste.css?v=17"><link rel="stylesheet" href="/assets/css/future.css?v=8"><script src="/assets/js/future.js?v=2" defer></script><script src="/assets/js/site.js?v=43"></script>' +
    '<link rel="modulepreload" href="/assets/kit/moments/moments.js"><link rel="modulepreload" href="/assets/kit/moments/lib.js"></head><body class="page-' + (page || "home") + '">' +
    '<a class="skip" href="#main" aria-label="' + ({ ar: "تخطَّ إلى المحتوى", fr: "Aller au contenu", en: "Skip to content" })[lang] + '">↓</a>' + (c._demo ? '<div class="demo-bar">' + esc(u.demo) + "</div>" : "") + rmBar + '<header class="top"><div class="wrap top-in">' +
    '<a class="brand" href="' + href("") + '" aria-label="' + esc(name) + '"><img src="/assets/img/logo-sm.png" alt="' + esc(name) + '" width="62" height="56"></a>' +
    '<div class="langs m-langs">' + langs + "</div>" +
    '<button class="burger" aria-expanded="false" aria-controls="nav" aria-label="' + esc(u.menu) + '"><span></span><span></span><span></span></button>' +
    '<nav id="nav" class="nav"><div class="pill-nav">' + nav + '</div><div class="nav-end"><button class="theme-btn" type="button" data-l="' + esc(u.themeLight) + '" data-d="' + esc(u.themeDark) + '" aria-label="' + esc(u.themeDark) + '"><span class="t-sun">' + icon("sun") + '</span><span class="t-moon">' + icon("moonsm") + '</span></button><div class="langs">' + langs + '</div><a class="btn btn-orange" href="' + href("donate") + '">' + esc(u.donateNow) + "</a></div></nav></div></header>" +
    '<main id="main">' + body + "</main>" +
    '<footer class="foot"><div class="wrap">' +
      '<div class="foot-top"><p class="foot-say">' + esc(tr(s.tagline, lang)) + '</p><a class="btn btn-orange" href="' + href("donate") + '">' + esc(u.donateNow) + "</a></div>" +
      '<div class="foot-grid">' +
        '<div class="foot-brand"><a href="' + href("") + '" aria-label="' + esc(name) + '"><img src="/assets/img/logo-md.png" alt="' + esc(name) + '" width="110" height="100" loading="lazy"></a>' +
          '<div class="foot-social">' + [["phone", s.phone && "tel:" + s.phone.replace(/\s/g, ""), u.phone], ["wa", wa && "https://wa.me/" + wa, "WhatsApp"], ["mail", s.email && "mailto:" + s.email, u.email], ["phone", s.phone2 && "tel:" + s.phone2.replace(/\s/g, ""), u.phone + " 2"], ["insta", safeUrl(s.instagram), "Instagram"], ["fb", safeUrl(s.facebook), "Facebook"], ["yt", safeUrl(s.youtube), "YouTube"]]
            .filter(x => x[1]).map(x => '<a href="' + esc(x[1]) + '" aria-label="' + esc(x[2]) + '" title="' + esc(x[2]) + '"' + (/^https/.test(x[1]) ? ' target="_blank" rel="noopener"' : "") + ">" + icon(x[0]) + "</a>").join("") + "</div>" +
          (s.phone ? '<p class="foot-tel" dir="ltr"><a href="tel:' + esc(s.phone.replace(/\s/g, "")) + '">' + esc(s.phone) + "</a>" + (s.phone2 ? ' · <a href="tel:' + esc(s.phone2.replace(/\s/g, "")) + '">' + esc(s.phone2) + "</a>" : "") + "</p>" : "") +
          (tr(s.address, lang) ? '<p class="foot-addr">' + esc(tr(s.address, lang)) + "</p>" : "") + "</div>" +
        '<nav class="foot-nav" aria-label="' + esc(u.menu) + '">' + FOOT.filter(keep).map(p => '<a href="' + href(p) + '">' + esc(p ? u[p] : u.home) + "</a>").join("") + "</nav>" +
      "</div>" +
      '<div class="foot-end"><span>© ' + new Date().getFullYear() + " " + esc(name) + '</span><span class="foot-langs">' + LANGS.map(l => '<a href="/' + l + "/" + (SLUG[page] || page) + '" lang="' + l + '">' + LANG_NAMES[l] + "</a>").join("") + "</span></div>" +
    "</div></footer>" +
    '<nav class="tabbar" style="--tabs:' + tabs.length + '" aria-label="' + esc(u.menu) + '">' + tabs.map(p => '<a href="' + href(p) + '"' + (p === "" && page === "" ? ' aria-current="page"' : "") + ' data-sec="' + ANCHOR[p] + '">' + icon(TAB_ICON[p] || "home") + "<span>" + esc(p ? u[p] : u.home) + "</span></a>").join("") + "</nav>" +
    (process.env.VERCEL && s.analytics !== "off" ? '<script defer src="/_vercel/insights/script.js"></script>' : "") +
    '<script type="module" src="/assets/kit/motion/motion.js?v=1"></script><script type="module" src="/assets/kit/moments/moments.js?v=2"></script></body></html>';
}

function pageHead(title, intro, tone) {
  return '<section class="phead-wrap hero" data-enter><div class="wrap"><div class="phead ' + (tone || "") + '"><div class="rings" aria-hidden="true"><span></span><span></span><span></span></div><h1 class="rv">' + esc(title) + "</h1>" + (intro ? '<div class="lead rv" style="--d:1">' + paras(intro) + "</div>" : "") + "</div></div></section>";
}
/* photo, or a brand-coloured panel (blue / orange / green) when no photo has been added yet */
function media(src, alt, fallbackIcon, cls, tone) {
  const s = img(src);
  return s ? '<div class="media ' + (cls || "") + '"><img src="' + esc(s) + '"' + srcset(s) + ' alt="' + esc(alt) + '" loading="lazy" decoding="async"></div>'
           : '<div class="media ph ph-' + (tone || "blue") + " " + (cls || "") + '">' + (fallbackIcon === "logo" ? '<img class="ph-logo" src="/assets/img/symbol.png" alt="">' : '<span class="ph-ico">' + icon(fallbackIcon || "heart") + "</span>") + "</div>";
}
const TONES = ["blue", "orange", "green"];
function causeRow(a, lang, u, i, href, tag) {
  const link = tag === "h3" ? '<a class="btn btn-line" href="' + href("activities") + "#" + esc(a.id) + '">' + esc(u.learnMore) + icon("arrow", "flip") + "</a>"
                            : '<a class="btn btn-pill" href="' + href("donate") + "?pour=" + encodeURIComponent(a.id) + '">' + esc(u.support) + "</a>";
  return '<article class="cause rv" id="' + esc(a.id) + '"><div class="cause-card"><span class="icon-dot">' + icon(a.icon) + "</span><" + tag + ">" + esc(tr(a.title, lang)) + "</" + tag + ">" + paras(tr(a.text, lang)) +
    link + "</div>" + media(a.image, tr(a.title, lang), a.icon, "cause-media", TONES[i % 3]) + "</article>";
}
function statBox(x, lang, cls) {
  const v = String((x && x.value) || "").trim();
  if (!v) return "";
  return '<div class="stat ' + (cls || "") + '">' + (v ? "<strong>" + esc(v) + "</strong>" : "") + "<span>" + esc(tr(x.label, lang)) + "</span></div>";
}
function projectCard(p, lang, u) {
  const needs = tr(p.needs, lang);
  return '<article class="card proj" id="' + esc(p.id) + '">' + media(p.image, tr(p.title, lang), ICONS[p.icon] ? p.icon : "home", "", TONES[(p._i || 0) % 3]) + '<div class="card-body"><span class="tag tag-' + esc(p.status) + '">' + esc(u["s_" + p.status] || "") + "</span><h3>" + esc(tr(p.title, lang)) + "</h3>" + paras(tr(p.text, lang)) +
    (needs ? '<p class="needs"><strong>' + esc(u.needs) + " :</strong> " + esc(needs) + "</p>" : "") +
    (p.status !== "done" && p._href ? '<a class="btn btn-pill" href="' + p._href("donate") + "?pour=" + encodeURIComponent(p.id) + '">' + esc(u.support) + "</a>" : "") + "</div></article>";
}
/* ---- news, fundraiser, FAQ, chat ---- */
function fmtDate(d, lang) {
  const t = Date.parse(String(d || "")); if (!t) return "";
  try { return new Date(t).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return String(d); }
}
function newsList(c) { return (c.news || []).filter(n => n && tr(n.title, "fr") + tr(n.title, "ar") + tr(n.title, "en")).slice().sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0)); }
function newsCard(n, lang, u, href, i) {
  const ex = String(tr(n.text, lang)).split(/\n\s*\n/).find(p => p.trim() && !isTodo(p)) || "";
  return '<article class="card news rv" style="--d:' + (i % 3) + '"><a class="news-link" href="' + href("news") + "/" + esc(n.id) + '">' + media(n.image, tr(n.title, lang), "cal", "", TONES[i % 3]) +
    '<div class="card-body"><time datetime="' + esc(n.date) + '">' + esc(fmtDate(n.date, lang)) + "</time><h3>" + esc(tr(n.title, lang)) + "</h3><p>" + esc(ex.length > 170 ? ex.slice(0, 167).replace(/\s\S*$/, "") + "…" : ex) + '</p><span class="btn-line">' + esc(u.readMore) + icon("arrow", "flip") + "</span></div></a></article>";
}
function campaignBlock(c, lang, u, href, withBtn) {
  const k = c.campaign || {}, goal = parseFloat(String(k.goal || "").replace(",", ".")) || 0, cur = parseFloat(String(k.current || "").replace(",", ".")) || 0;
  if (k.active !== "yes" || goal <= 0) return "";
  const pct = Math.max(0, Math.min(100, Math.round(cur / goal * 100))), unit = tr(k.unit, lang);
  const n = v => Number(v).toLocaleString(lang === "ar" ? "ar-MA" : lang === "en" ? "en-GB" : "fr-FR");
  return '<section class="block tight"><div class="wrap"><div class="campaign rv"><div class="cp-text"><span class="pill-label">' + esc(tr(k.tag, lang)) + "</span><h2>" + esc(tr(k.title, lang)) + "</h2>" + paras(tr(k.text, lang)) + "</div>" +
    '<div class="cp-meter"><div class="cp-nums"><strong>' + esc(n(cur)) + '</strong><span>/ ' + esc(n(goal)) + " " + esc(unit) + '</span><em>' + pct + "%</em></div>" +
    '<div class="cp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + goal + '" aria-valuenow="' + cur + '" aria-label="' + esc(tr(k.title, lang)) + '"><span style="--p:' + pct + '%"></span></div>' +
    '<p class="cp-foot">' + esc(n(cur)) + " " + esc(unit) + " " + esc(u.collected) + " · " + esc(u.goal) + " " + esc(n(goal)) + (k.deadline ? " · " + esc(tr(k.deadline, lang)) : "") + "</p>" +
    (withBtn ? '<a class="btn btn-orange" href="' + href("donate") + '">' + icon("heart") + esc(u.donateNow) + "</a>" : "") + "</div></div></div></section>";
}
function faqItems(c, lang) { return (c.faq || []).map(f => ({ q: tr(f && f.q, lang), a: tr(f && f.a, lang) })).filter(f => f.q && f.a && !isTodo(f.a)); }
function chatWidget(c, lang, u, href) {
  const items = faqItems(c, lang); if (!items.length) return "";
  const s = c.site || {}, wa = digits(s.whatsapp), links = [];
  if (wa) links.push(["WhatsApp", "https://wa.me/" + wa]);
  if (safeUrl(s.instagram)) links.push(["Instagram", safeUrl(s.instagram)]);
  if (s.email) links.push([s.email, "mailto:" + s.email]);
  links.push([u.contact, href("contact")]);
  const data = { faq: items, ui: { hello: u.chatHello, no: u.chatNo }, links: links };
  return '<div class="chat" data-chat><button class="chat-fab" type="button" aria-expanded="false" aria-controls="chat-panel">' + icon("chat") + "<span>" + esc(u.chatOpen) + "</span></button>" +
    '<section id="chat-panel" class="chat-panel" hidden aria-label="' + esc(u.chatTitle) + '"><header><img src="/assets/img/favicon.png" alt="" width="28"><strong>' + esc(u.chatTitle) + '</strong><button class="chat-x" type="button" aria-label="' + esc(u.chatClose) + '">' + icon("close") + "</button></header>" +
    '<div class="chat-log" aria-live="polite"></div><form class="chat-form"><input name="q" autocomplete="off" maxlength="200" placeholder="' + esc(u.chatPh) + '" aria-label="' + esc(u.chatPh) + '"><button type="submit" aria-label="' + esc(u.chatSend) + '">' + icon("arrow", "flip") + "</button></form></section>" +
    '<script type="application/json" class="chat-data">' + JSON.stringify(data).replace(/</g, "\\u003c") + "</script></div>";
}
function waLink(c, text) { const n = digits(c.site && c.site.whatsapp); return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(text) : ""; }
function partnersGrid(c, lang, u) {
  const list = (c.partners && c.partners.list) || [];
  if (!list.length) return '<p class="muted center">' + esc(u.partnersSoon) + "</p>";
  return '<div class="partners">' + list.map(p => {
    const logo = img(p.logo), url = safeUrl(p.url), inner = (logo ? '<img src="' + esc(logo) + '" alt="' + esc(p.name) + '" loading="lazy">' : '<span class="pname">' + esc(p.name) + "</span>") + (tr(p.text, lang) ? "<small>" + esc(tr(p.text, lang)) + "</small>" : "");
    return url ? '<a class="partner" href="' + esc(url) + '" rel="noopener" target="_blank">' + inner + "</a>" : '<div class="partner">' + inner + "</div>";
  }).join("") + "</div>";
}

function doorsHtml(c, lang, href, live) {
  const h = c.home || {}, d = h.doors || {}, src = img(h.heroImage), rm = c.ramadan || {}; if (!src) return "";
  const d2 = live ? '<a class="door d2 d2-rm" href="' + href("ramadan") + '"><span class="door-go" aria-hidden="true">' + icon("arrow", "flip") + '</span><span class="door-y"><i class="rm-flag-dot" aria-hidden="true"></i>' + esc(tr(rm.tag, lang) || tr(rm.nav, lang)) + "</span><strong>" + esc(tr(rm.nav, lang)) + '</strong><span class="door-s">' + esc(tr(rm.title, lang)) + "</span></a>"
    : '<a class="door d2" href="' + href("donate") + '"><span class="door-go" aria-hidden="true">' + icon("arrow", "flip") + '</span><span class="door-y" dir="ltr">' + esc(d.y2) + "</span><strong>" + esc(tr(d.t2, lang)) + '</strong><span class="door-s">' + esc(tr(d.s2, lang)) + "</span></a>";
  return '<div class="doors rv" style="--d:3"><figure class="door d1"><img src="' + esc(src) + '"' + srcset(src, "(max-width: 800px) 55vw, 260px") + ' fetchpriority="high" alt="' + esc(tr(h.heroAlt, lang)) + '"' + (/^\d{1,3}% \d{1,3}%$/.test(String(h.heroPos || "")) ? ' style="object-position:' + h.heroPos + '"' : "") + '><figcaption><span class="door-y" dir="ltr">' + esc(d.y1) + "</span><strong>" + esc(tr(d.t1, lang)) + "</strong></figcaption></figure>" +
    d2 + "</div>";
}
function ambitionBlock(c, lang) {
  const a = (c.home || {}).ambition; if (!a) return "";
  return '<section class="amb"><div class="wrap"><div class="amb-head rv"><h2>' + esc(tr(a.title, lang)) + "</h2><p>" + esc(tr(a.text, lang)) + '</p></div><ul class="amb-items">' + (a.items || []).map((it, i) => '<li class="rv" style="--d:' + i + '"><h3>' + esc(tr(it.title, lang)) + "</h3><p>" + esc(tr(it.text, lang)) + "</p></li>").join("") + "</ul>" +
    ((a.goals || []).length ? '<div class="amb-goals rv"><h3>' + esc(tr(a.goalsTitle, lang)) + "</h3><ul>" + a.goals.map(g => "<li>" + esc(tr(g, lang)) + "</li>").join("") + "</ul></div>" : "") + "</div></section>";
}
function storyBlock(c, lang, u, href) {
  const st = (c.home || {}).story; if (!st) return "";
  const pos = y => Math.max(0, Math.min(100, (Number(y) - 2016) * 5));
  const past = (c.chapters || []).filter(ch => Number(ch.year) < 2026), d = (c.home || {}).doors || {};
  const marks = past.map(ch => [ch.year, tr(ch.title, lang), ""]).concat([["2026", tr(st.today, lang), "now"], ["2036", tr(d.t2, lang), "end"]]);
  return '<section class="a-sec soft story"><div class="wrap"><div class="story-head rv"><h2>' + esc(tr(st.title, lang)) + "</h2><p>" + esc(tr(st.text, lang)) + "</p></div>" +
    '<div class="track rv" role="img" aria-label="' + esc(tr(st.trackAlt, lang)) + '"><div class="track-line" aria-hidden="true"><i class="tl-past"></i><i class="tl-next"></i></div><ol aria-hidden="true">' +
      marks.map(m => '<li class="' + m[2] + '" style="--x:' + pos(m[0]) + '%"><b>' + esc(m[0]) + "</b><span>" + esc(m[1]) + "</span></li>").join("") + "</ol></div>" +
    '<ul class="story-items">' + (st.items || []).map((it, i) => '<li class="rv" style="--d:' + i + '"><h3>' + esc(tr(it.title, lang)) + "</h3><p>" + esc(tr(it.text, lang)) + "</p></li>").join("") + "</ul>" +
    '<p class="story-hinge rv"><strong>' + esc(tr(st.hinge, lang)) + '</strong> <a class="alink" href="#vous">' + esc(tr(st.cta, lang)) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + "</span></a></p></div></section>";
}
/* ---- v4 : carte des lieux, fiches d'action ---- */
const COAST = [[31.80, -9.58], [31.65, -9.67], [31.51, -9.77], [31.39, -9.83], [31.10, -9.83], [30.84, -9.82], [30.70, -9.85], [30.63, -9.89], [30.54, -9.72], [30.43, -9.63], [30.36, -9.60], [30.20, -9.64], [30.08, -9.67], [29.95, -9.71]];
const RIDGE = [[30.72, -9.25], [30.85, -8.75], [30.90, -8.38], [31.06, -7.92], [31.25, -7.45]];
function mapXY(lat, lng) { return [((Number(lng) + 10.25) * 227.6).toFixed(1), ((31.80 - Number(lat)) * 264.9).toFixed(1)]; }
function fieldMap(c, lang) {
  const x = c.ui2 || {}, pl = (c.places || []).filter(p => isFinite(p.lat) && isFinite(p.lng)); if (!pl.length) return "";
  const line = a => a.map(p => mapXY(p[0], p[1]).join(",")).join(" ");
  const lab = (t, px, py, cls) => '<text class="' + cls + '" x="' + px + '" y="' + py + '">' + esc(t) + "</text>";
  return '<svg class="map" viewBox="0 0 660 490" role="img" aria-label="' + esc(tr(x.mapAlt, lang)) + '">' +
    '<polygon class="map-sea" points="0,0 ' + line(COAST) + ' 0,490"/><polyline class="map-coast" points="' + line(COAST) + '"/>' +
    '<polyline class="map-ridge" points="' + line(RIDGE) + '"/>' +
    '<text class="map-area" transform="translate(46 300) rotate(-90)">' + esc(tr(x.sea, lang)) + "</text>" + lab(tr(x.atlas, lang), 470, 168, "map-area") +
    (c.mapRefs || []).map(r => { const [px, py] = mapXY(r.lat, r.lng); return '<circle class="map-ref" cx="' + px + '" cy="' + py + '" r="4"/>' + lab(tr(r.name, lang), px, Number(py) - 12, "map-ref-t"); }).join("") +
    pl.map(p => { const [px, py] = mapXY(p.lat, p.lng); return '<g class="pin' + (p.seat ? " seat" : "") + '" data-pin="' + esc(p.id) + '" data-first="' + esc(p.first) + '" transform="translate(' + px + " " + py + ')">' + (p.seat ? '<circle class="pin-halo" r="17"/>' : "") + '<circle class="pin-dot" r="9"/>' + lab(tr(p.name, lang), 0, p.lp === "t" ? -17 : 30, "pin-t") + "</g>"; }).join("") + "</svg>";
}
function placesList(c, lang, href) {
  return '<ul class="places">' + (c.places || []).map(p => '<li><a href="' + href("projects") + "#" + esc(p.first) + '" data-p="' + esc(p.id) + '"><strong>' + esc(tr(p.name, lang)) + "</strong><span>" + esc(tr(p.note, lang)) + "</span></a></li>").join("") + "</ul>";
}
function fieldPanel(c, lang, href, wide) {
  const x = c.ui2 || {};
  return '<div class="field-map rv' + (wide ? ' wide" data-field data-href="' + href("projects") : "") + '"><h3 class="field-t">' + esc(tr(x.mapTitle, lang)) + "</h3>" + fieldMap(c, lang) + (wide ? placesList(c, lang, href) : "") + '<p class="field-note">' + esc(tr(x.mapNote, lang)) + "</p></div>";
}
function fieldBlock(c, lang, u, href) {
  const x = c.ui2 || {}, l = (c.projects || []).filter(p => p.featured).slice(0, 3); if (!l.length) return "";
  const first = t => String(t || "").split(/\n\s*\n/)[0];
  return '<section class="a-sec soft"><div class="wrap"><div class="a-head rv"><h2>' + esc(tr(x.storiesTitle, lang)) + '</h2><a class="alink" href="' + href("projects") + '">' + esc(tr(x.allRecords, lang)) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + '</span></a></div><div class="field" data-field data-href="' + href("projects") + '">' + fieldPanel(c, lang, href) +
    '<div class="field-list">' + l.map((p, i) => '<a class="frow rv" data-p="' + esc(p.place || "") + '" style="--d:' + i + '" href="' + href("projects") + "#" + esc(p.id) + '">' + (img(p.image) ? '<img src="' + esc(img(p.image)) + '" alt="" loading="lazy">' : "") + '<span><small>' + esc(tr(p.when, lang)) + "</small><strong>" + esc(tr(p.title, lang)) + "</strong><em>" + esc(first(tr(p.text, lang))) + "</em></span></a>").join("") + "</div></div></div></section>";
}
function ficheHtml(p, lang, u, href, x) {
  const did = (p.did || []).map(d => tr(d, lang)).filter(Boolean), by = tr(p.by, lang);
  const pics = [[p.image, p.imageCaption], [p.image2, p.image2Caption]].filter(a => img(a[0])).map(a => '<figure class="fiche-fig"><img src="' + esc(img(a[0])) + '" alt="' + esc(tr(a[1], lang) || tr(p.title, lang)) + '" loading="lazy">' + (tr(a[1], lang) ? "<figcaption>" + esc(tr(a[1], lang)) + "</figcaption>" : "") + "</figure>").join("");
  return '<article class="fiche rv' + (p.kind ? " k-" + esc(p.kind) : "") + (pics ? "" : " no-pic") + '" id="' + esc(p.id) + '"><div class="fiche-body"><p class="fiche-when">' + esc(tr(p.when, lang)) + "</p><h3>" + esc(tr(p.title, lang)) + '</h3><p class="fiche-where">' + icon("pin") + "<span>" + esc(tr(p.where, lang)) + "</span></p>" + paras(tr(p.text, lang)) +
    (did.length || by ? '<dl class="fiche-facts">' + (did.length ? "<div><dt>" + esc(tr(p.didLabel, lang) || tr(x.fDid, lang)) + "</dt><dd><ul>" + did.map(d => "<li>" + esc(d) + "</li>").join("") + "</ul></dd></div>" : "") + (by ? "<div><dt>" + esc(tr(x.fBy, lang)) + "</dt><dd>" + esc(by) + "</dd></div>" : "") + "</dl>" : "") +
    (p.kind === "next" ? '<a class="btn btn-orange" href="' + href("ramadan") + '">' + esc(tr(x.seeProject, lang)) + "</a>" : "") + "</div>" + (pics ? '<div class="fiche-pics">' + pics + "</div>" : "") + "</article>";
}
/* ---- v2 : Ramadan, profils de partenaires, axes ---- */
function mailto(c, subject) { const e = c.site && c.site.email; return e ? "mailto:" + e + "?subject=" + encodeURIComponent(subject) : ""; }
function num(v, lang) { return String(v).replace(/[\s\u202f\u00a0]/g, lang === "en" ? "," : "\u00a0"); }
function cur(lang) { return lang === "en" ? "MAD" : lang === "ar" ? "درهم" : "DH"; }
function eur(v, lang) { return lang === "en" ? "≈ €" + num(v, lang) : "≈ " + num(v, lang) + (lang === "ar" ? " أورو" : " €"); }
function figure(src, cap, cls) { const s = img(src); return s ? '<figure class="' + cls + '"><img src="' + esc(s) + '"' + srcset(s) + ' alt="' + esc(cap) + '" loading="lazy" decoding="async"></figure>' : ""; }
function stepsTrack(rm, lang) {
  const fam = x => esc(num(Number(x).toLocaleString("fr-FR"), lang));
  return '<ol class="rm-track rv">' + (rm.steps || []).map((x, i) => '<li class="' + (i === 0 ? "on" : "") + '"><small>' + esc(tr(rm.stepWord, lang)) + " " + (i + 1) + "</small><strong>" + (i === 0 || !tr(rm.famMore, lang) ? fam(x.n) + " " + esc(tr(rm.famWord, lang)) : esc(tr(rm.famMore, lang)).replace("{n}", fam(x.add || x.n))) + "</strong>" + (tr(x.who, lang) ? '<span class="rm-who">' + esc(tr(x.who, lang)) + "</span>" : "") + "<span>" + esc(num(x.dh, lang)) + " " + cur(lang) + "</span></li>").join("") + "</ol>";
}
function nowBlock(c, lang, u, href) {
  const rm = c.ramadan || {}; if (!tr(rm.title, lang)) return "";
  return '<section class="block tight"><div class="wrap"><div class="rm-now rv"><div class="rm-now-text"><span class="pill-label">' + esc(tr(rm.nav, lang)) + "</span><h2>" + esc(tr(rm.title, lang)) + "</h2><p>" + esc(tr(rm.lead, lang)) + "</p>" + stepsTrack(rm, lang) +
    '<a class="btn btn-night" href="' + href("ramadan") + '">' + esc(tr(rm.see, lang)) + "</a></div>" + figure(rm.image, tr(rm.imageCaption, lang), "rm-now-fig") + "</div></div></section>";
}
function whoBlock(c, lang, u, href) {
  const w = c.who || {}, list = w.list || []; if (!list.length) return "";
  return '<section class="block" id="vous"><div class="wrap"><div class="who rv" data-tabs><div class="who-head"><h2>' + esc(tr(w.title, lang)) + "</h2><p>" + esc(tr(w.text, lang)) + '</p></div><div class="who-tabs" role="tablist" aria-label="' + esc(tr(w.title, lang)) + '">' +
    list.map((p, i) => '<button type="button" role="tab" id="who-t-' + esc(p.id) + '" aria-controls="who-p-' + esc(p.id) + '" aria-selected="' + (i === 0) + '">' + esc(tr(p.label, lang)) + "</button>").join("") + "</div>" +
    list.map(p => '<div class="who-panel" role="tabpanel" id="who-p-' + esc(p.id) + '" aria-labelledby="who-t-' + esc(p.id) + '"><div class="who-want"><small>' + esc(tr(w.wantLabel, lang)) + "</small><p>" + esc(tr(p.want, lang)) + '</p></div><div class="who-give"><small>' + esc(tr(w.giveLabel, lang)) + "</small><ul>" + (p.give || []).map(g => "<li>" + esc(tr(g, lang)) + "</li>").join("") + "</ul>" +
      '<a class="btn btn-orange" href="' + esc(mailto(c, tr(p.subject, lang)) || href("contact")) + '">' + esc(tr(w.cta, lang)) + "</a></div></div>").join("") + "</div></div></section>";
}
function axesTiles(c, lang, u, href) {
  const ax = c.axes || [], x = c.ui2 || {}; if (!ax.length) return "";
  return '<section class="a-sec"><div class="wrap"><div class="a-head rv"><h2>' + esc(tr(x.axesTitle, lang)) + '</h2><a class="alink" href="' + href("activities") + '">' + esc(tr(x.axesAll, lang)) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + '</span></a></div><p class="ax-lead rv">' + esc(tr(x.axesText, lang)) + '</p><div class="ax-grid">' +
    ax.map((a, i) => '<a class="ax-tile rv" style="--d:' + i + '" href="' + href("activities") + "#axe-" + esc(a.id) + '"><span class="ax-pic"><img src="' + esc(img(a.image)) + '" alt="" loading="lazy"></span><span class="ax-txt"><strong>' + esc(tr(a.title, lang)) + "</strong><span>" +
      esc((c.activities || []).filter(t => t.axis === a.id).map(t => tr(t.title, lang)).join(lang === "ar" ? "، " : ", ")) + "</span></span></a>").join("") + "</div></div></section>";
}
function storiesBlock(c, lang, u, href) {
  const l = (c.projects || []).slice(0, 3), x = c.ui2 || {}; if (!l.length) return "";
  const first = t => String(t || "").split(/\n\s*\n/)[0];
  return '<section class="a-sec soft"><div class="wrap"><div class="a-head rv"><h2>' + esc(tr(x.storiesTitle, lang)) + '</h2><a class="alink" href="' + href("projects") + '">' + esc(u.allProjects) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + '</span></a></div><div class="grid grid-3">' +
    l.map((p, i) => '<article class="card news rv" style="--d:' + i + '"><a class="news-link" href="' + href("projects") + "#" + esc(p.id) + '">' + media(p.image, tr(p.title, lang), "home", "", TONES[i % 3]) + '<div class="card-body"><h3>' + esc(tr(p.title, lang)) + "</h3><p>" + esc(first(tr(p.text, lang))) + "</p></div></a></article>").join("") + "</div></div></section>";
}
function proofStrip(c, lang, stats, href) {
  const t = c.trust || {};
  return '<div class="wrap"><div class="proof rv">' + (stats || []).map(x => "<div><strong data-count>" + esc(x.value) + "</strong><span>" + esc(tr(x.label, lang)) + "</span></div>").join("") + "</div>" +
    (tr(t.legal, lang) ? '<p class="proof-legal rv">' + esc(tr(t.legal, lang)) + (href ? ' <a class="alink" href="' + href("transparency") + '">' + esc(tr(t.title, lang)) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + "</span></a>" : "") + "</p>" : "") + "</div>";
}
function methodBlock(c, lang, u, href) {
  const x = c.ui2 || {}, m = x.method || [], t = c.trust || {}, items = t.items || []; if (!m.length && !items.length) return "";
  return '<section class="a-sec"><div class="wrap"><div class="a-head rv"><h2>' + esc(tr(t.title, lang) || tr(x.methodTitle, lang)) + '</h2><a class="alink" href="' + href("transparency") + '">' + esc(tr(x.methodMore, lang)) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + "</span></a></div>" +
    (items.length ? '<ul class="trust rv">' + items.map(i => "<li>" + esc(tr(i, lang)) + "</li>").join("") + "</ul>" : "") +
    (m.length ? (items.length ? '<h3 class="method-t rv">' + esc(tr(x.methodTitle, lang)) + "</h3>" : "") + '<ol class="method rv">' + m.map(k => "<li>" + esc(tr(k, lang)) + "</li>").join("") + "</ol>" : "") + "</div></section>";
}
function ramadanPage(c, lang, u, href) {
  const rm = c.ramadan || {}, nb = x => String(x).replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0").replace(/ (DH|€|%)/g, "\u00a0$1").replace(/≈ /g, "≈\u00a0"), t = k => nb(esc(tr(rm[k], lang))), unit = q => lang === "ar" ? String(q).replace("kg", "كلغ").replace(/ L$/, " لتر").replace(/ g$/, " غ") : q;
  const mail = mailto(c, tr(rm.calcSubject, lang)), loc = lang === "en" ? "en-GB" : "fr-FR";
  return '<section class="rm-hero hero" data-enter><div class="wrap rm-hero-in"><div><span class="pill-label">' + t("nav") + '</span><h1 class="rv">' + t("title") + '</h1><p class="lead rv" style="--d:1">' + t("lead") + '</p><a class="btn btn-orange btn-lg" href="#part">' + t("calcTitle") + "</a></div>" + figure(rm.image, tr(rm.imageCaption, lang), "rm-fig") + "</div></section>" +
    '<section class="block tight"><div class="wrap"><p class="rm-notice">' + t("notice") + "</p></div></section>" +
    '<section class="block"><div class="wrap"><h2>' + t("stepsTitle") + "</h2>" + (tr(rm.stepsText, lang) ? '<p class="rm-steps-t">' + t("stepsText") + "</p>" : "") + stepsTrack(rm, lang) + '<p class="muted">' + t("stepsNote") + "</p></div></section>" +
    '<section class="block soft" id="part"><div class="wrap"><div class="rm-calc" data-calc data-price="' + esc(rm.price) + '" data-rate="' + esc(rm.rate) + '" data-step="' + esc((rm.steps && rm.steps[0] && rm.steps[0].n) || 200) + '" data-loc="' + loc + '" data-mail="' + esc(mail) + '"><div><h2>' + t("calcTitle") + "</h2><p>" + t("calcText") + '</p><div class="rm-presets">' +
      [1, 10, 20, 50, 200].map(n => '<button type="button" data-n="' + n + '" aria-pressed="' + (n === 20) + '">' + n + "</button>").join("") + '</div><input type="range" min="1" max="200" value="20" aria-label="' + t("calcRange") + '"><p class="muted small">' + t("priceNote") + '</p></div>' +
      '<div class="rm-out" aria-live="polite"><span class="big" data-o="n">20</span><span class="unit">' + t("calcBaskets") + '</span><dl><div><dt>' + cur(lang) + '</dt><dd data-o="dh">10 000</dd></div><div><dt>' + (lang === "ar" ? "أورو" : "€") + '</dt><dd data-o="eur">≈ 930</dd></div><div><dt>' + t("calcFamilies") + '</dt><dd data-o="fam">20</dd></div><div><dt>' + t("calcShare") + '</dt><dd data-o="pct">10 %</dd></div></dl>' +
      '<a class="btn btn-orange" data-o="cta" href="' + esc(mail || href("contact")) + '">' + t("calcCta") + "</a></div></div></div></section>" +
    '<section class="block"><div class="wrap"><h2>' + t("basketTitle") + '</h2><ul class="rm-basket">' + (rm.basket || []).map(b => "<li><strong>" + esc(unit(b[0])) + "</strong><span>" + esc(tr(b[1], lang)) + "</span></li>").join("") + '</ul><p class="muted">' + t("basketNote") + "</p></div></section>" +
    '<section class="block soft"><div class="wrap rm-two"><div class="card pad rm-ask"><small>' + t("askTitle") + "</small><h2>" + t("askHead") + "</h2><p>" + t("askText") + '</p></div><div class="card pad"><small>' + t("oursTitle") + "</small><p>" + t("oursText") + "</p></div></div></section>" +
    '<section class="block"><div class="wrap split"><div><h2>' + t("whoTitle") + "</h2><p>" + t("whoText") + "</p></div>" + media(rm.whoImage, tr(rm.whoTitle, lang), "box", "tall", "blue") + "</div></section>" +
    '<section class="block soft"><div class="wrap narrow"><h2>' + t("calTitle") + '</h2><ol class="rm-cal">' + (rm.cal || []).map(r => "<li><strong>" + esc(tr(r[0], lang)) + "</strong><span>" + esc(tr(r[1], lang)) + "</span></li>").join("") + '</ol><p class="muted">' + t("calNote") + "</p></div></section>" +
    '<section class="block"><div class="wrap narrow"><h2>' + t("getTitle") + '</h2><ul class="rm-get">' + (rm.get || []).map(g => "<li>" + esc(tr(g, lang)) + "</li>").join("") + "</ul></div></section>" +
    '<section class="a-end"><div class="wrap a-center rv"><h2>' + t("endTitle") + '</h2><div class="a-ctas"><a class="btn btn-orange btn-lg" href="' + esc(mail || href("contact")) + '">' + t("endCta") + '</a><a class="alink" href="' + href("contact") + '">' + esc(u.contact) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + "</span></a></div></div></section>";
}
/* ---- the one page: hero, story, activities, projects, Ramadan 1448, collaborate ---- */
function onePage(c, lang, u, href) {
  const h = c.home || {}, a = c.about || {}, L = c.lean || {}, am = h.ambition || {}, rm = c.ramadan || {};
  /* a photograph is shown once on the page: the sections that need theirs keep them, the cards take what is left */
  const used = new Set([h.heroImage, a.image, L.aboutFig && L.aboutFig.image, rm.image, L.collabFig && L.collabFig.image].concat((c.axes || []).map(x => x.image), (rm.steps || []).map(x => x.image)).map(img).filter(Boolean));
  const pic = x => { const p = img(x); if (!p || used.has(p)) return ""; used.add(p); return p; };
  const first = t => paras(String(tr(t, lang) || "").split(/\n\s*\n/)[0]);
  const hm = String(img(h.heroImage) || ""), live = rmLive(c);
  const rmFlag = live ? '<a class="rm-flag" href="' + href("ramadan") + '"><span class="rm-flag-dot" aria-hidden="true"></span><b>' + esc(tr(rm.tag, lang) || tr(rm.nav, lang)) + '</b><span class="rm-flag-t">' + esc(tr(rm.bar, lang) || tr(rm.title, lang)) + '</span><span class="rm-flag-go">' + esc(RM_GO[lang]) + icon("arrow", "flip") + "</span></a>" : "";
  const hero = '<section class="a-hero hero" id="top" data-enter' + (hm ? ' style="--hero:url(' + esc(hm) + ')"' : "") + '><div class="wrap a-hero-in"><div class="a-hero-text"><h1 class="a-title">' + String(tr(h.heroTitle, lang)).split(/(?<=[.!?؟])\s+/).map(t => '<span class="s">' + esc(t) + "</span>").join(" ") + "</h1>" +
    '<p class="a-sub">' + esc(tr(h.heroText, lang)) + '</p>' + rmFlag + '<div class="a-ctas"><a class="btn btn-orange btn-lg" href="' + href("donate") + '">' + esc(u.writeUs) + '</a><a class="btn btn-line btn-lg" href="' + href("projects") + '">' + esc(u.projects) + "</a></div></div>" + doorsHtml(c, lang, href, live) + "</div></section>";

  const story = '<section class="block one-sec" id="histoire"><div class="wrap split"><div><h2>' + esc(u.about) + '</h2><div class="one-lead">' + paras(tr(a.intro, lang)) + "</div>" + paras(tr(L.story, lang) || tr(a.story, lang)) + "</div>" + media(a.image, u.about, "logo", "tall", "blue") + "</div></section>" +
    leanForces(c, lang) + leanTrack(c, lang) +
    '<section class="block soft axes-pc" style="--h: 2" data-moment="pinned-chapters" aria-labelledby="axes-h"><div class="wrap mo-pc__grid"><div class="mo-pc__text"><h2 id="axes-h">' + esc(tr(L.axesTitle, lang)) + '</h2><ol class="mo-pc__steps">' +
      (c.axes || []).map(x => '<li class="mo-pc__step"><h3>' + esc(tr(x.title, lang)) + "</h3><p>" + esc(tr(x.text, lang)) + "</p>" + (img(x.image) ? '<figure class="mo-pc__visual"><img src="' + esc(img(x.image)) + '"' + srcset(img(x.image)) + ' alt="' + esc(tr(x.title, lang)) + '" loading="lazy" decoding="async"></figure>' : "") + "</li>").join("") +
      '</ol></div><div class="mo-pc__visuals frame"></div></div></section>' +
    '<section class="a-sec statement"><div class="wrap"><p class="pill-label">' + esc(tr(L.visionLabel, lang)) + '</p><p class="mo-wh__text">' + esc(tr(L.vision, lang)) + "</p>" +
      ((am.goals || []).length ? '<ul class="one-goals">' + am.goals.map(g => "<li>" + esc(tr(g, lang)) + "</li>").join("") + "</ul>" : "") + "</div></section>" + leanFig(L.aboutFig, lang);

  const year = p => (String(tr(p.when, "fr")).match(/\b(20\d\d)\b/) || [])[1] || "";
  const projs = (c.projects || []).filter(p => tr(p.title, lang) && p.status !== "current");
  const projects = '<section class="block soft one-sec" id="projets"><div class="wrap"><div class="one-head"><h2>' + esc(u.projects) + "</h2><p>" + esc(u.projIntro) + "</p></div>" +
    '<ol class="proj-list">' + projs.map(p => { const ph = pic(p.image); return '<li class="proj-row' + (ph ? " has-pic" : "") + '" id="' + esc(p.id) + '"><span class="proj-y" dir="ltr">' + esc(year(p)) + '</span><div class="proj-txt"><h3><a class="proj-link" href="/' + lang + "/projets/" + esc(p.id) + '">' + esc(tr(p.title, lang)) + "</a></h3>" +
      ((tr(p.when, lang) || tr(p.where, lang)) ? '<p class="proj-meta">' + esc([tr(p.when, lang), tr(p.where, lang)].filter(Boolean).join(" · ")) + "</p>" : "") + first(p.text) + '<span class="proj-more">' + esc(u.seeProj) + icon("arrow", "flip") + "</span></div>" +
      (ph ? '<figure class="proj-pic"><img src="' + esc(ph) + '"' + srcset(ph, "(max-width: 800px) 90vw, 320px") + ' alt="' + esc(tr(p.title, lang)) + '" loading="lazy" decoding="async"></figure>' : "") + "</li>"; }).join("") + "</ol></div></section>";

  const nb = x => String(x).replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u202f").replace(/ (DH|€|%)/g, "\u00a0$1"), t = k => nb(esc(tr(rm[k], lang)));
  const ramadan = live && tr(rm.title, lang) ? '<section class="rm-hero one-sec" id="ramadan"><div class="wrap rm-hero-in"><div><span class="pill-label">' + t("nav") + "</span><h2>" + t("title") + '</h2><p class="lead">' + t("lead") + '</p><a class="btn btn-orange btn-lg" href="' + href("donate") + '">' + esc(u.writeUs) + "</a></div>" + figure(rm.image, tr(rm.imageCaption, lang), "rm-fig") + "</div></section>" +
    rmChapters(rm, lang, t) +
    '<section class="block soft"><div class="wrap rm-two"><div class="card pad rm-ask"><small>' + t("askTitle") + "</small><h3>" + t("askHead") + "</h3><p>" + t("askText") + '</p></div><div class="card pad"><small>' + t("oursTitle") + "</small><p>" + t("oursText") + "</p></div></div></section>" +
    '<section class="block"><div class="wrap narrow"><h3 class="rm-cal-t">' + t("calTitle") + '</h3><ol class="rm-cal">' + (rm.cal || []).map(r => "<li><strong>" + esc(tr(r[0], lang)) + "</strong><span>" + esc(tr(r[1], lang)) + "</span></li>").join("") + '</ol><p class="rm-notice">' + t("notice") + "</p></div></section>" : "";

  const collab = leanCollab(c, lang, u, href).replace(/^<section class="phead-wrap hero" data-enter><div class="wrap"><div class="phead ?"><div class="rings" aria-hidden="true"><span><\/span><span><\/span><span><\/span><\/div><h1 class="rv">([\s\S]*?)<\/h1>(?:<div class="lead rv" style="--d:1">([\s\S]*?)<\/div>)?<\/div><\/div><\/section><section class="block"><div class="wrap"><h2>/,
      (m0, title, lead) => '<section class="block one-sec" id="collaborer"><div class="wrap"><p class="pill-label">' + title + "</p>" + (lead ? '<div class="one-lead">' + lead + "</div>" : "") + "<h2>").replace(' data-moment="picture-develops"', "");
  return hero + ramadan + story + projects + collab;
}
/* a project's own page: what, when, where, what was done, the photographs; previous and next */
function projList(c) { return (c.projects || []).filter(p => p && p.id && tr(p.title, "fr") + tr(p.title, "ar") && p.status !== "current"); }
function projectPage(c, lang, u, href, p) {
  const all = projList(c), i = all.indexOf(p), prev = all[i - 1], next = all[i + 1];
  const did = (p.did || []).map(d => tr(d, lang)).filter(Boolean), by = tr(p.by, lang), y = (String(tr(p.when, "fr")).match(/\b(20\d\d)\b/) || [])[1] || "";
  const back = '<a class="proj-back" href="' + href("projects") + '">' + icon("arrow") + esc(u.backProj) + "</a>";
  const im = img(p.image);
  const caps = {}; (c.gallery || []).forEach(g => { if (img(g.image)) caps[img(g.image)] = tr(g.caption, lang); });
  const seen = new Set([im]), pics = [{ image: p.image2 }].concat(p.gallery || []).map(g => ({ src: img(g && g.image), cap: tr(g && g.caption, lang) })).filter(g => g.src && !seen.has(g.src) && seen.add(g.src));
  const gal = pics.length ? '<section class="block proj-gal-wrap" aria-labelledby="proj-gal-h"><div class="wrap"><div class="proj-gal-head"><h2 id="proj-gal-h">' + esc(u.galProj) + '</h2><p class="muted">' + esc(u.galHint) + '</p></div><div class="proj-gal g-n' + Math.min(pics.length, 6) + '">' +
    pics.map((g, k) => { const cap = g.cap || caps[g.src] || ""; return '<figure class="g-item"><img src="' + esc(g.src) + '"' + srcset(g.src, k ? "(max-width: 800px) 50vw, 360px" : "(max-width: 800px) 100vw, 720px") + ' alt="' + esc(cap || tr(p.title, lang)) + '" loading="lazy" decoding="async"><figcaption class="sr">' + esc(cap) + "</figcaption></figure>"; }).join("") + "</div></div></section>" : "";
  const link = (q, label, cls) => q ? '<a class="proj-nav-a ' + cls + '" href="/' + lang + "/projets/" + esc(q.id) + '"><small>' + esc(label) + "</small><strong>" + esc(tr(q.title, lang)) + "</strong></a>" : "<span></span>";
  return '<section class="phead-wrap hero proj-hero" data-enter><div class="wrap">' + back + (y ? '<p class="proj-y" dir="ltr">' + esc(y) + "</p>" : "") + "<h1>" + esc(tr(p.title, lang)) + "</h1>" +
      ((tr(p.when, lang) || tr(p.where, lang)) ? '<p class="proj-meta">' + icon("pin") + "<span>" + esc([tr(p.when, lang), tr(p.where, lang)].filter(Boolean).join(" · ")) + "</span></p>" : "") + "</div></section>" +
    (im ? '<section class="block lean-figwrap"><div class="wrap"><figure class="lean-fig" data-moment="picture-develops"><img src="' + esc(im) + '"' + srcset(im, "(max-width: 800px) 100vw, 1100px") + ' alt="' + esc(tr(p.title, lang)) + '" decoding="async"></figure></div></section>' : "") +
    '<section class="block"><div class="wrap proj-body"><div class="proj-text">' + paras(tr(p.text, lang)) + "</div>" +
      (did.length || by ? '<aside class="proj-facts">' + (did.length ? "<h2>" + esc(u.didProj) + '</h2><ul class="rm-get">' + did.map(d => "<li>" + esc(d) + "</li>").join("") + "</ul>" : "") + (by ? "<h2>" + esc(u.withProj) + "</h2><p>" + esc(by) + "</p>" : "") + "</aside>" : "") + "</div></section>" +
    gal +
    '<section class="block soft"><div class="wrap proj-nav">' + link(prev, u.prevProj, "prev") + link(next, u.nextProj, "next") + "</div></section>" +
    leanEnd(c, lang, u, href);
}
/* the Ramadan steps as photo-chapters; without photographs, the plain track */
function rmChapters(rm, lang, t) {
  const steps = rm.steps || [], withPic = steps.filter(x => img(x.image)).length >= 3;
  const fam = x => esc(num(Number(x).toLocaleString("fr-FR"), lang));
  if (!withPic) return '<section class="block"><div class="wrap"><h2>' + t("stepsTitle") + "</h2>" + (tr(rm.stepsText, lang) ? '<p class="rm-steps-t">' + t("stepsText") + "</p>" : "") + stepsTrack(rm, lang) + '<p class="muted">' + t("stepsNote") + "</p></div></section>";
  return '<section class="block rm-chapters" data-moment="photo-chapters" aria-labelledby="rm-steps-h"><div class="wrap mo-ph"><div class="mo-ph__head"><h2 id="rm-steps-h">' + t("stepsTitle") + "</h2>" + (tr(rm.stepsText, lang) ? "<p>" + t("stepsText") + "</p>" : "") + '</div><ol class="mo-ph__list">' +
    steps.filter(x => img(x.image)).map((x, i) => '<li class="mo-ph__ch"><figure class="mo-ph__pic"><img src="' + esc(img(x.image)) + '"' + srcset(img(x.image)) + ' alt="' + esc(tr(x.who, lang)) + '" width="1800" height="1200" loading="lazy" decoding="async"></figure><h3>' +
      esc(tr(rm.stepWord, lang)) + " " + (i + 1) + " · " + (i === 0 || !tr(rm.famMore, lang) ? fam(x.n) + " " + esc(tr(rm.famWord, lang)) : esc(tr(rm.famMore, lang)).replace("{n}", fam(x.add || x.n))) + "</h3><p>" +
      esc(tr(x.who, lang)) + " · " + esc(num(x.dh, lang)) + " " + cur(lang) + "</p></li>").join("") + '</ol><p class="muted rm-note">' + t("stepsNote") + "</p></div></section>";
}
/* ---- v6 : site court, quatre pages ---- */
function leanTrack(c, lang) {
  const st = (c.home || {}).story; if (!st) return "";
  const pos = y => Math.max(0, Math.min(100, (Number(y) - 2016) * 5));
  const past = (c.chapters || []).filter(ch => Number(ch.year) < 2026), d = (c.home || {}).doors || {};
  const marks = past.map(ch => [ch.year, tr(ch.title, lang), ""]).concat([["2026", tr(st.today, lang), "now"], ["2036", tr(d.t2, lang), "end"]]);
  return '<section class="a-sec soft story"><div class="wrap"><div class="story-head rv"><h2>' + esc(tr(st.title, lang)) + "</h2><p>" + esc(tr(st.text, lang)) + "</p></div>" +
    '<div class="track rv" role="img" aria-label="' + esc(tr(st.trackAlt, lang)) + '"><div class="track-line" aria-hidden="true"><i class="tl-past"></i><i class="tl-next"></i></div><ol aria-hidden="true">' +
    marks.map(m => '<li class="' + m[2] + '" style="--x:' + pos(m[0]) + '%"><b>' + esc(m[0]) + "</b><span>" + esc(m[1]) + "</span></li>").join("") + "</ol></div></div></section>";
}
function leanForces(c, lang) {
  const L = c.lean || {}; if (!(L.forces || []).length) return "";
  return '<section class="a-sec m-night"><div class="wrap"><h2 class="rv">' + esc(tr(L.forcesTitle, lang)) + '</h2><ul class="forces rail" tabindex="0">' + L.forces.map((f, i) => '<li class="rv" style="--d:' + i + '"><span class="f-ico">' + icon(["pin", "users", "hands", "heart"][i % 4]) + '</span><h3>' + esc(tr(f.title, lang)) + "</h3><p>" + esc(tr(f.text, lang)) + "</p></li>").join("") + "</ul></div></section>";
}
function leanEnd(c, lang, u, href) {
  return '<section class="a-end"><div class="wrap a-center rv"><h2>' + esc(tr((c.lean || {}).endTitle, lang)) + '</h2><div class="a-ctas"><a class="btn btn-orange btn-lg" href="' + href("donate") + '">' + esc(u.writeUs) + "</a></div></div></section>";
}
function leanHome(c, lang, u, href) {
  const h = c.home || {};
  const hm = String(img(h.heroImage) || "");
  return '<section class="a-hero hero" data-enter' + (hm ? ' style="--hero:url(' + esc(hm) + ')"' : "") + '><div class="wrap a-hero-in"><div class="a-hero-text"><h1 class="a-title">' + String(tr(h.heroTitle, lang)).split(/(?<=[.!?؟])\s+/).map(t => '<span class="s">' + esc(t) + "</span>").join(" ") + "</h1>" +
    '<p class="a-sub rv" style="--d:2">' + esc(tr(h.heroText, lang)) + '</p><div class="a-ctas rv" style="--d:3"><a class="btn btn-orange btn-lg" href="' + href("donate") + '">' + esc(u.writeUs) + "</a></div></div>" + doorsHtml(c, lang, href) + "</div></section>" +
    leanForces(c, lang) + leanStatement(c, lang) + leanTrack(c, lang) + nowBlock(c, lang, u, href) + leanEnd(c, lang, u, href);
}
function leanStatement(c, lang) {
  const L = c.lean || {}, v = tr(L.vision, lang); if (!v) return "";
  const words = String(v).trim().split(/\s+/), key = Math.min(2, words.length - 1);
  return '<section class="a-sec statement" data-moment="word-highlight" aria-label="' + esc(tr(L.visionLabel, lang)) + '"><div class="wrap"><p class="pill-label">' + esc(tr(L.visionLabel, lang)) + '</p><p class="mo-wh__text">' +
    words.map((w, i) => i === key ? "<strong>" + esc(w) + "</strong>" : esc(w)).join(" ") + "</p></div></section>";
}
function leanFig(f, lang, develop) {
  const s = f && img(f.image); if (!s) return "";
  const cap = tr(f.caption, lang);
  return '<section class="block lean-figwrap"><div class="wrap"><figure class="lean-fig"' + (develop ? ' data-moment="picture-develops"' : "") + '><img src="' + esc(s) + '"' + srcset(s, "(max-width: 800px) 100vw, 1100px") + ' alt="' + esc(cap) + '" loading="lazy" decoding="async"></figure></div></section>';
}
function leanAbout(c, lang, u, href) {
  const a = c.about || {}, L = c.lean || {}, am = (c.home || {}).ambition || {};
  return pageHead(u.about, tr(a.intro, lang)) +
    '<section class="block"><div class="wrap split"><div>' + paras(tr(L.story, lang) || tr(a.story, lang)) + "</div>" + media(a.image, u.about, "logo", "tall", "blue") + "</div></section>" + leanFig(L.aboutFig, lang) +
    '<section class="block soft axes-pc" style="--h: 2" data-moment="pinned-chapters" aria-labelledby="axes-h"><div class="wrap mo-pc__grid"><div class="mo-pc__text"><h2 id="axes-h">' + esc(tr(L.axesTitle, lang)) + '</h2><ol class="mo-pc__steps">' +
      (c.axes || []).map(x => '<li class="mo-pc__step"><h3>' + esc(tr(x.title, lang)) + "</h3><p>" + esc(tr(x.text, lang)) + "</p>" + (img(x.image) ? '<figure class="mo-pc__visual"><img src="' + esc(img(x.image)) + '"' + srcset(img(x.image)) + ' alt="' + esc(tr(x.title, lang)) + '" loading="lazy" decoding="async"></figure>' : "") + "</li>").join("") +
      '</ol></div><div class="mo-pc__visuals frame"></div></div></section>' +
    '<section class="block"><div class="wrap narrow"><p class="pill-label">' + esc(tr(L.visionLabel, lang)) + '</p><p class="lean-vision">' + esc(tr(L.vision, lang)) + "</p>" +
      ((am.goals || []).length ? "<h3>" + esc(tr(am.goalsTitle, lang)) + '</h3><ul class="rm-get">' + am.goals.map(g => "<li>" + esc(tr(g, lang)) + "</li>").join("") + "</ul>" : "") + "</div></section>" +
    leanEnd(c, lang, u, href);
}
function leanRamadan(c, lang, u, href) {
  const rm = c.ramadan || {}, nb = x => String(x).replace(/(\d) (?=\d{3}(?!\d))/g, "$1 ").replace(/ (DH|€|%)/g, " $1").replace(/≈ /g, "≈ "), t = k => nb(esc(tr(rm[k], lang)));
  return '<section class="rm-hero hero" data-enter><div class="wrap rm-hero-in"><div><span class="pill-label">' + t("nav") + '</span><h1 class="rv">' + t("title") + '</h1><p class="lead rv" style="--d:1">' + t("lead") + '</p><a class="btn btn-orange btn-lg" href="' + href("donate") + '">' + esc(u.writeUs) + "</a></div>" + figure(rm.image, tr(rm.imageCaption, lang), "rm-fig") + "</div></section>" +
    rmChapters(rm, lang, t) +
    '<section class="block soft"><div class="wrap rm-two"><div class="card pad rm-ask"><small>' + t("askTitle") + "</small><h2>" + t("askHead") + "</h2><p>" + t("askText") + '</p></div><div class="card pad"><small>' + t("oursTitle") + "</small><p>" + t("oursText") + "</p></div></div></section>" +
    '<section class="block"><div class="wrap narrow"><h2>' + t("calTitle") + '</h2><ol class="rm-cal">' + (rm.cal || []).map(r => "<li><strong>" + esc(tr(r[0], lang)) + "</strong><span>" + esc(tr(r[1], lang)) + "</span></li>").join("") + "</ol></div></section>" +
    '<section class="block tight"><div class="wrap"><p class="rm-notice">' + t("notice") + "</p></div></section>" +
    leanEnd(c, lang, u, href);
}
function leanCollab(c, lang, u, href) {
  const L = c.lean || {}, h = c.home || {}, rm = c.ramadan || {}, t = c.trust || {}, s = c.site || {}, wa = digits(s.whatsapp), items = t.items || [];
  return pageHead(u.donate, tr(h.cardText, lang)) +
    '<section class="block"><div class="wrap"><h2>' + esc(tr(L.stepsTitle, lang)) + '</h2><ol class="forces steps4 rail" tabindex="0">' + (L.steps || []).map(x => "<li><h3>" + esc(tr(x.title, lang)) + "</h3><p>" + esc(tr(x.text, lang)) + "</p></li>").join("") + "</ol></div></section>" + leanFig(L.collabFig, lang, true) +
    '<section class="block soft"><div class="wrap narrow"><h2>' + esc(tr(rm.getTitle, lang)) + '</h2><ul class="rm-get">' + (rm.get || []).map(g => "<li>" + esc(tr(g, lang)) + "</li>").join("") + "</ul></div></section>" +
    '<section class="a-end" id="ecrire"><div class="wrap a-center"><h2>' + esc(u.writeUs) + '</h2><p class="lean-id">' + esc(tr(t.legal, lang)) + (items.length ? " " + esc(tr(items[items.length - 1], lang)) : "") + '</p><div class="a-ctas">' +
      (s.email ? '<a class="btn btn-orange btn-lg" href="mailto:' + esc(s.email) + '">' + icon("mail") + esc(s.email) + "</a>" : "") +
      (wa ? '<a class="btn btn-green btn-lg" href="https://wa.me/' + wa + '" target="_blank" rel="noopener">' + icon("wa") + "WhatsApp</a>" : "") +
      (s.phone ? '<a class="btn btn-tel btn-lg" href="tel:' + esc(s.phone.replace(/\s/g, "")) + '">' + icon("phone") + '<span dir="ltr">' + esc(s.phone) + "</span></a>" : "") +
      (s.phone2 ? '<a class="btn btn-tel btn-lg" href="tel:' + esc(s.phone2.replace(/\s/g, "")) + '">' + icon("phone") + '<span dir="ltr">' + esc(s.phone2) + "</span></a>" : "") + "</div>" +
      '<div class="lean-social">' + [["fb", s.facebook, "Facebook"], ["insta", s.instagram, "Instagram"], ["yt", s.youtube, "YouTube"]].filter(x => safeUrl(x[1])).map(x => '<a href="' + esc(safeUrl(x[1])) + '" target="_blank" rel="noopener">' + icon(x[0]) + "<span>" + x[2] + "</span></a>").join("") + "</div></div></section>";
}
function render(c, lang, page, query) {
  const u = UI[lang], h = c.home || {}, s = c.site || {}, href = p => sec(lang, p);
  if (page === "") return layout(c, lang, page, "", onePage(c, lang, u, href));
  if (page === "about") return layout(c, lang, page, u.about, leanAbout(c, lang, u, href), tr(c.about && c.about.intro, lang));
  if (page === "ramadan") return layout(c, lang, page, tr(c.ramadan && c.ramadan.nav, lang), leanRamadan(c, lang, u, href), tr(c.ramadan && c.ramadan.lead, lang));
  if (page === "donate") return layout(c, lang, page, u.donate, leanCollab(c, lang, u, href), tr(h.cardText, lang));
  if (page === "") {
    const st = c.stats || [], vals = (c.about && c.about.values) || [], acts = c.activities || [];
    const gal = (c.gallery || []).filter(g => img(g.image));
    const cards = (h.heroCards || []).map(x => img(x && x.image)).filter(Boolean).slice(0, 3);
    const insta = safeUrl(s.instagram), news = newsList(c), plist = (c.partners && c.partners.list) || [];
    const stats = st.filter(x => String(x.value || "").trim());
    const alink = (t, url, ext) => '<a class="alink" href="' + esc(url) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" + esc(t) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + "</span></a>";
    const first = t => String(t || "").split(/\n\s*\n/).map(x => x.trim()).find(x => x && !isTodo(x)) || "";
    const body =
      /* HERO: centred headline, two actions, photos rising beneath */
      '<section class="a-hero"><div class="wrap a-hero-in"><div class="a-hero-text">' +
        '<p class="a-eyebrow rv">' + esc(tr(s.tagline, lang)) + '</p><h1 class="a-title">' + String(tr(h.heroTitle, lang)).split(/(?<=[.!?؟])\s+/).map(t => '<span class="s">' + esc(t) + "</span>").join(" ") + "</h1>" +
        '<p class="a-sub rv" style="--d:2">' + esc(first(tr(h.heroText, lang))) + "</p>" +
        '<div class="a-ctas rv" style="--d:3"><a class="btn btn-orange btn-lg" href="' + href("donate") + '">' + esc(u.donateNow) + "</a>" + alink(u.seeActivities, href("activities")) + "</div></div>" +
        doorsHtml(c, lang, href) + (false && cards.length ? '<div class="a-visual"><div class="a-stack">' + cards.map((src, i) => '<figure class="a-shot s' + i + '"><img src="' + esc(src) + '" alt="" loading="' + (i === 1 ? "eager" : "lazy") + '"></figure>').join("") + "</div></div>" : "") +
      "</div>" + proofStrip(c, lang, stats, href) + "</section>" +
      storyBlock(c, lang, u, href) + ambitionBlock(c, lang) + whoBlock(c, lang, u, href) + nowBlock(c, lang, u, href) +
      axesTiles(c, lang, u, href) +
      fieldBlock(c, lang, u, href) + methodBlock(c, lang, u, href) +
      /* NEWS */
      (false && news.length ? '<section class="a-sec"><div class="wrap"><div class="a-head rv"><h2>' + esc(u.latestNews) + "</h2>" + alink(u.allNews, href("news")) + '</div><div class="grid grid-3">' + news.slice(0, 3).map((n, i) => newsCard(n, lang, u, href, i)).join("") + "</div></div></section>" : "") +
      /* GALLERY */
      (gal.length ? '<section class="a-sec soft"><div class="wrap"><div class="a-head rv"><h2>' + esc(u.gallery) + "</h2>" + (insta ? alink(u.follow, insta, true) : "") + "</div></div>" +
        '<div class="gallery-wrap"><div class="gallery" tabindex="0">' + gal.map((g, i) => '<figure class="g-item rv" style="--d:' + (i % 4) + '"><img src="' + esc(img(g.image)) + '" alt="' + esc(tr(g.caption, lang)) + '" loading="lazy">' + (tr(g.caption, lang) ? "<figcaption>" + esc(tr(g.caption, lang)) + "</figcaption>" : "") + "</figure>").join("") + "</div></div></section>" : "") +
      /* PARTNERS (only when there are some) */
      (plist.length ? '<section class="a-sec"><div class="wrap"><div class="a-head rv"><h2>' + esc(u.partners) + "</h2>" + alink(u.becomePartner, href("partners")) + "</div>" + partnersGrid(c, lang, u) + "</div></section>" : "") +
      /* CLOSING CALL */
      '<section class="a-end"><div class="wrap a-center rv"><img src="/assets/img/logo-md.png" alt="" width="120" height="109" loading="lazy"><h2>' + esc(u.stayTitle) + '</h2><div class="a-ctas"><a class="btn btn-orange btn-lg" href="' + href("donate") + '">' + esc(u.donateNow) + "</a>" + alink(u.writeUs, href("contact")) + "</div></div></section>";
    return layout(c, lang, page, "", body);
  }
  if (page === "about") {
    const a = c.about || {};
    const body = pageHead(u.about, tr(a.intro, lang)) +
      '<section class="block"><div class="wrap split"><div><h2>' + esc(u.story) + "</h2>" + paras(tr(a.story, lang)) + "</div>" + media(a.image, u.story, "logo", "tall", "blue") + "</div></section>" + ambitionBlock(c, lang) +
      '<section class="block soft"><div class="wrap"><h2 class="center">' + esc(u.values) + '</h2><div class="grid grid-4">' +
        (a.values || []).map((v, i) => '<div class="value v' + (i % 3) + '"><h3>' + esc(tr(v.title, lang)) + "</h3>" + paras(tr(v.text, lang)) + "</div>").join("") + "</div></div></section>";
    return layout(c, lang, page, u.about, body, tr(a.intro, lang));
  }
  if (page === "activities") {
    const ax = c.axes || [], acts = c.activities || [], x = c.ui2 || {};
    const chips = '<nav class="ax-chips" aria-label="' + esc(u.activities) + '"><div class="wrap">' + ax.map(a => '<a href="#axe-' + esc(a.id) + '">' + esc(tr(a.title, lang)) + "</a>").join("") + "</div></nav>";
    const sections = ax.map(a => {
      const items = acts.filter(t => t.axis === a.id);
      return '<section class="block ax-sec" id="axe-' + esc(a.id) + '"><div class="wrap"><div class="ax-head rv"><div><h2>' + esc(tr(a.title, lang)) + "</h2>" + paras(tr(a.text, lang)) + "</div>" + figure(a.image, tr(a.caption, lang), "ax-fig") + "</div>" +
        '<p class="ax-sub">' + esc(tr(x.axesWith, lang)) + '</p><div class="grid ' + (items.length === 4 ? "grid-4" : "grid-3") + ' minis">' + items.map(t => '<article class="mini rv" id="' + esc(t.id) + '">' + (img(t.image) ? '<img class="mini-pic" src="' + esc(img(t.image)) + '" alt="" loading="lazy">' : '<span class="icon-dot">' + icon(t.icon) + "</span>") + "<h3>" + esc(tr(t.title, lang)) + "</h3>" + paras(tr(t.text, lang)) + "</article>").join("") +
        '</div><p class="ax-cta"><a class="btn btn-pill" href="' + href("donate") + "?pour=" + encodeURIComponent(a.id) + '">' + esc(u.support) + "</a></p></div></section>";
    }).join("");
    const body = pageHead(u.activities, tr(x.axesText, lang)) + chips + sections +
      '<section class="cta"><div class="wrap cta-in"><div><h2>' + esc(u.ctaTitle) + "</h2><p>" + esc(u.ctaText) + '</p></div><a class="btn btn-white" href="' + href("donate") + '">' + esc(u.donateNow) + "</a></div></section>";
    return layout(c, lang, page, u.activities, body, tr(x.axesText, lang));
  }
  if (page === "ramadan") return layout(c, lang, page, tr(c.ramadan && c.ramadan.nav, lang), ramadanPage(c, lang, u, href), tr(c.ramadan && c.ramadan.lead, lang));
  if (page === "projects") {
    const x = c.ui2 || {}, list = c.projects || [];
    const chapters = (c.chapters || []).map(ch => { const l = list.filter(p => p.chapter === ch.id); return l.length ? '<section class="block chap" id="ch-' + esc(ch.id) + '"><div class="wrap chap-in"><header class="chap-head rv"><p class="chap-year">' + esc(ch.year) + "</p><h2>" + esc(tr(ch.title, lang)) + "</h2><p>" + esc(tr(ch.text, lang)) + '</p></header><div class="chap-list">' + l.map(p => ficheHtml(p, lang, u, href, x)).join("") + "</div></div></section>" : ""; }).join("");
    const rest = list.filter(p => !(c.chapters || []).some(ch => ch.id === p.chapter));
    const body = pageHead(u.projects, tr(x.fieldIntro, lang)) +
      '<section class="block"><div class="wrap">' + fieldPanel(c, lang, href, true) + "</div></section>" + chapters +
      (rest.length ? '<section class="block"><div class="wrap chap-list">' + rest.map(p => ficheHtml(p, lang, u, href, x)).join("") + "</div></section>" : "") +
      '<section class="cta"><div class="wrap cta-in"><div><h2>' + esc(tr(x.fieldEnd, lang)) + "</h2><p>" + esc(u.ctaText) + '</p></div><a class="btn btn-white" href="' + href("donate") + '">' + esc(u.donateNow) + "</a></div></section>";
    return layout(c, lang, page, u.projects, body, tr(x.fieldIntro, lang));
  }
  if (page === "partners") {
    const p = c.partners || {};
    const body = pageHead(u.partners, tr(p.intro, lang)) + '<section class="block"><div class="wrap">' + partnersGrid(c, lang, u) + "</div></section>" +
      '<section class="cta green"><div class="wrap cta-in"><div><h2>' + esc(u.becomePartner) + "</h2><p>" + esc(tr(p.become, lang)) + '</p></div><a class="btn btn-white" href="' + href("contact") + '">' + esc(u.writeUs) + "</a></div></section>";
    return layout(c, lang, page, u.partners, body, tr(p.intro, lang));
  }
  if (page === "donate") {
    const d = c.donate || {}, insta = safeUrl(s.instagram);
    const pourId = String((query && query.get("pour")) || "").slice(0, 60);
    const target = pourId && (c.activities || []).concat(c.projects || [], c.axes || []).find(x => x && x.id === pourId);
    const tTitle = target ? tr(target.title, lang) : "";
    const wa = waLink(c, u.whatsappMsg + (tTitle ? " (" + tTitle + ")" : ""));
    const rows = [["bankName", d.bankName], ["holder", d.holder], ["rib", d.rib], ["swift", d.swift]].filter(r => String(r[1] || "").trim());
    const bank = rows.length ? '<dl class="bank">' + rows.map(([k, v]) => "<div><dt>" + esc(u[k]) + '</dt><dd><span dir="ltr">' + esc(v) + "</span>" + (k === "rib" || k === "swift" ? '<button class="copy" data-copy="' + esc(v) + '" data-done="' + esc(u.copied) + '">' + esc(u.copy) + "</button>" : "") + "</dd></div>").join("") + "</dl>"
      : (digits(s.whatsapp) || !insta ? '<p class="muted">' + esc(u.bankAsk) + "</p>" : '<p class="muted">' + esc(u.bankAsk) + '</p><a class="btn btn-ghost" href="' + href("contact") + '">' + esc(u.writeUs) + "</a>");
    const waBtn = wa ? '<a class="btn btn-green" href="' + esc(wa) + '" rel="noopener" target="_blank">' + icon("wa") + esc(u.whatsapp) + "</a>"
      : '<a class="btn btn-ghost" href="' + href("contact") + '">' + esc(u.writeUs) + "</a>";
    const body = pageHead(u.donate, tr(d.intro, lang), "orange") +
      whoBlock(c, lang, u, href) +
      (tTitle ? '<section class="block tight"><div class="wrap"><p class="pour">' + icon(target.icon && ICONS[target.icon] ? target.icon : "heart") + "<span>" + esc(u.youSupport) + " <strong>" + esc(tTitle) + "</strong></span></p></div></section>" : "") +
      '<section class="block"><div class="wrap grid grid-3 donate">' +
        '<div class="card pad"><div class="badge">' + icon("heart") + "</div><h2>" + esc(u.bank) + "</h2>" + bank + "</div>" +
        '<div class="card pad"><div class="badge b-blue">' + icon("box") + "</div><h2>" + esc(u.inKind) + "</h2>" + paras(tr(d.inKind, lang)) + waBtn + "</div>" +
        '<div class="card pad"><div class="badge b-green">' + icon("hands") + "</div><h2>" + esc(u.volunteer) + "</h2>" + paras(tr(d.volunteer, lang)) + '<a class="btn btn-ghost" href="' + href("contact") + '">' + esc(u.writeUs) + "</a></div>" +
      "</div></section>";
    return layout(c, lang, page, u.donate, body, tr(d.intro, lang));
  }
  if (page === "contact") {
    const ct = c.contact || {}, wa = digits(s.whatsapp);
    const items = [
      s.phone && ["phone", u.phone, '<a href="tel:' + esc(s.phone.replace(/\s/g, "")) + '" dir="ltr">' + esc(s.phone) + "</a>"],
      wa && ["wa", u.whatsapp, '<a href="https://wa.me/' + wa + '" rel="noopener" target="_blank" dir="ltr">+' + esc(wa) + "</a>"],
      s.email && ["mail", u.email, '<a href="mailto:' + esc(s.email) + '">' + esc(s.email) + "</a>"],
      tr(s.address, lang) && ["pin", u.address, esc(tr(s.address, lang))],
      tr(ct.hours, lang) && ["clock", u.hours, esc(tr(ct.hours, lang))],
      safeUrl(s.instagram) && ["insta", "Instagram", '<a href="' + esc(safeUrl(s.instagram)) + '" target="_blank" rel="noopener" dir="ltr">@' + esc(safeUrl(s.instagram).replace(/\/+$/, "").split("/").pop()) + "</a>"],
      safeUrl(s.facebook) && ["fb", "Facebook", '<a href="' + esc(safeUrl(s.facebook)) + '" target="_blank" rel="noopener">Facebook</a>']
    ].filter(Boolean);
    const map = /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed\?/.test(String(s.mapEmbed || "")) ? '<div class="map"><iframe src="' + esc(s.mapEmbed) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="' + esc(u.address) + '"></iframe></div>' : "";
    const form = wa ? '<form class="card pad waform" data-wa="' + wa + '"><h2>' + esc(u.writeUs) + '</h2><label>' + esc(u.formName) + '<input name="name" required maxlength="80"></label><label>' + esc(u.formMsg) + '<textarea name="msg" rows="5" required maxlength="1000"></textarea></label><button class="btn btn-green" type="submit">' + icon("wa") + esc(u.formSend) + "</button></form>"
      : '<div class="card pad"><h2>' + esc(u.writeUs) + '</h2><p class="muted">' + esc(u.formNoWa) + "</p>" + (s.email ? '<a class="btn btn-blue" href="mailto:' + esc(s.email) + '">' + icon("mail") + esc(s.email) + "</a>" : safeUrl(s.instagram) ? '<a class="btn btn-blue" href="' + esc(safeUrl(s.instagram)) + '" target="_blank" rel="noopener">' + icon("insta") + esc(u.instaMsg) + "</a>" : "") + "</div>";
    const body = pageHead(u.contact, tr(ct.intro, lang), "blue") +
      '<section class="block"><div class="wrap split top">' +
        '<div><ul class="contact-list">' + items.map(([i, l, v]) => "<li>" + icon(i) + "<div><small>" + esc(l) + "</small>" + v + "</div></li>").join("") + "</ul>" + map + "</div>" + form +
      "</div></section>";
    return layout(c, lang, page, u.contact, body, tr(ct.intro, lang));
  }
  if (page === "news") {
    const list = newsList(c);
    const body = pageHead(u.news, "") + '<section class="block"><div class="wrap">' + (list.length ? '<div class="grid grid-3">' + list.map((n, i) => newsCard(n, lang, u, href, i)).join("") + "</div>" : '<p class="muted center">' + esc(u.noNews) + "</p>") + "</div></section>";
    return layout(c, lang, page, u.news, body);
  }
  if (page.indexOf("news/") === 0) {
    const n = newsList(c).find(x => x.id === page.slice(5)); if (!n) return null;
    const pic = img(n.image);
    const body = '<article class="article"><div class="wrap narrow"><a class="back" href="' + href("news") + '">' + icon("arrow", "flip back-ico") + esc(u.backNews) + '</a><time datetime="' + esc(n.date) + '">' + esc(fmtDate(n.date, lang)) + '</time><h1 class="rv">' + esc(tr(n.title, lang)) + "</h1>" +
      (pic ? '<figure class="art-pic rv"><img src="' + esc(pic) + '" alt="' + esc(tr(n.title, lang)) + '"></figure>' : "") + '<div class="art-body rv">' + paras(tr(n.text, lang)) + "</div>" +
      '<div class="art-end"><a class="btn btn-orange" href="' + href("donate") + '">' + icon("heart") + esc(u.donateNow) + '</a><a class="btn btn-outline" href="' + href("news") + '">' + esc(u.allNews) + "</a></div></div></article>";
    return layout(c, lang, "news", tr(n.title, lang), body, String(tr(n.text, lang)).slice(0, 160));
  }
  if (page === "faq") {
    const items = faqItems(c, lang);
    const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
    const body = pageHead(u.faq, "") + '<section class="block"><div class="wrap narrow faq">' +
      items.map((f, i) => '<details class="faq-item rv" style="--d:' + (i % 4) + '"><summary>' + esc(f.q) + '<span class="pm" aria-hidden="true"></span></summary><div class="faq-a">' + paras(f.a) + "</div></details>").join("") +
      '<div class="faq-more rv"><h2>' + esc(u.faqMore) + '</h2><a class="btn btn-orange" href="' + href("contact") + '">' + esc(u.writeUs) + "</a></div></div></section>" +
      '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>";
    return layout(c, lang, page, u.faq, body);
  }
  if (page === "transparency") {
    const lg = c.legal || {}, x = c.ui2 || {}, t = c.trust || {}, rm = c.ramadan || {};
    const rows = (lg.rows || []).map(r => [tr(r.k, lang), r.reg ? String(lg.registration || "") : tr(r.v, lang)]).filter(r => r[0] && String(r[1]).trim());
    const docUrl = d => safeUrl(d.url) || (/^\/assets\/uploads\/[\w.-]+\.pdf$/i.test(String(d.url || "")) ? d.url : "");
    const docs = (lg.docs || []).filter(d => d && (d.show || docUrl(d)));
    const ask = mailto(c, tr(lg.askSubject, lang));
    const m = x.method || [], items = t.items || [];
    const name = String(lg.contactName || "").trim();
    const body = pageHead(u.transparency, tr(lg.intro, lang)) +
      '<section class="block"><div class="wrap split tsplit">' +
        '<div class="card pad"><h2>' + esc(tr(lg.idTitle, lang) || u.legalTitle) + '</h2><dl class="idcard">' + rows.map(([k, v]) => "<div><dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>").join("") + "</dl></div>" +
        '<div class="card pad"><h2>' + esc(tr(lg.docsTitle, lang)) + "</h2><p>" + esc(tr(lg.docsText, lang)) + '</p><ul class="docs">' + docs.map(d => "<li><span>" + esc(tr(d.title, lang)) + "</span>" + (docUrl(d) ? '<a href="' + esc(docUrl(d)) + '" target="_blank" rel="noopener">' + esc(tr(lg.download, lang)) + "</a>" : "<em>" + esc(tr(lg.onRequest, lang)) + "</em>") + "</li>").join("") + "</ul>" +
          (ask ? '<a class="btn btn-night" href="' + esc(ask) + '">' + esc(tr(lg.askDoc, lang)) + "</a>" : "") + "</div>" +
      "</div></section>" +
      '<section class="block soft"><div class="wrap"><div class="a-head rv"><h2>' + esc(tr(x.methodTitle, lang)) + "</h2></div><p class=\"path-t rv\">" + esc(tr(lg.pathText, lang)) + "</p>" +
        (m.length ? '<ol class="method on-soft rv">' + m.map(k => "<li>" + esc(tr(k, lang)) + "</li>").join("") + "</ol>" : "") +
        (items.length ? '<ul class="trust rv">' + items.map(i => "<li>" + esc(tr(i, lang)) + "</li>").join("") + "</ul>" : "") + "</div></section>" +
      '<section class="block"><div class="wrap split tsplit">' +
        '<div class="card pad"><h2>' + esc(tr(lg.moneyTitle, lang)) + '</h2><p class="money-h">' + esc(tr(lg.moneyHead, lang)) + "</p><p>" + esc(tr(lg.moneyText, lang)) + "</p><h3>" + esc(tr(lg.traceTitle, lang)) + '</h3><ul class="trace">' + (lg.trace || []).map(i => "<li>" + esc(tr(i, lang)) + "</li>").join("") + "</ul><h3>" + esc(tr(lg.oursTitle, lang)) + "</h3><p>" + esc(tr(lg.oursText, lang)) + '</p><a class="alink" href="' + href("ramadan") + '">' + esc(tr(lg.moneyLink, lang)) + '<span aria-hidden="true">' + (lang === "ar" ? "‹" : "›") + "</span></a></div>" +
        '<div class="card pad"><h2>' + esc(tr(lg.contactTitle, lang)) + "</h2>" + (name ? '<p class="money-h">' + esc(name) + "</p>" + (tr(lg.contactRole, lang) ? "<p>" + esc(tr(lg.contactRole, lang)) + "</p>" : "") : "<p>" + esc(tr(lg.contactText, lang)) + "</p>") +
          '<ul class="contact-list">' + (s.email ? "<li>" + icon("mail") + "<div><small>" + esc(u.email) + '</small><a href="mailto:' + esc(s.email) + '">' + esc(s.email) + "</a></div></li>" : "") + (s.phone ? "<li>" + icon("phone") + "<div><small>" + esc(u.phone) + '</small><a href="tel:' + esc(s.phone.replace(/\s/g, "")) + '" dir="ltr">' + esc(s.phone) + "</a></div></li>" : "") + "</ul></div>" +
      "</div></section>";
    return layout(c, lang, page, u.transparency, body, tr(lg.intro, lang));
  }
  return null;
}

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
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml; charset=utf-8" };
const CSP = "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; frame-src https://www.google.com https://maps.google.com; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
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
  res.writeHead(200, { "Content-Type": TYPES[ext], "X-Content-Type-Options": "nosniff", "Cache-Control": rel.startsWith("admin/") ? "no-cache" : "public, max-age=3600" });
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
    if (p === "/llms.txt") {
      const s = c.site || {}, base = safeUrl(s.siteUrl).replace(/\/+$/, "") || ((isHttps(req) ? "https://" : "http://") + req.headers.host), L = k => base + "/en/" + (SLUG[k] || k);
      const axes = (c.axes || []).map(a => "- " + tr(a.title, "en") + ": " + (c.activities || []).filter(t => t.axis === a.id).map(t => tr(t.title, "en")).join(", ") + ".").join("\n");
      return send(res, 200, "# " + tr(s.name, "en") + " (" + tr(s.name, "ar") + ", " + tr(s.name, "fr") + ")\n\n> " + tr(c.about && c.about.intro, "en") + " " + tr(c.partners && c.partners.intro, "en") + "\n\n## Areas of work\n" + axes +
        "\n\n## Pages\n- [About](" + L("about") + ")\n- [What we do](" + L("activities") + ")\n- [From the field](" + L("projects") + ")\n- [" + tr(c.ramadan && c.ramadan.nav, "en") + "](" + L("ramadan") + "): " + tr(c.ramadan && c.ramadan.title, "en") + "\n- [Partners](" + L("partners") + ")\n- [Collaborate](" + L("donate") + ")\n- [FAQ](" + L("faq") + ")\n- [Contact](" + L("contact") + ")" +
        "\n\n## Contact\n" + [s.email, s.phone, tr(s.address, "en")].filter(Boolean).map(x => "- " + x).join("\n") + "\n\nAlso available in Arabic (" + base + "/ar/) and French (" + base + "/fr/).\n", { "Content-Type": "text/plain; charset=utf-8" });
    }
    if (p === "/favicon.ico") return serveStatic(req, res, "assets/img/favicon.ico") || send(res, 404, "Not found");
    if (p === "/robots.txt") return send(res, 200, "User-agent: *\nDisallow: /admin\nDisallow: /api/\n" + (safeUrl(c.site && c.site.siteUrl) ? "Sitemap: " + safeUrl(c.site.siteUrl).replace(/\/+$/, "") + "/sitemap.xml\n" : ""), { "Content-Type": "text/plain; charset=utf-8" });
    if (p === "/sitemap.xml") {
      const base = safeUrl(c.site && c.site.siteUrl).replace(/\/+$/, "") || ((isHttps(req) ? "https://" : "http://") + req.headers.host);
      return send(res, 200, '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + LANGS.flatMap(l => PAGES.concat(EXTRA).concat(projList(c).map(x => "projets/" + x.id)).map(pg => "<url><loc>" + esc(base + "/" + l + "/" + (SLUG[pg] || pg)) + "</loc></url>")).join("") + "</urlset>", { "Content-Type": "application/xml; charset=utf-8" });
    }
    const pj = /^\/(ar|fr|en)\/projets\/([a-z0-9-]{1,60})\/?$/.exec(p);
    if (pj) { const pr = projList(c).find(x => x.id === pj[2]); if (pr) { const L2 = pj[1], U2 = UI[L2]; return send(res, 200, layout(c, L2, "projets/" + pr.id, tr(pr.title, L2), projectPage(c, L2, U2, q => sec(L2, q), pr), String(tr(pr.text, L2)).split(/\n\s*\n/)[0]), { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=86400" }); } }
    const na = /^\/(ar|fr|en)\/news\/([a-z0-9-]{1,60})\/?$/.exec(p);
    if (na) { const html = render(c, na[1], "news/" + na[2], url.searchParams); if (html) return send(res, 200, html, { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=86400" }); }
    const m = /^\/(ar|fr|en)(?:\/([a-z]*))?\/?$/.exec(p);
    if (m) {
      const page = m[2] === "collaborer" ? "donate" : (m[2] || "");
      if (Object.prototype.hasOwnProperty.call(MOVED, page)) return send(res, 301, "", { Location: sec(m[1], MOVED[page]) });
      if (PAGES.includes(page) || EXTRA.includes(page)) return send(res, 200, render(c, m[1], page, url.searchParams), { "Cache-Control": url.search ? "no-store" : "public, max-age=0, s-maxage=60, stale-while-revalidate=86400" });
    }
    if (serveStatic(req, res, p.replace(/^\/+/, ""))) return;
    const lang = LANGS.find(l => p.startsWith("/" + l + "/")) || (c.site && c.site.defaultLang) || "ar";
    return send(res, 404, layout(c, lang, "", "404", pageHead("404", ({ ar: "الصفحة غير موجودة.", fr: "Cette page n'existe pas.", en: "This page does not exist." })[lang])));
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
