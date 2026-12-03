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

## Ajouter, modifier ou retirer un véhicule

Tout se passe dans `data/vehicules.json` :

- **Ajouter** : copier une entrée, changer `id` (forme `marque-modele-annee-couleur`, sans accents), remplir les champs, déposer les photos dans `images/vehicules/<id>/` et les lister dans `photos`.
- **Vendu** : passer `"publie": false` (l'annonce disparaît du site sans être supprimée).
- **Prix** : `"prix": 12990` (nombre, sans espace ni €). `null` affiche « Prix sur demande ».
- `type` : `"stock"` (achat-revente, badge « Garantie 6 mois ») ou `"depot-vente"` (badge rouge « Dépôt-vente »).
- `nouveaute: true` affiche le badge « Nouveauté ».
- `carrosserie` : `Citadine`, `Compacte`, `SUV` ou `Familiale` (utilisé par les filtres).
- `energie` : `Essence`, `Diesel`, `Hybride` ou `Électrique`. `boite` : `Manuelle` ou `Automatique`.
- Champs inconnus : laisser `null`, ils ne s'affichent pas.

Les véhicules sont triés du plus récent au plus ancien (`date_ajout`). L'accueil affiche les 6 derniers.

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

GitHub Pages, à chaque push sur `main`. Adresse provisoire : https://canacars.github.io/. Domaine final prévu : canacars-automobiles.fr (actuellement chez Tech3h) → fichier `CNAME` à ajouter le moment venu.

## À compléter

Les textes entre crochets `[...]` : téléphone, adresse du show-room, horaires, commission du dépôt-vente, délais, détail de la garantie, durée du mandat, capital, n° TVA, médiateur de la consommation.
