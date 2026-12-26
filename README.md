# Association Al Jiwar — site web

Site en arabe (par défaut), français et anglais, avec un espace admin pour modifier les textes et les photos.
Aucune dépendance : il suffit de Node.js 18 ou plus.

## Ouvrir le site sur ce PC

```
node server.js
```

- Site : http://localhost:3000 (redirige vers /ar/ ; /fr/ et /en/ pour les autres langues)
- Admin : http://localhost:3000/admin — au premier lancement, un mot de passe est créé dans le fichier `.admin-password` (jamais envoyé sur GitHub).

## Pages

- `/fr/`, `/ar/`, `/en/` : tout sur une page (Ramadan, Notre histoire, Nos projets, Collaborer).
- `/fr/projets/<id>` : une page par projet, avec ses photos.
- `/fr/dossier` : le dossier partenaire, cinq pages A4 à imprimer ou à enregistrer en PDF, rempli avec les textes de l'admin.
- La partie Ramadan disparaît toute seule après la date de fin réglée dans l'admin.

Tout le contenu est dans `data/content.json` et se modifie depuis l'admin. Un champ vide n'apparaît pas sur le site.

## Fichiers

- `server.js` : adresses, admin, Google (sitemap, robots, llms.txt) ; `lib/pages.js` : le HTML des pages.
- `assets/css/main.css`, `assets/js/main.js`, `assets/fonts/` : apparence, d'après la charte graphique.
- `tools/images.py` : prépare les photos légères (webp) et les images de partage. À relancer après l'ajout de photos dans `assets/img/terrain` ; sans cela, le site affiche la photo d'origine.

## En ligne sur Vercel (admin qui enregistre dans GitHub)

1. Dépôt GitHub `association-aljiwar` contenant ce dossier.
2. Vercel › Add New › Project › importer ce dépôt (aucun réglage de build).
3. Vercel › Settings › Environment Variables :
   - `ADMIN_PASSWORD` : le mot de passe de l'admin en ligne ;
   - `GH_REPO` : `banga-collab/association-aljiwar` ;
   - `GH_TOKEN` : un jeton GitHub « fine-grained » avec accès à ce seul dépôt, permission **Contents : Read and write**.
4. Redéployer. Chaque « Enregistrer » dans l'admin crée un commit dans GitHub ; les textes sont à jour tout de suite, une nouvelle photo déclenche un redéploiement (1 minute environ).
