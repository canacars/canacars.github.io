# CANACARS · Site internet

Site de CANACARS (négociant VO, Villejuif) : stock de véhicules d'occasion, dépôt-vente et reprise.

Aucune dépendance, aucun build : HTML/CSS/JS pur, comme le site Dragée Paris. Se sert en local avec `python3 -m http.server`.

## Structure

```
index.html              Accueil (recherche rapide, derniers véhicules, dépôt-vente / reprise, estimation)
vehicules.html          Stock complet avec filtres et tri
vehicule.html?id=<id>   Fiche véhicule (générée depuis data/vehicules.json)
vendre.html             Dépôt-vente et reprise + formulaire de demande de dépôt-vente (lead par e-mail)
contact.html            Contact
mentions-legales.html   Mentions légales
confidentialite.html    Politique de confidentialité
404.html
style.css               Feuille de style unique (variables de couleurs en tête)
main.js                 Menu mobile, affichage du stock, filtres, fiche véhicule
forms.js                Envoi des formulaires via Formspree (IDs à renseigner en tête)
data/vehicules.json     LE STOCK : une entrée par véhicule
images/vehicules/<id>/  Photos de chaque véhicule (1.jpg = photo principale)
```

En-tête et pied de page sont identiques sur toutes les pages : une modification doit être répercutée sur chaque fichier HTML.

## Annonces : espace pro (Supabase)

Les annonces et les photos sont stockées dans Supabase (organisation « CANACARS », projet `canacars-site`, région Europe) :

- Espace pro : https://canacars.github.io/admin/ — connexion e-mail + mot de passe (comptes créés dans Supabase › Authentication › Users ; inscriptions publiques désactivées).
- Table `vehicules` (schéma et règles de sécurité : `outils/supabase.sql`). Lecture publique des seules annonces publiées ; écriture réservée aux comptes connectés.
- Photos : bucket public `photos`, une sous-dossier par annonce. Redimensionnées dans le navigateur (1 800 px, JPEG) avant envoi.
- `config.js` contient l'URL du projet et la clé publishable (publique par conception).
- Le site public lit Supabase ; si Supabase ne répond pas, il se rabat sur `data/vehicules.json` (sauvegarde statique).

## Formulaires (leads par e-mail)

Deux formulaires Formspree (compte canacars.contact@gmail.com, offre gratuite : 50 envois/mois au total), envoyés à canacars.contact@gmail.com :

| Clé dans `forms.js` | Où | Objet du mail |
|---|---|---|
| `estimation` (mppdvgkq) | `vendre.html` + bandeau de l'accueil | « Nouvelle demande de dépôt-vente – modèle » |
| `vehicule` (xppdvgbq) | fiche véhicule | « Demande d'essai – Marque Modèle année, km (réf.) » |

La page Contact n'a pas de formulaire : téléphone et lien e-mail. Tant que l'ID vaut `A_CONFIGURER`, le formulaire affiche un message invitant à appeler. Anti-spam : champ piège `_gotcha`.

Les pages sont générées par `outils/build_pages.py` (en-tête et pied de page communs) : `python3 outils/build_pages.py .`

## Sécurité

CSP stricte en `<meta>` sur chaque page : `script-src 'self'` → aucun `<script>` inline, toute logique JS va dans un fichier externe.

## Déploiement

GitHub Pages, à chaque push sur `main`. Domaine : https://canacars-automobiles.fr/ (fichier `CNAME`). Cocher « Enforce HTTPS » dans Settings › Pages dès que le certificat est émis.

Ne jamais modifier les pages HTML à la main : changer `outils/build_pages.py`, puis le relancer. Il génère aussi `sitemap.xml` et les pages locales de dépôt-vente (Paris, Val-de-Marne, Essonne). À chaque modification de `style.css`, `main.js`, `config.js` ou `forms.js`, augmenter le numéro de version correspondant en tête du script.

## Pages véhicules automatiques

`.github/workflows/voitures.yml` lance `outils/build_voitures.py` toutes les 30 minutes : une page par annonce publiée (`voitures/<id>.html`), photo de partage légère, liste du stock et `sitemap.xml`. Ne pas modifier `voitures/` à la main. Lancement manuel : onglet Actions › Pages véhicules › Run workflow. Une annonce plus récente que la dernière mise à jour reste accessible : la page 404 redirige vers `vehicule.html?id=…`.

## À compléter

- `config.js` : n° ORIAS (intermédiaire en crédit).
