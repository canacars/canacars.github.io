#!/usr/bin/env python3
"""Génère les pages HTML statiques du site CANACARS (en-tête et pied de page communs)."""
import json, pathlib, re, sys

OUT = pathlib.Path(sys.argv[1])
PHONE = "06 95 96 76 86"
TEL = "tel:+33695967686"
WHATSAPP = "https://wa.me/33695967686"
EMAIL = "canacars.contact@gmail.com"
ADDRESS = "15 rue des Halles, 75001 Paris"
HOURS_WEEK = "10h – 12h et 14h – 18h"   # identiques à la fiche Google
SITE = "https://canacars-automobiles.fr/"
PARC = "Sur rendez-vous à Athis-Mons (91)"
DIFFUSION = "49 € pour 2 mois"
MAJ_LEGALE = "23 décembre 2026"
V_CSS, V_CONFIG, V_MAIN, V_FORMS = 36, 9, 38, 9   # à augmenter à chaque modification du fichier
COMMISSION = "990 € sous 25 000 €, 1 500 € au-delà"
DELAI_PAIEMENT = "virement instantané le jour de la vente"
DELAI_REPONSE = "24 h ouvrées"

CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://formspree.io https://*.supabase.co; "
       "form-action 'self' https://formspree.io; base-uri 'self'; object-src 'none'")

NAV = [("vehicules.html", "Nos véhicules"), ("vendre.html", "Dépôt-vente"), ("rachat-voiture.html", "Reprise"), ("garantie.html", "Garantie"), ("contact.html", "Contact")]


ORGANISATION = {
    "@context": "https://schema.org", "@type": "AutoDealer", "name": "CANACARS", "url": SITE,
    "image": SITE + "images/partage.jpg", "logo": SITE + "images/logo-canacars-noir.png", "telephone": "+33695967686", "email": EMAIL,
    "address": {"@type": "PostalAddress", "streetAddress": "15 rue des Halles", "postalCode": "75001",
                "addressLocality": "Paris", "addressCountry": "FR"},
    "areaServed": ["Paris", "Val-de-Marne", "Essonne"],
}


def head(name, title, desc):
    url = SITE + ("" if name == "index.html" else name)
    if name == "404.html":
        seo = '<meta name="robots" content="noindex">'
    else:
        # vehicule.html : l'adresse canonique dépend du véhicule, main.js l'ajoute
        seo = "" if name == "vehicule.html" else f'<link rel="canonical" href="{url}">\n'
        seo += f"""<meta property="og:type" content="website">
<meta property="og:site_name" content="CANACARS">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}images/partage.jpg">
<meta name="twitter:card" content="summary_large_image">"""
        if name == "index.html":
            seo += '\n<script type="application/ld+json">' + json.dumps(ORGANISATION, ensure_ascii=False) + "</script>"
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<title>{title}</title>
<meta name="description" content="{desc}">
{seo}
<meta name="theme-color" content="#0B0B0C">
<link rel="icon" href="images/icone-onglet.png?v=2" type="image/png">
<link rel="apple-touch-icon" href="images/icone.png?v=2">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600;700;800&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="style.css?v={V_CSS}">
</head>
<body class="apple">
<a class="skip-link" href="#contenu">Aller au contenu</a>
"""


def header(active):
    cur = ' aria-current="page"'
    links = "\n".join(
        '<a href="%s"%s>%s</a>' % (h, cur if (h == active) else "", t) for h, t in NAV)
    cta = '<a class="btn btn-red" href="estimation-voiture.html">Estimer mon véhicule</a>' if active != "index.html" else '<a class="btn btn-red" href="vehicules.html">Voir le stock</a>'
    return f"""<header class="site-header">
<div class="container header-inner">
<a class="logo" href="index.html" aria-label="CANACARS, accueil"><img class="logo-img" src="images/logo-canacars-noir.png?v=2" alt="CANACARS" width="436" height="39"></a>
<nav class="main-nav" id="main-nav" aria-label="Navigation principale">
{links}
</nav>
<div class="header-actions">
<a class="header-phone" href="{TEL}">{PHONE}</a>
{cta}
<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav" aria-label="Ouvrir le menu"><span></span></button>
</div>
</div>
</header>
<main id="contenu">
"""


FOOTER = f"""</main>
<footer class="site-footer">
<div class="container footer-top">
<div class="footer-col">
<a class="logo" href="index.html"><img class="logo-img" src="images/logo-canacars-noir.png?v=2" alt="CANACARS" width="436" height="39"></a>
<p>Véhicules d'occasion, dépôt-vente et reprise. Garantie 6 mois, carte grise et livraison.</p>
</div>
<div class="footer-col">
<span class="title">Contact</span>
<span>{PARC}</span>
<a href="{TEL}">{PHONE}</a>
<a href="mailto:{EMAIL}">{EMAIL}</a>
</div>
<nav class="footer-col" aria-label="Liens du site">
<span class="title">Liens</span>
<a href="vehicules.html">Nos véhicules</a>
<a href="vendre.html">Dépôt-vente et reprise</a>
<a href="garantie.html">Garantie et extensions</a>
<a href="contact.html">Contact</a>
<a href="estimation-voiture.html">Estimation gratuite</a>
<a href="rachat-voiture.html">Rachat de voiture</a>
<a href="depot-vente-voiture-paris.html">Dépôt-vente Paris</a>
<a href="depot-vente-voiture-val-de-marne.html">Dépôt-vente Val-de-Marne</a>
<a href="depot-vente-voiture-essonne.html">Dépôt-vente Essonne</a>
<a href="mentions-legales.html">Mentions légales</a>
<a href="confidentialite.html">Confidentialité</a>
</nav>
</div>
<div class="container footer-bottom">CANACARS SASU · SIREN 898 738 570 · Siège : 15 rue des Halles, 75001 Paris</div>
</footer>
<div class="call-bar"><a class="call-bar-tel" href="{TEL}">Appeler</a><a class="call-bar-main" href="estimation-voiture.html">Estimer mon véhicule</a></div>
<script src="config.js?v={V_CONFIG}"></script>
<script src="main.js?v={V_MAIN}"></script>
<script src="forms.js?v={V_FORMS}"></script>
</body>
</html>
"""

ICONE_CHAT = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.2 18.800L4 20z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.500 11h7M8.500 14h4.500" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
CONSENT = '<label class="check"><input type="checkbox" name="consentement" value="oui" required><span>J\'accepte que mes données soient utilisées pour traiter ma demande, conformément à la <a href="confidentialite.html">politique de confidentialité</a>.</span></label>'
HONEYPOT = '<input class="hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">'

pages = {}

# ---------------------------------------------------------------- ACCUEIL
pages["index.html"] = ("Voitures d'occasion et dépôt-vente, Paris, 94 et 91 – CANACARS",
"Véhicules d'occasion garantis 6 mois et dépôt-vente automobile, Paris, Val-de-Marne et Essonne. Estimation gratuite, reprise, carte grise et livraison.",
f"""<section class="cover">
<div class="cover-inner">
<a class="cover-rating" href="#avis"><span class="stars" aria-hidden="true">★★★★★</span> 4,9/5 · 96 avis Google</a>
<h1>Achetez ou vendez <span>votre voiture d'occasion</span></h1>
<p class="cover-lead">Des occasions sélectionnées et garanties 6 mois. Un dépôt-vente pour vendre la vôtre au juste prix.</p>
<div class="cover-actions">
<a class="btn-cover btn-cover-fill" href="vehicules.html">Acheter <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
<a class="btn-cover btn-cover-line" href="vendre.html">Vendre <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
</div>
</div>
<div class="cover-photo"><img src="images/hero.jpg" alt="Peugeot 5008 noir présenté par CANACARS" width="1228" height="924" fetchpriority="high"></div>
</section>

<section class="ap-section">
<div class="ap-wrap ap-wide">
<h2 class="ap-h2">Disponibles maintenant<br><span>Garantis 6 mois</span></h2>
<div class="cars-grid cars-grid-4" id="latest-cars" aria-live="polite"></div>
<p class="ap-center"><a class="ap-link" href="vehicules.html">Voir tous les véhicules ›</a></p>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap">
<h2 class="ap-h2">Acheter chez CANACARS<br><span>En toute confiance</span></h2>
<div class="ap-bento">
<div class="ap-tile ap-tile-dark ap-tile-wide"><p class="ap-tile-kicker">Garantie</p><p class="ap-tile-big">6 mois</p><p class="ap-tile-text">Sur nos véhicules de moins de 20 ans. Extension possible jusqu'à 5 ans.</p><a class="ap-link ap-link-white" href="garantie.html">Découvrir nos garanties ›</a></div>
<div class="ap-tile"><p class="ap-tile-kicker">Historique</p><p class="ap-tile-mid">Transparent</p><p class="ap-tile-text">Entretien, contrôle technique et kilométrage communiqués.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Carte grise</p><p class="ap-tile-mid">Faite pour vous</p><p class="ap-tile-text">Nous réalisons l'immatriculation à votre nom.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Reprise</p><p class="ap-tile-mid">Votre ancienne voiture</p><p class="ap-tile-text">Estimée gratuitement et déduite de votre achat.</p></div>
<div class="ap-tile ap-tile-red"><p class="ap-tile-kicker">Livraison</p><p class="ap-tile-mid">Possible chez vous</p><p class="ap-tile-text">Sur demande, tarif selon votre adresse.</p></div>
</div>
</div>
</section>

<section class="ap-section" id="avis">
<div class="ap-wrap ap-narrow ap-center">
<p class="ap-rating"><span class="stars" aria-hidden="true">★★★★★</span></p>
<h2 class="ap-h2" style="margin-bottom:20px">4,9 sur 5<br><span>96 avis Google</span></h2>
<p class="ap-lead" style="margin:0 auto 28px">Nos clients saluent un accueil disponible, des explications claires et un historique complet de chaque véhicule.</p>
</div>
<div class="ap-wrap ap-wide">
<div class="ap-reviews">
<figure class="ap-review"><p class="stars" aria-label="5 sur 5">★★★★★</p><blockquote>« Qualité du véhicule vendu, de l'accueil, du suivi du dossier. Tout a été transparent et professionnel. Je ne peux donc que recommander ce vendeur. »</blockquote><figcaption><strong>Bernard L.</strong><span>Avis Google · Novembre 2026</span></figcaption></figure>
<figure class="ap-review"><p class="stars" aria-label="5 sur 5">★★★★★</p><blockquote>« Service client au top et expertise très efficace avec tous les éléments nécessaires sur un véhicule et de son contrôle qualité et technique »</blockquote><figcaption><strong>Kénaël</strong><span>Avis Google · Novembre 2026</span></figcaption></figure>
<figure class="ap-review"><p class="stars" aria-label="5 sur 5">★★★★★</p><blockquote>« Super expérience, je recommande ! »</blockquote><figcaption><strong>Shaimaa S.</strong><span>Avis Google · Novembre 2026</span></figcaption></figure>
<figure class="ap-review"><p class="stars" aria-label="5 sur 5">★★★★★</p><blockquote>« Service au top, rapide et efficace, je recommande »</blockquote><figcaption><strong>Lorenzo</strong><span>Avis Google · Novembre 2026</span></figcaption></figure>
</div>
<div class="ap-ctas" style="margin-top:40px"><a class="ap-btn ap-btn-line" href="https://www.google.com/maps/place/?q=place_id:ChIJTcWQQ6Vv5kcRaFaNtY6rihQ" target="_blank" rel="noopener">Lire les avis sur Google</a></div>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap">
<h2 class="ap-h2">Vendre votre voiture<br><span>Deux solutions</span></h2>
<div class="ap-compare">
<div class="ap-card ap-card-dark">
<p class="ap-tile-kicker">Dépôt-vente</p>
<p class="ap-card-title">Le meilleur prix</p>
<dl><dt>Principe</dt><dd>Nous vendons votre véhicule pour vous, au prix du marché</dd><dt>Annonces, appels, visites</dt><dd>Gérés par CANACARS</dd><dt>Rémunération</dt><dd>{COMMISSION}, uniquement si vendu. Frais de diffusion : {DIFFUSION}</dd></dl>
<a class="ap-btn" href="vendre.html">Découvrir le dépôt-vente</a>
</div>
<div class="ap-card">
<p class="ap-tile-kicker">Reprise immédiate</p>
<p class="ap-card-title">Le plus rapide</p>
<dl><dt>Principe</dt><dd>Nous achetons directement votre voiture, même si vous n'en achetez pas une chez nous</dd><dt>Paiement</dt><dd>Virement instantané, le jour où vous nous la vendez</dd><dt>Annonces, appels, visites</dt><dd>Rien à gérer : l'acheteur, c'est nous</dd></dl>
<a class="ap-btn ap-btn-line" href="{TEL}">Nous appeler</a>
</div>
</div>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap ap-narrow">
<h2 class="ap-h2">Confiez-nous votre véhicule<br><span>Estimation gratuite</span></h2>
<form class="ap-form ap-form-inline" data-form="estimation" data-subject="Nouvelle demande de dépôt-vente" aria-label="Demande de dépôt-vente rapide">
<input type="hidden" name="_subject" value="Nouvelle demande de dépôt-vente">
<input type="hidden" name="origine" value="Page d'accueil">
{HONEYPOT}
<div class="ap-grid">
<label class="ap-field"><span>Marque et modèle</span><input type="text" name="modele" required autocomplete="off"></label>
<label class="ap-field"><span>Kilométrage</span><input type="text" name="kilometrage" inputmode="numeric" required></label>
<label class="ap-field"><span>Nom et prénom</span><input type="text" name="nom" required autocomplete="name"></label>
<label class="ap-field"><span>Téléphone</span><input type="tel" name="telephone" required autocomplete="tel"></label>
</div>
<button class="ap-btn ap-btn-block" type="submit">Être rappelé</button>
<p class="form-status"></p>
<p class="ap-note">Réponse sous {DELAI_REPONSE}, sans engagement. Vos données servent uniquement à traiter votre demande (<a href="confidentialite.html">confidentialité</a>).</p>
</form>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap ap-narrow ap-center">
<p class="ap-tile-big ap-red">25 ans</p>
<h2 class="ap-h2" style="margin-bottom:24px">D'expérience dans l'automobile</h2>
<p class="ap-lead" style="margin:0 auto 28px">CANACARS est une entreprise familiale fondée par Frédéric Canario. Chaque véhicule est choisi, contrôlé et présenté avec son historique, pour que vous achetiez ou vendiez en confiance.</p>
<a class="ap-link" href="contact.html">Prendre rendez-vous ›</a>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap ap-narrow ap-faq">
<h2 class="ap-h2">Questions fréquentes</h2>
<details><summary>Que couvre la garantie 6 mois ?</summary><p>Elle concerne nos véhicules de moins de 20 ans. C'est une garantie assurée par notre organisme partenaire, qui s'ajoute à la garantie légale de conformité pour les véhicules de notre stock. Une extension jusqu'à 5 ans est possible en option : davantage de pièces couvertes et un plafond de prise en charge plus élevé. Pièces couvertes, plafonds et conditions sont détaillés sur la page <a href="garantie.html">Garantie</a>.</p></details>
<details><summary>Dépôt-vente ou reprise : que choisir ?</summary><p>Le dépôt-vente vous rapporte généralement plus, la reprise est immédiate. Nous vous présentons les deux options lors de l'estimation.</p></details>
<details><summary>Combien de temps dure le mandat de dépôt-vente ?</summary><p>2 mois, renouvelable si le véhicule n'est pas vendu. Vous pouvez reprendre votre véhicule à tout moment : seuls les frais de diffusion (49 €) restent dus.</p></details>
<details><summary>Livrez-vous le véhicule ?</summary><p>La livraison est possible sur demande. Indiquez-nous votre adresse : nous vous communiquons la faisabilité et le tarif avant tout engagement.</p></details>
</div>
</section>
""")
# ---------------------------------------------------------------- STOCK
pages["vehicules.html"] = ("Nos véhicules d'occasion, Paris, 94 et 91 – CANACARS",
"Tous les véhicules d'occasion disponibles chez CANACARS : citadines, compactes, SUV et familiales, garantis 6 mois.",
"""<section class="ap-page-head">
<h1>Nos véhicules</h1>
<p><span data-count>…</span> véhicules disponibles, visibles sur rendez-vous. Garantie 6 mois, carte grise et livraison.</p>
</section>
<div class="container stock-layout">
<button class="filters-toggle" type="button" aria-expanded="false" aria-controls="filters">Filtrer les véhicules</button>
<form class="filters" id="filters" aria-label="Filtres">
<label class="field">Marque<select name="marque"><option value="">Toutes les marques</option></select></label>
<fieldset><legend>Budget</legend>
<div class="row"><label class="field">Min<input type="text" name="prixmin" inputmode="numeric" placeholder="5 000 €"></label><label class="field">Max<input type="text" name="prixmax" inputmode="numeric" placeholder="20 000 €"></label></div>
</fieldset>
<label class="field">Kilométrage max<select name="kmmax"><option value="">Indifférent</option><option value="50000">50 000 km</option><option value="100000">100 000 km</option><option value="150000">150 000 km</option></select></label>
<fieldset><legend>Carrosserie</legend>
<button class="chip" type="button" data-body="Citadine" aria-pressed="false">Citadine</button>
<button class="chip" type="button" data-body="Compacte" aria-pressed="false">Compacte</button>
<button class="chip" type="button" data-body="SUV" aria-pressed="false">SUV</button>
<button class="chip" type="button" data-body="Familiale" aria-pressed="false">Familiale</button>
</fieldset>
<fieldset><legend>Énergie</legend>
<label class="check"><input type="checkbox" name="energie" value="Essence">Essence</label>
<label class="check"><input type="checkbox" name="energie" value="Diesel">Diesel</label>
<label class="check"><input type="checkbox" name="energie" value="Hybride">Hybride</label>
<label class="check"><input type="checkbox" name="energie" value="Électrique">Électrique</label>
</fieldset>
<fieldset><legend>Boîte</legend>
<label class="check"><input type="checkbox" name="boite" value="Manuelle">Manuelle</label>
<label class="check"><input type="checkbox" name="boite" value="Automatique">Automatique</label>
</fieldset>
<fieldset><legend>Type</legend>
<label class="check"><input type="checkbox" name="type" value="stock">Stock CANACARS</label>
<label class="check"><input type="checkbox" name="type" value="depot-vente">Dépôt-vente</label>
</fieldset>
<button class="btn btn-red filters-close" type="button">Voir les résultats</button>
<button class="btn btn-outline" type="reset">Réinitialiser les filtres</button>
</form>
<div class="results">
<div class="results-bar">
<span><strong data-count>…</strong> résultats</span>
<label>Trier par <select id="sort"><option value="recent">Plus récents</option><option value="prix-asc">Prix croissant</option><option value="prix-desc">Prix décroissant</option><option value="km">Kilométrage</option></select></label>
</div>
<div class="cars-grid" id="stock-grid" aria-live="polite"></div>
</div>
</div>
""")

# ---------------------------------------------------------------- FICHE
pages["vehicule.html"] = ("Véhicule d'occasion – CANACARS",
"Fiche détaillée du véhicule : caractéristiques, historique, équipements. Garantie 6 mois, essai sur rendez-vous à Athis-Mons (91).",
f"""<div class="container" id="product">
<nav class="breadcrumb" aria-label="Fil d'Ariane"><a href="index.html">Accueil</a> / <a href="vehicules.html">Nos véhicules</a> / <span data-p="crumb">…</span></nav>
<div class="f-top">
<div class="f-left">
<div class="gallery">
<div class="gallery-main"><div data-p="photo" class="gallery-photo"></div>
<button class="gallery-nav prev" type="button" aria-label="Photo précédente">‹</button>
<button class="gallery-nav next" type="button" aria-label="Photo suivante">›</button>
<button class="gallery-open" type="button"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span class="gallery-count">Voir la galerie</span></button></div>
<div class="f-strip"><button class="f-strip-nav prev" type="button" aria-label="Miniatures précédentes">‹</button><div class="thumbs"></div><button class="f-strip-nav next" type="button" aria-label="Miniatures suivantes">›</button></div>
</div>
<ul class="buy-perks f-perks"><li data-p="garantie"><a href="garantie.html">Garantie 6 mois</a><span class="perk-sub">Extension possible jusqu'à 5 ans</span></li><li>Carte grise<span class="perk-sub">Réalisée par nos soins</span></li><li><a href="vendre.html#reprise">Reprise de votre véhicule</a><span class="perk-sub">Estimation gratuite</span></li><li>Livraison<span class="perk-sub">Possible, nous consulter</span></li></ul>
</div>
<div class="f-info">
<p class="p-brand" data-p="brand"></p>
<h1 class="p-title"><span data-p="title">…</span> <span class="p-version" data-p="version"></span></h1>
<div class="f-price"><span class="price-big" data-p="price"></span><a class="btn btn-pill btn-black f-try" href="#demande">Demander un essai</a></div>
<p class="p-fees">Hors frais de mise à la route et coût de la carte grise.</p>
<a class="fin-link" href="#financement" hidden>Financement possible · <u>simuler ma mensualité</u></a>
<div class="status-row"><span class="status-pill">Disponible</span><span class="critair-badge" data-p="critair" hidden><span class="critair-dot" aria-hidden="true"></span><span class="critair-txt"></span></span></div>
<div class="f-specs" data-p="specs"></div>
<p class="f-line">Carte grise : <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/R39696" target="_blank" rel="noopener">simuler le prix</a><span class="f-place">Visible sur rendez-vous à Athis-Mons (91)</span></p>
<div class="highlights" data-p="highlights" hidden><span class="label-caps">Points forts</span><ul></ul></div>
<div class="f-accs">
<section><details class="f-acc"><summary><svg class="f-ico" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 4h8l8 8-8 8-8-8zM8 8h.01" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Équipements</span></summary><div class="f-body"><ul class="f-equip" data-p="equip"></ul></div></details></section>
<section><details class="f-acc"><summary><svg class="f-ico" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Description</span></summary><div class="f-body"><p class="desc-text" data-p="desc"></p></div></details></section>
<section><details class="f-acc"><summary><svg class="f-ico" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.800M4 4v4h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Historique</span></summary><div class="f-body"><div class="history-grid" data-p="history"></div></div></details></section>
<section class="def-section" hidden><details class="f-acc"><summary><svg class="f-ico" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M11 4.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM16 16l4.500 4.500" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Défauts du véhicule</span></summary><div class="f-body"><div class="def-box" data-p="defauts" hidden>
<div class="def-text"><p class="def-title">Transparence</p><p class="def-sub">Nous photographions chaque défaut : vous savez exactement ce que vous achetez.</p></div>
<div class="def-strip"></div>
<button class="def-btn" type="button"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span>Voir les défauts</span></button>
</div></div></details></section>
<section class="fin-section" id="financement" hidden><details class="f-acc"><summary><svg class="f-ico" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 7h18v11H3zM3 11h18M7 15h3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Financement</span></summary><div class="f-body"><div class="fin-box">
<div class="fin-inputs">
<label class="fin-field">Apport<span class="fin-apport-row"><input type="range" class="fin-range" min="0" step="100"><span class="fin-apport-val"></span></span></label>
<div class="fin-field">Durée<div class="fin-durees" role="radiogroup" aria-label="Durée du crédit"></div></div>
<label class="fin-check"><input type="checkbox" class="fin-ass"> Inclure l'assurance décès-invalidité (facultative)</label>
</div>
<div class="fin-result">
<span class="label-caps">Votre mensualité</span>
<span class="fin-mens"></span>
<span class="fin-taeg"></span>
<dl class="fin-detail"></dl>
<button class="btn btn-pill btn-red fin-cta" type="button">Demander ce financement</button>
</div>
</div>
<p class="fin-legal"></p>
<p class="fin-warn">Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager.</p></div></details></section>
<details class="f-acc f-cta" id="interesse"><summary><span>Ce véhicule m'intéresse</span></summary>
<form class="form-card dark" id="demande" data-form="vehicule" data-subject="Demande d'essai" aria-label="Demande d'essai sur ce véhicule">
<p style="font-size:14px;color:var(--grey-on-dark)">Laissez vos coordonnées : nous vous rappelons pour organiser un essai.</p>
<input type="hidden" name="_subject" value="Demande d'essai">
<input type="hidden" name="vehicule" value="">
{HONEYPOT}
<label class="field">Nom et prénom *<input type="text" name="nom" required autocomplete="name"></label>
<label class="field">Téléphone *<input type="tel" name="telephone" required autocomplete="tel"></label>
<label class="field">E-mail *<input type="email" name="email" required autocomplete="email"></label>
<label class="field">Disponibilités (facultatif)<input type="text" name="disponibilites" placeholder="Ex. samedi matin"></label>
<label class="field">Message (facultatif)<textarea name="message" rows="3" placeholder="Reprise de votre véhicule, questions…"></textarea></label>
{CONSENT}
<button class="btn btn-red btn-block" type="submit">Demander un essai</button>
<p class="form-status"></p>
<p style="font-size:13px;color:var(--grey-on-dark)">Ou appelez-nous : {PHONE} · <a data-p="mailto" href="mailto:{EMAIL}" style="color:#fff">écrire un e-mail</a></p>
</form>
</details>
</div>
<div class="f-contact">
<a class="btn btn-pill btn-wa" data-whatsapp href="{WHATSAPP}" target="_blank" rel="noopener">{ICONE_CHAT}WhatsApp</a>
<a class="btn btn-pill btn-outline" href="{TEL}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6.6 3.5h3l1.5 4-2 1.3a11 11 0 0 0 6 6l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>{PHONE}</a>
</div>
<p class="f-foot"><a class="p-rating" href="https://www.google.com/maps/place/?q=place_id:ChIJTcWQQ6Vv5kcRaFaNtY6rihQ" target="_blank" rel="noopener"><span class="stars" aria-hidden="true">★★★★★</span> 4,9/5 · 96 avis Google</a><span class="p-ref" data-p="ref"></span></p>
</div>
</div>
</div>
<section class="similar-band"><div class="container"><h2 class="light-title">Ces véhicules pourraient vous intéresser</h2><div class="cars-grid cars-grid-4" id="similar-cars"></div></div></section>
<section class="section"><div class="container faq">
<h2 class="light-title">Questions fréquentes</h2>
<details><summary data-p="faq-dispo">Ce véhicule est-il toujours disponible ?</summary><p>Oui, tant que l'annonce est en ligne : elle est retirée dès la vente. Appelez-nous au {PHONE} ou demandez un essai ci-dessus pour le réserver.</p></details>
<details><summary>Puis-je l'essayer avant d'acheter ?</summary><p>Oui, sur rendez-vous à Athis-Mons (91). Prévoyez votre permis de conduire.</p></details>
<details><summary>Quelle garantie est proposée ?</summary><p>Nos véhicules de moins de 20 ans bénéficient d'une garantie de 6 mois. Une extension jusqu'à 5 ans est possible en option : davantage de pièces couvertes et un plafond de prise en charge plus élevé. <a href="garantie.html">Comparer les garanties</a></p></details>
<details><summary>Reprenez-vous mon véhicule actuel ?</summary><p>Oui. Nous l'estimons gratuitement et déduisons la reprise du prix d'achat. Vous pouvez aussi nous le confier en dépôt-vente.</p></details>
<details><summary>Vous occupez-vous de la carte grise et de la livraison ?</summary><p>Oui, nous réalisons la carte grise à votre nom. La livraison est possible sur demande, tarif selon votre adresse.</p></details>
</div></section>
<div class="lightbox" id="lightbox" hidden role="dialog" aria-modal="true" aria-label="Galerie photos">
<button class="lb-close" type="button" aria-label="Fermer">×</button>
<button class="lb-nav prev" type="button" aria-label="Photo précédente">‹</button>
<figure class="lb-figure"><img alt=""><figcaption class="lb-caption" hidden></figcaption></figure>
<button class="lb-nav next" type="button" aria-label="Photo suivante">›</button>
<span class="lb-count"></span>
</div>
""")

# ---------------------------------------------------------------- VENDRE
pages["vendre.html"] = ("Dépôt-vente voiture et reprise, Paris, 94 et 91 – CANACARS",
"Vendez votre voiture au juste prix : dépôt-vente ou reprise immédiate, Paris, Val-de-Marne et Essonne. Estimation gratuite et sans engagement.",
f"""<div>

<section class="ap-hero">
<p class="ap-eyebrow">Dépôt-vente</p>
<h1>Vendez votre voiture<br><span>Sans vous en occuper</span></h1>
<p class="ap-lead">Nous estimons, préparons, diffusons et vendons votre véhicule au juste prix. Vous n'avez plus qu'à recevoir le paiement.</p>
<div class="ap-ctas"><a class="ap-btn" href="#estimation">Demander une estimation</a><a class="ap-link" href="#etapes">Comment ça marche ›</a></div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap">
<h2 class="ap-h2">Tout est pris en charge<br><span>Vraiment tout</span></h2>
<div class="ap-bento">
<div class="ap-tile ap-tile-dark ap-tile-wide"><p class="ap-tile-kicker">Estimation</p><p class="ap-tile-big">Gratuite</p><p class="ap-tile-text">Prix fixé ensemble, selon le marché actuel, l'historique et l'état du véhicule. Sans engagement.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Diffusion</p><p class="ap-tile-mid">La Centrale et notre site</p><p class="ap-tile-text">Photos soignées, annonce rédigée par nos soins.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Acheteurs</p><p class="ap-tile-mid">Appels, visites, essais</p><p class="ap-tile-text">Nous gérons tout, sur rendez-vous.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Démarches</p><p class="ap-tile-mid">Carte grise et cession</p><p class="ap-tile-text">Les papiers sont faits pour vous.</p></div>
<div class="ap-tile ap-tile-red"><p class="ap-tile-kicker">Rémunération</p><p class="ap-tile-mid">Uniquement si vendu</p><p class="ap-tile-text">Commission de {COMMISSION}. Pas de vente, pas de commission. Frais de diffusion : {DIFFUSION}.</p></div>
</div>
</div>
</section>

<section class="ap-section" id="etapes">
<div class="ap-wrap">
<h2 class="ap-h2">Quatre étapes<br><span>Un seul interlocuteur</span></h2>
<ol class="ap-steps">
<li><span>1</span><h3>Estimation</h3><p>Vous nous décrivez votre véhicule. Nous vous proposons un prix de vente réaliste.</p></li>
<li><span>2</span><h3>Mandat</h3><p>Signature du mandat, préparation, photos et dépôt du véhicule.</p></li>
<li><span>3</span><h3>Vente</h3><p>Annonces, appels, visites et essais : nous nous occupons de tout.</p></li>
<li><span>4</span><h3>Paiement</h3><p>Le jour de la vente, vous recevez le prix convenu par virement instantané.</p></li>
</ol>
</div>
</section>

<section class="ap-section ap-grey" id="comparatif">
<div class="ap-wrap">
<h2 class="ap-h2" id="reprise">Dépôt-vente ou reprise ?<br><span>À vous de choisir</span></h2>
<div class="ap-compare">
<div class="ap-card ap-card-dark">
<p class="ap-tile-kicker">Dépôt-vente</p>
<p class="ap-card-title">Le meilleur prix</p>
<dl><dt>Prix obtenu</dt><dd>Proche du prix du marché</dd><dt>Délai</dt><dd>Le temps de trouver un acheteur</dd><dt>Annonces, appels, visites</dt><dd>Gérés par CANACARS</dd><dt>Idéal si</dt><dd>Vous n'êtes pas pressé</dd></dl>
<a class="ap-btn" href="#estimation">Demander une estimation</a>
</div>
<div class="ap-card">
<p class="ap-tile-kicker">Reprise immédiate</p>
<p class="ap-card-title">Le plus rapide</p>
<dl><dt>Prix obtenu</dt><dd>Plus bas qu'en dépôt-vente, mais payé tout de suite</dd><dt>Délai</dt><dd>Virement instantané, le jour où vous nous vendez votre voiture</dd><dt>Annonces, appels, visites</dt><dd>Rien à gérer : l'acheteur, c'est nous</dd><dt>Idéal si</dt><dd>Vous voulez vendre vite</dd></dl>
<a class="ap-btn ap-btn-line" href="{TEL}">Nous appeler</a>
</div>
</div>
</div>
</section>

<section class="ap-section" id="estimation">
<div class="ap-wrap ap-narrow">
<h2 class="ap-h2">Demande d'estimation<br><span>Réponse sous {DELAI_REPONSE}</span></h2>
<form class="ap-form" data-form="estimation" data-subject="Nouvelle demande de dépôt-vente" aria-label="Demande de dépôt-vente">
<input type="hidden" name="_subject" value="Nouvelle demande de dépôt-vente">
<input type="hidden" name="origine" value="Page Vendre">
{HONEYPOT}
<p class="ap-form-group">Votre véhicule</p>
<div class="ap-grid">
<label class="ap-field"><span>Marque et modèle</span><input type="text" name="modele" required placeholder="Peugeot 208"></label>
<label class="ap-field"><span>Finition</span><input type="text" name="finition" placeholder="Allure, GT Line…"></label>
<label class="ap-field"><span>Année</span><input type="text" name="annee" inputmode="numeric"></label>
<label class="ap-field"><span>Kilométrage</span><input type="text" name="kilometrage" inputmode="numeric" required></label>
<label class="ap-field" style="grid-column:1/-1"><span>Immatriculation</span><input type="text" name="plaque" placeholder="AB-123-CD" autocomplete="off"></label>
</div>
<p class="ap-form-group">Vos coordonnées</p>
<div class="ap-grid">
<label class="ap-field"><span>Nom et prénom</span><input type="text" name="nom" required autocomplete="name"></label>
<label class="ap-field"><span>Téléphone</span><input type="tel" name="telephone" required autocomplete="tel"></label>
<label class="ap-field"><span>E-mail</span><input type="email" name="email" autocomplete="email"></label>
<label class="ap-field"><span>Prix souhaité (facultatif)</span><input type="text" name="prix_souhaite" inputmode="numeric"></label>
</div>
<label class="ap-field"><span>Message : état, options, entretien…</span><textarea name="message" rows="4"></textarea></label>
<div class="ap-field">
<span>Photos du véhicule (facultatif)</span>
<label class="ap-drop" data-photo-drop>
<input type="file" accept="image/*" multiple hidden>
<span class="ap-drop-ico" aria-hidden="true">+</span>
<span class="ap-drop-txt"><strong>Ajoutez vos photos</strong> en les glissant ici ou en cliquant. Jusqu'à 10 photos : extérieur, intérieur, compteur, défauts éventuels.</span>
</label>
<div class="ap-drop-list" data-photo-list></div>
</div>
{CONSENT}
<button class="ap-btn ap-btn-block" type="submit">Envoyer ma demande</button>
<p class="form-status"></p>
<p class="ap-note">À prévoir pour le dépôt : carte grise, contrôle technique de moins de 6 mois, carnet d'entretien et factures, pièce d'identité, double des clés.</p>
</form>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap ap-narrow ap-faq">
<h2 class="ap-h2">Questions fréquentes</h2>
<details><summary>Combien coûte le dépôt-vente ?</summary><p>Notre commission est de 990 € pour un prix de vente inférieur à 25 000 €, et de 1 500 € au-delà. Elle n'est due qu'en cas de vente. Les frais de diffusion de l'annonce s'élèvent à {DIFFUSION}.</p></details>
<details><summary>Combien de temps dure le mandat ?</summary><p>Le mandat est signé pour 2 mois, renouvelable si le véhicule n'est pas vendu.</p></details>
<details><summary>Qui assure le véhicule pendant le dépôt ?</summary><p>Vous conservez votre assurance jusqu'à la vente. Nous gardons le véhicule pendant toute la durée du dépôt.</p></details>
<details><summary>Puis-je reprendre mon véhicule en cours de mandat ?</summary><p>Oui, à tout moment. Seuls les frais de diffusion de l'annonce, 49 € pour 2 mois, restent à votre charge.</p></details>
<details><summary>Quand suis-je payé ?</summary><p>Le jour même de la vente, par virement instantané.</p></details>
<details><summary>La reprise est-elle possible sans acheter chez vous ?</summary><p>Oui, nous rachetons votre véhicule avec ou sans achat chez CANACARS.</p></details>
</div>
</section>

</div>
""")

# ---------------------------------------------------------------- CONTACT
pages["contact.html"] = ("Contact – CANACARS",
"Contactez CANACARS par téléphone ou par e-mail. Accueil sur rendez-vous à Athis-Mons (91). Essai, reprise, dépôt-vente.",
f"""<section class="ap-page-head">
<h1>Contact</h1>
<p>Une question, un essai, une estimation : nous vous répondons rapidement.</p>
</section>
<section class="ap-section ap-section-top0">
<div class="ap-wrap">
<div class="ap-bento ap-bento-3">
<div class="ap-tile"><p class="ap-tile-kicker">Acheter</p><p class="ap-tile-mid">Un véhicule vous intéresse</p><p class="ap-tile-text">Essai, disponibilité, reprise : appelez-nous.</p><a class="ap-link" href="{TEL}">Appeler le {PHONE} ›</a></div>
<div class="ap-tile ap-tile-red"><p class="ap-tile-kicker">Vendre</p><p class="ap-tile-mid">Confier votre véhicule</p><p class="ap-tile-text">Dépôt-vente : estimation gratuite en quelques minutes.</p><a class="ap-link ap-link-white" href="vendre.html#estimation">Demander une estimation ›</a></div>
<div class="ap-tile"><p class="ap-tile-kicker">Autre</p><p class="ap-tile-mid">Une autre question</p><p class="ap-tile-text">Écrivez-nous, nous répondons rapidement.</p><a class="ap-link" href="mailto:{EMAIL}">Envoyer un e-mail ›</a></div>
</div>
<div class="ap-card ap-card-dark ap-contact" id="coordonnees">
<div><p class="ap-tile-kicker">Téléphone</p><p class="ap-card-title"><a href="{TEL}" style="color:inherit;text-decoration:none">{PHONE}</a></p></div>
<div class="ap-contact-grid">
<div><p class="ap-tile-kicker">E-mail</p><p><a href="mailto:{EMAIL}">{EMAIL}</a></p></div>
<div><p class="ap-tile-kicker">Où voir les véhicules</p><p>{PARC}<br>L'adresse exacte vous est communiquée à la confirmation.<br><span class="ap-dim">Siège social : {ADDRESS} (pas de véhicules sur place)</span></p></div>
<div><p class="ap-tile-kicker">Horaires</p><p>Lundi – samedi : {HOURS_WEEK}<br><span class="ap-dim">Dimanche : Fermé</span></p></div>
</div>
</div>
</div>
</section>
""")
# ---------------------------------------------------------------- LÉGAL
pages["mentions-legales.html"] = ("Mentions légales – CANACARS", "Mentions légales du site CANACARS.",
f"""<div class="legal">
<div><h1>Mentions légales</h1><p class="muted" style="margin-top:8px">Dernière mise à jour : {MAJ_LEGALE}</p></div>
<section><h2>Éditeur du site</h2><p>CANACARS, société par actions simplifiée unipersonnelle (SASU) au capital de 5 000 €<br>Siège social : 15 rue des Halles, 75001 Paris<br>SIREN 898 738 570 – RCS Paris<br>N° TVA intracommunautaire : FR36898738570<br>Téléphone : {PHONE} – E-mail : {EMAIL}</p></section>
<section><h2>Directeur de la publication</h2><p>Frédéric Canario, en qualité de représentant légal de CANACARS.</p></section>
<section><h2>Hébergement</h2><p>Site hébergé par GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.<br>Formulaires traités par Formspree, Inc. (formspree.io), États-Unis.</p></section>
<section><h2>Annonces et prix</h2><p>Les annonces sont publiées à titre informatif et sous réserve de disponibilité. Les prix sont indiqués toutes taxes comprises, hors frais de mise à la route et hors coût de la carte grise, sauf mention contraire. Seul le bon de commande signé fait foi. Les photos sont non contractuelles.</p></section>
<section><h2>Médiation de la consommation</h2><p>Conformément aux articles L.612-1 et suivants du Code de la consommation, le client peut recourir gratuitement au médiateur de la consommation dont relève CANACARS, après une réclamation écrite restée sans solution :<br>Médiateur de Mobilians, 43 bis route de Vaugirard, CS 80016, 92197 Meudon Cedex<br>mediateur@mediateur-mobilians.fr – <a href="https://www.mediateur-mobilians.fr" target="_blank" rel="noopener">www.mediateur-mobilians.fr</a></p></section>
<section><h2>Propriété intellectuelle</h2><p>L'ensemble des contenus du site (textes, photos, logo, mise en page) est la propriété de CANACARS, sauf mention contraire. Toute reproduction sans autorisation écrite est interdite.</p></section>
<section><h2>Données personnelles</h2><p>Le traitement des données collectées via les formulaires est décrit dans notre <a href="confidentialite.html">politique de confidentialité</a>.</p></section>
</div>
""")

pages["confidentialite.html"] = ("Politique de confidentialité – CANACARS", "Politique de confidentialité et traitement des données personnelles du site CANACARS.",
f"""<div class="legal">
<div><h1>Politique de confidentialité</h1><p class="muted" style="margin-top:8px">Dernière mise à jour : {MAJ_LEGALE}</p></div>
<section><h2>Responsable du traitement</h2><p>CANACARS, SASU, 15 rue des Halles, 75001 Paris, SIREN 898 738 570. Contact : {EMAIL}.</p></section>
<section><h2>Données collectées</h2><p>Via les formulaires de demande de dépôt-vente et de demande d'essai : nom, prénom, téléphone, e-mail, informations sur votre véhicule (plaque, modèle, année, kilométrage) les photos que vous joignez et le contenu de votre message.</p></section>
<section><h2>Finalités et base légale</h2><ul><li>Répondre à vos demandes et établir une estimation : mesures précontractuelles prises à votre demande.</li><li>Gérer la vente, le dépôt-vente ou la reprise : exécution du contrat.</li><li>Respecter nos obligations comptables et réglementaires : obligation légale.</li></ul></section>
<section><h2>Durée de conservation</h2><p>Demandes sans suite : 3 ans à compter du dernier contact. Clients : durée de la relation commerciale, puis durées légales de conservation (10 ans pour les pièces comptables).</p></section>
<section><h2>Destinataires et hébergement</h2><p>Vos données sont destinées à CANACARS et, si nécessaire, à ses prestataires techniques : GitHub, Inc. (hébergement du site) et Formspree, Inc. (transmission des formulaires par e-mail), situés aux États-Unis, ainsi que Supabase (stockage des annonces et des photos envoyées, hébergement en Europe). Les transferts hors Union européenne sont encadrés par les mécanismes prévus aux articles 44 et suivants du RGPD. Si vous nous écrivez sur WhatsApp, vos échanges transitent par ce service, selon ses propres conditions. Vos données ne sont jamais vendues.</p></section>
<section><h2>Vos droits</h2><p>Vous disposez d'un droit d'accès, de rectification, d'effacement, d'opposition, de limitation et de portabilité de vos données. Pour les exercer : {EMAIL}. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).</p></section>
<section><h2>Cookies</h2><p>Le site n'utilise ni outil de mesure d'audience ni cookie publicitaire. Seules des ressources techniques nécessaires à son fonctionnement sont chargées (polices Google Fonts).</p></section>
</div>
""")

pages["404.html"] = ("Page introuvable – CANACARS", "Page introuvable.",
"""<section class="ap-hero" style="padding:160px 24px">
<p class="ap-eyebrow">Erreur 404</p>
<h1>Page introuvable<br><span>Le véhicule a peut-être été vendu</span></h1>
<div class="ap-ctas"><a class="ap-btn" href="vehicules.html">Voir nos véhicules</a><a class="ap-link" href="index.html">Retour à l'accueil ›</a></div>
</section>
""")

# ---------------------------------------------------------------- GARANTIE
# Sources : conditions particulières « Easy » (Label Garantie) et fiches Cirano Orange SV (02/2026),
# Turquoise et Bleue (06/2026). Mettre à jour ici si les fiches changent.
def formule(cle, nom, statut, accroche, plafond, plafond_note, duree, titre, pieces, bouton):
    items = "\n".join(f"<li>{x}</li>" for x in pieces)
    return f"""<article class="gar-card gar-{cle}">
<p class="gar-status">{statut}</p>
<h3>{nom}</h3>
<p class="gar-pitch">{accroche}</p>
<p class="gar-cap"><span>Prise en charge jusqu'à</span><strong>{plafond}</strong><span>{plafond_note}</span></p>
<p class="gar-time">{duree}</p>
<p class="gar-list-title">{titre}</p>
<ul>
{items}
</ul>
{bouton}
</article>"""


DEVIS = '<a class="ap-btn ap-btn-line" href="#devis">Demander le tarif</a>'
ORGANES = ["Moteur et volant moteur", "Boîte de vitesses", "Pont", "Turbo", "Alimentation", "Direction", "Transmission", "Freinage",
           "Refroidissement", "Circuit électrique et électronique", "Climatisation", "Airbags et sécurité"]
FORMULES = "\n".join([
    formule("basic", "Basic", '<span style="color:#fff;font-weight:600">Incluse avec votre véhicule</span>', "L'essentiel de la mécanique, dès le départ.", "3 000 €", "TTC par intervention", "6 mois",
            "Pièces couvertes", ["Moteur : pièces internes lubrifiées, culasse", "Boîte de vitesses : pièces internes", "Pont : pièces internes", "Turbocompresseur",
             "Pompe à eau, sonde de température", "Alternateur et démarreur", "Maître-cylindre de freins"], '<a class="ap-btn" href="vehicules.html">Voir nos véhicules</a>'),
    formule("orange", "Orange", "Extension", "La couverture flexible, qui suit le kilométrage.", "7 000 €", "TTC par dommage", "De 6 mois à 5 ans",
            "Selon le kilométrage au jour de la panne", ["<b>Moins de 50 000 km</b> Toutes les pièces, hors exclusions", "<b>Moins de 100 000 km</b> Mêmes organes que la Turquoise",
             "<b>Moins de 150 000 km</b> Moteur, boîte, pont, turbo, direction, refroidissement, alimentation, alternateur, démarreur",
             "<b>Au-delà</b> Pièces internes du moteur, de la boîte et du pont"], DEVIS),
    formule("turquoise", "Turquoise", "Extension", "La couverture complète, organe par organe.", "8 000 €", "TTC par dommage", "De 6 mois à 5 ans",
            "Organes couverts", ORGANES, DEVIS),
    formule("bleue", "Bleue", "Extension", "La plus étendue, de type constructeur.", "10 000 €", "TTC par dommage", "De 6 mois à 5 ans",
            "Toutes les pièces, hors exclusions", ["Tous les organes de la Turquoise", "Injecteurs, FAP et système AdBlue", "Calculateurs, capteurs et sondes", "Écran, GPS et autoradio, jusqu'à 3 000 €",
             "Combiné de bord", "Régulateur et limiteur de vitesse", "Courroie de distribution"], DEVIS),
])

pages["garantie.html"] = ("Garantie voiture d'occasion 6 mois et extensions jusqu'à 5 ans – CANACARS",
"Garantie 6 mois incluse et trois extensions au choix, jusqu'à 5 ans et 10 000 € par dommage. Comparez les pièces couvertes, les plafonds et les conditions.",
f"""<section class="ap-hero">
<p class="ap-eyebrow">Garantie</p>
<h1>6 mois inclus<br><span>Jusqu'à 5 ans en option</span></h1>
<p class="ap-lead" style="text-wrap:balance">Nos véhicules de moins de 20 ans sont vendus avec une garantie panne mécanique de 6 mois. Pour être couvert plus longtemps, choisissez l'une de nos trois extensions.</p>
<div class="ap-ctas"><a class="ap-btn" href="#formules">Comparer les formules</a><a class="ap-link" href="#devis">Demander un tarif ›</a></div>
</section>

<section class="ap-section ap-grey" id="formules">
<div class="ap-wrap ap-wide">
<h2 class="ap-h2">Quatre niveaux<br><span>Une garantie adaptée à votre voiture</span></h2>
<div class="gar-grid">
{FORMULES}
</div>
<p class="ap-note gar-note">Listes résumées. Les conditions contractuelles remises avant la signature font foi.</p>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap">
<h2 class="ap-h2">Avec chaque extension<br><span>Plus que la réparation</span></h2>
<div class="ap-bento gar-bento">
<div class="ap-tile ap-tile-dark ap-tile-wide"><p class="ap-tile-kicker">Assistance routière</p><p class="ap-tile-big">24h/24, 7j/7</p><p class="ap-tile-text">Dès 0 km de chez vous : dépannage, remorquage, poursuite du trajet ou hébergement. Jusqu'à 250 € TTC par intervention. Poursuite du trajet ou hébergement : jusqu'à 76 € TTC par personne.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Remboursement</p><p class="ap-tile-mid">Aucun frais à avancer</p><p class="ap-tile-text">Pour les réparations prises en charge, le garage est réglé directement.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Franchise et vétusté</p><p class="ap-tile-mid">Zéro</p><p class="ap-tile-text">Pièces et main-d'œuvre couvertes dans la limite du plafond.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Réparation</p><p class="ap-tile-mid">Le garage de votre choix</p><p class="ap-tile-text">Chez tout professionnel de l'Union européenne, hors DOM-TOM.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Revente</p><p class="ap-tile-mid">Garantie transmissible</p><p class="ap-tile-text">Le contrat se cède sans frais, de particulier à particulier.</p></div>
</div>
</div>
</section>

<section class="ap-section ap-grey" id="conditions">
<div class="ap-wrap ap-wide">
<h2 class="ap-h2">Les conditions<br><span>En clair</span></h2>
<div class="gar-table-wrap" tabindex="0" role="region" aria-label="Tableau comparatif des garanties">
<table class="gar-table">
<thead><tr><td></td><th scope="col">Basic</th><th scope="col">Orange</th><th scope="col">Turquoise</th><th scope="col">Bleue</th></tr></thead>
<tbody>
<tr><th scope="row">Durée</th><td>6 mois</td><td colspan="3">6, 12, 24, 36, 48 ou 60 mois</td></tr>
<tr><th scope="row">Plafond TTC</th><td>3 000 € par intervention<small>1 500 € au-delà de 200 000 km ou de 10 ans</small></td><td>7 000 € par dommage</td><td>8 000 € par dommage</td><td>10 000 € par dommage</td></tr>
<tr><th scope="row">Limite de valeur</th><td>Valeur de remplacement à dire d'expert</td><td colspan="3">Valeur Argus kilométrique au jour de la panne</td></tr>
<tr><th scope="row">Véhicule à la souscription</th><td>Moins de 20 ans et 250 000 km</td><td>Jusqu'à 14 ans et 180 000 km</td><td colspan="2">Selon étude du véhicule</td></tr>
<tr><th scope="row">Kilométrage maximal au jour de la panne</th><td>Pas de limite indiquée</td><td colspan="3">200 000 km</td></tr>
<tr><th scope="row">Vétusté</th><td>10 % dès 150 000 km, puis 10 % par tranche de 10 000 km<small>50 % maximum, sauf expertise</small></td><td colspan="3">Aucune</td></tr>
<tr><th scope="row">Diagnostic et fluides<small>si la panne est couverte</small></th><td>50 € de diagnostic et 50 € de fluides</td><td colspan="3">100 € au total</td></tr>
<tr><th scope="row">Organes propres aux hybrides</th><td>Non couverts</td><td>Couverts sous 150 000 km</td><td colspan="2">Couverts<small>batterie de traction sous conditions</small></td></tr>
</tbody>
</table>
</div>
<div class="ap-compare gar-rules">
<div class="ap-card">
<p class="ap-card-title">Non couverts</p>
<ul>
<li>Entretien normal du véhicule et pièces d'usure : pneus, plaquettes, disques de frein, disque d'embrayage, batterie de démarrage, ampoules</li>
<li>Carrosserie, vitrages, phares et feux</li>
<li>Ligne d'échappement et catalyseur</li>
<li>Usure normale liée au kilométrage, entrées d'eau</li>
<li>Avec les extensions : taxi, auto-école, ambulance, location, fret et compétition</li>
<li>Avec les extensions : certaines marques et versions sportives ou de forte puissance</li>
</ul>
</div>
<div class="ap-card">
<p class="ap-card-title">À respecter</p>
<ul>
<li>Extensions : délai de carence de 30 jours, sauf panne électrique ou électronique</li>
<li>Extensions : engagement de 12 mois minimum, sauf contrat de 6 mois</li>
<li>Entretien suivi chez un professionnel, factures à l'appui</li>
<li>Véhicule non modifié, pièces agréées par le constructeur</li>
<li>Accord de l'organisme de garantie obtenu avant toute réparation</li>
</ul>
</div>
</div>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap">
<h2 class="ap-h2">En cas de panne<br><span>Avec une extension</span></h2>
<ol class="ap-steps">
<li><span>1</span><h3>Assistance</h3><p>Véhicule immobilisé : appelez l'assistance, jour et nuit, au <a href="tel:+33360037056">03 60 03 70 56</a>.</p></li>
<li><span>2</span><h3>Diagnostic</h3><p>Confiez le véhicule au garage professionnel de votre choix.</p></li>
<li><span>3</span><h3>Accord</h3><p>La demande est adressée à Cirano dans les 5 jours ouvrés, avant toute intervention.</p></li>
<li><span>4</span><h3>Réparation</h3><p>Après accord, Cirano rembourse directement le réparateur.</p></li>
</ol>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap ap-narrow ap-faq">
<h2 class="ap-h2">Questions fréquentes</h2>
<details><summary>Quelle extension choisir ?</summary><p>La Bleue couvre le plus de pièces, avec le plafond le plus élevé. La Turquoise garde les mêmes organes couverts quel que soit le kilométrage, jusqu'à 200 000 km. La couverture Orange est large sur une voiture peu kilométrée, puis se réduit au fil des kilomètres. Nous vous conseillons selon votre véhicule et vos trajets.</p></details>
<details><summary>Combien coûte une extension ?</summary><p>Le tarif dépend du véhicule, de la formule et de la durée. Nous vous le communiquons par écrit avant toute souscription.</p></details>
<details><summary>Quand souscrire ?</summary><p>Au moment de l'achat de votre véhicule. L'extension est facultative.</p></details>
<details><summary>Qui assure ces garanties ?</summary><p>La garantie Basic est portée par Label Garantie, les extensions Orange, Turquoise et Bleue par Cirano. Ce sont deux organismes spécialisés, indépendants de CANACARS.</p></details>
<details><summary>Et mes garanties légales ?</summary><p>Elles s'appliquent dans tous les cas, sans supplément. Pour un véhicule de notre stock acheté par un consommateur, la garantie légale de conformité dure deux ans à compter de la livraison (articles L. 217-3 et suivants du Code de la consommation). La garantie des vices cachés s'applique également (articles 1641 et suivants du Code civil). Pour un véhicule en dépôt-vente, vendu par un particulier, seule la garantie des vices cachés est due par le vendeur.</p></details>
</div>
</section>

<section class="ap-section" id="devis">
<div class="ap-wrap ap-narrow ap-center">
<h2 class="ap-h2 gar-end">Un tarif pour votre voiture<br><span>Sans engagement</span></h2>
<p class="ap-lead gar-lead">Indiquez-nous le véhicule qui vous intéresse, la formule et la durée souhaitées.</p>
<div class="ap-ctas"><a class="ap-btn" href="{TEL}">{PHONE}</a><a class="ap-link" href="mailto:{EMAIL}?subject=Extension%20de%20garantie">{EMAIL}</a></div>
</div>
</section>
""")

# espaces insécables (montants, kilométrages, ponctuation) : évite les coupures sur mobile
_t, _d, _b = pages["garantie.html"]
_b = re.sub(r"(\d) (?=\d{3}\b)", "\\1\u00a0", _b)
_b = re.sub(r"(\d) (?=(€|km|%|mois|ans)\b|€|%)", "\\1\u00a0", _b)
_b = re.sub(r" (?=[?:;›])", "\u00a0", _b)
pages["garantie.html"] = (_t, _d, _b)

# ---------------------------------------------------------------- PAGES LOCALES (dépôt-vente)
AVIS = '''<div class="ap-reviews">
<figure class="ap-review"><p class="stars" aria-label="5 sur 5">★★★★★</p><blockquote>« Qualité du véhicule vendu, de l'accueil, du suivi du dossier. Tout a été transparent et professionnel. Je ne peux donc que recommander ce vendeur. »</blockquote><figcaption><strong>Bernard L.</strong><span>Avis Google · Novembre 2026</span></figcaption></figure>
<figure class="ap-review"><p class="stars" aria-label="5 sur 5">★★★★★</p><blockquote>« Service client au top et expertise très efficace avec tous les éléments nécessaires sur un véhicule et de son contrôle qualité et technique »</blockquote><figcaption><strong>Kénaël</strong><span>Avis Google · Novembre 2026</span></figcaption></figure>
<figure class="ap-review"><p class="stars" aria-label="5 sur 5">★★★★★</p><blockquote>« Super expérience, je recommande ! »</blockquote><figcaption><strong>Shaimaa S.</strong><span>Avis Google · Novembre 2026</span></figcaption></figure>
<figure class="ap-review"><p class="stars" aria-label="5 sur 5">★★★★★</p><blockquote>« Service au top, rapide et efficace, je recommande »</blockquote><figcaption><strong>Lorenzo</strong><span>Avis Google · Novembre 2026</span></figcaption></figure>
</div>
'''

def page_locale(slug, lieu, dans, intro, blocs, faq, textes):
    prose = "\n".join(f"<h3>{h}</h3>\n<p>{x}</p>" for h, x in textes)
    tuiles = "\n".join(f'<div class="ap-tile"><p class="ap-tile-kicker">{k}</p><h3 class="ap-tile-mid">{t}</h3><p class="ap-tile-text">{x}</p></div>' for k, t, x in blocs)
    questions = "\n".join(f"<details><summary>{q}</summary><p>{a}</p></details>" for q, a in faq)
    pages[slug] = (f"Dépôt-vente voiture {lieu} – CANACARS",
f"Vendre sa voiture {dans} sans s'en occuper : estimation gratuite, annonces, visites et papiers gérés par CANACARS. Commission uniquement si vendu.",
f"""<section class="ap-hero">
<p class="ap-eyebrow">Dépôt-vente automobile</p>
<h1>Vendre sa voiture<br><span>{dans}</span></h1>
<p class="ap-lead">{intro}</p>
<div class="ap-ctas"><a class="ap-btn" href="#estimation">Demander une estimation</a><a class="ap-link" href="{TEL}">{PHONE}</a></div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap">
<h2 class="ap-h2">Ce que nous faisons<br><span>Du premier appel au virement</span></h2>
<div class="ap-bento">
{tuiles}
</div>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap ap-narrow">
<h2 class="ap-h2">Bien vendre<br><span>{dans[0].upper() + dans[1:]}</span></h2>
<div class="ap-prose">
{prose}
</div>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap ap-narrow ap-center">
<h2 class="ap-h2" style="margin-bottom:24px">Des conditions claires</h2>
<p class="ap-lead" style="margin:0 auto 28px">Commission de {COMMISSION}, due uniquement si le véhicule est vendu. Frais de diffusion de l'annonce : {DIFFUSION}. Mandat de 2 mois, renouvelable.</p>
<a class="ap-link" href="vendre.html">Comparer dépôt-vente et reprise immédiate ›</a>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap ap-wide">
<h2 class="ap-h2">4,9 sur 5<br><span>96 avis Google</span></h2>
{AVIS}<div class="ap-ctas" style="margin-top:40px"><a class="ap-btn ap-btn-line" href="https://www.google.com/maps/place/?q=place_id:ChIJTcWQQ6Vv5kcRaFaNtY6rihQ" target="_blank" rel="noopener">Lire les avis sur Google</a></div>
</div>
</section>

<section class="ap-section ap-grey" id="estimation">
<div class="ap-wrap ap-narrow">
<h2 class="ap-h2">Votre estimation<br><span>Gratuite et sans engagement</span></h2>
<form class="ap-form ap-form-inline" data-form="estimation" data-subject="Nouvelle demande de dépôt-vente" aria-label="Demande d'estimation">
<input type="hidden" name="_subject" value="Nouvelle demande de dépôt-vente">
<input type="hidden" name="origine" value="Page dépôt-vente {lieu}">
{HONEYPOT}
<div class="ap-grid">
<label class="ap-field"><span>Marque et modèle</span><input type="text" name="modele" required autocomplete="off"></label>
<label class="ap-field"><span>Kilométrage</span><input type="text" name="kilometrage" inputmode="numeric" required></label>
<label class="ap-field"><span>Nom et prénom</span><input type="text" name="nom" required autocomplete="name"></label>
<label class="ap-field"><span>Téléphone</span><input type="tel" name="telephone" required autocomplete="tel"></label>
</div>
<button class="ap-btn ap-btn-block" type="submit">Être rappelé</button>
<p class="form-status"></p>
<p class="ap-note">Réponse sous {DELAI_REPONSE}, sans engagement. Vos données servent uniquement à traiter votre demande (<a href="confidentialite.html">confidentialité</a>).</p>
</form>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap ap-narrow ap-faq">
<h2 class="ap-h2">Questions fréquentes</h2>
{questions}
</div>
</section>
""")


page_locale("depot-vente-voiture-paris.html", "Paris", "à Paris",
"Pas de place pour recevoir des acheteurs, pas de temps pour les appels ? Votre voiture quitte la rue ou le parking : nous la gardons, la présentons et la vendons pour vous.",
[("Visites", "Plus d'inconnus en bas de chez vous", "Nous recevons les acheteurs, sur rendez-vous. Vous n'avez ni visite ni essai à organiser."),
 ("Stationnement", "Une place libérée", "Nous gardons votre véhicule pendant toute la durée du mandat."),
 ("Annonce", "La Centrale et notre site", "Photos, rédaction et réponses aux appels sont assurées par nos soins."),
 ("Paiement", "Virement instantané", "Vous recevez le prix convenu le jour de la vente. Nous préparons les papiers de cession.")],
[("Où déposer ma voiture depuis Paris ?", "À Athis-Mons (91), au sud de Paris, sur rendez-vous. Nous vous communiquons l'adresse exacte à la confirmation."),
 ("Dois-je garder mon assurance ?", "Oui, vous conservez votre assurance jusqu'à la vente."),
 ("Et si je veux vendre tout de suite ?", 'Nous pouvons aussi racheter votre véhicule : le prix est plus bas qu\'en dépôt-vente, mais la vente est immédiate. Voir notre page <a href="rachat-voiture.html">Rachat de voiture</a>.'),
 ("Comment rentrer à Paris après le dépôt ?", "Athis-Mons est desservie par le RER C et par le tramway T7, qui rejoint le métro ligne 7 à Villejuif."),
 ("Combien de temps faut-il pour vendre ?", "Cela dépend du modèle, du prix et de la saison. Le mandat dure 2 mois et peut être renouvelé."),
 ("Que se passe-t-il si la voiture n'est pas vendue ?", "Vous la récupérez et vous ne payez aucune commission. Seuls les frais de diffusion restent dus.")],
[("Vendre une voiture à Paris sans y passer vos soirées", "À Paris, vendre entre particuliers se complique vite : trouver une place pour garer la voiture, recevoir des inconnus près de chez soi, organiser des essais dans la circulation, relancer des acheteurs qui ne viennent pas. En dépôt-vente, vous nous confiez le véhicule une fois. Nous faisons les photos, rédigeons l'annonce, répondons aux appels et accompagnons les essais."),
 ("Un prix fixé avec vous", "Nous partons des annonces comparables, du kilométrage, de la finition et de l'entretien, puis nous fixons ensemble le prix de vente. Une voiture affichée trop cher reste en ligne sans appels ; trop bas, vous perdez de l'argent. Si le marché bouge pendant le mandat, nous vous proposons un ajustement et vous décidez."),
 ("Une vente encadrée", "Vous restez propriétaire jusqu'à la vente. Le jour venu, nous préparons les papiers de cession et vous recevez le prix convenu par virement instantané. Vous n'avez ni chèque à vérifier, ni rendez-vous à négocier avec un inconnu.")])

page_locale("depot-vente-voiture-val-de-marne.html", "Val-de-Marne (94)", "dans le Val-de-Marne",
"Que vous habitiez Villejuif, Vitry, Créteil, Ivry, L'Haÿ-les-Roses ou Thiais, confiez-nous votre voiture : nous nous chargeons de la vendre.",
[("Suivi", "Un seul interlocuteur", "Vous rencontrez directement la personne qui s'occupe de votre véhicule, sur rendez-vous."),
 ("Prix", "Fixé ensemble", "Nous partons des annonces comparables, de l'historique et de l'état réel de votre voiture."),
 ("Acheteurs", "Appels, visites, essais", "Nous répondons, filtrons les demandes et accompagnons chaque essai."),
 ("Démarches", "Cession et carte grise", "Nous préparons les documents. Vous êtes payé par virement instantané le jour de la vente.")],
[("Quels documents prévoir pour le dépôt ?", "La carte grise, un contrôle technique de moins de 6 mois, le carnet d'entretien et les factures, une pièce d'identité et le double des clés."),
 ("Puis-je reprendre ma voiture avant la vente ?", "Oui, à tout moment. Seuls les frais de diffusion de l'annonce restent à votre charge."),
 ("Acceptez-vous tous les véhicules ?", "Nous étudions chaque demande selon le modèle, le kilométrage et l'état. Envoyez-nous ces informations : nous vous répondons sous 24 h ouvrées."),
 ("Combien coûte le dépôt-vente ?", f"{COMMISSION}, uniquement si votre voiture est vendue. S'y ajoutent les frais de diffusion : {DIFFUSION}."),
 ("Pouvez-vous racheter ma voiture directement ?", 'Oui. Le prix est plus bas qu\'en dépôt-vente, mais vous êtes payé le jour même. Voir notre page <a href="rachat-voiture.html">Rachat de voiture</a>.'),
 ("Où se passe le dépôt ?", "À Athis-Mons (91), à la limite du Val-de-Marne et proche d'Orly, sur rendez-vous.")],
[("À quelques minutes du 94", "Nous recevons à Athis-Mons, à la limite sud du Val-de-Marne, près d'Orly. Depuis Thiais, Choisy-le-Roi, Villeneuve-le-Roi ou Orly, le trajet est court. Depuis Villejuif et Vitry-sur-Seine, le tramway T7 et la nationale 7 y mènent directement. Un seul déplacement suffit pour signer le mandat, faire les photos et déposer la voiture."),
 ("Citadine, familiale ou SUV", "Une citadine peu kilométrée et un SUV familial ne se vendent ni au même rythme, ni au même public. Nous adaptons le prix, les photos et l'annonce au véhicule, puis nous répondons aux questions des acheteurs sur l'entretien, l'historique et le contrôle technique."),
 ("Des acheteurs filtrés", "Les demandes peu sérieuses ne vous parviennent pas. Nous vérifions l'intérêt de chaque acheteur avant de fixer un rendez-vous et nous l'accompagnons pendant l'essai. Vous êtes informé de l'avancement et vous validez toute baisse de prix.")])

page_locale("depot-vente-voiture-essonne.html", "Essonne (91)", "en Essonne",
"Depuis Athis-Mons, Massy, Savigny-sur-Orge, Évry ou Corbeil, confiez-nous votre voiture : un seul déplacement pour le dépôt, puis nous gérons la vente jusqu'au paiement.",
[("Avant de venir", "Une estimation à distance", "Décrivez votre véhicule en ligne et joignez vos photos : vous connaissez notre prix conseillé avant de vous déplacer."),
 ("Dépôt", "Un seul rendez-vous", "Mandat, photos et dépôt du véhicule sont regroupés à Athis-Mons, en une seule fois."),
 ("Vente", "Nous gérons tout", "Annonces, appels, visites et essais : vous n'avez pas à revenir pour chaque acheteur."),
 ("Paiement", "Le jour de la vente", "Vous recevez le prix convenu par virement instantané.")],
[("Comment obtenir une estimation sans me déplacer ?", 'Remplissez notre <a href="vendre.html#estimation">formulaire détaillé</a> avec le modèle, la finition, le kilométrage et quelques photos. Nous vous répondons sous 24 h ouvrées.'),
 ("Combien de temps dure le mandat ?", "2 mois, renouvelable si le véhicule n'est pas vendu."),
 ("Dépôt-vente ou reprise ?", "Le dépôt-vente vous rapporte généralement plus. La reprise est immédiate, à un prix plus bas."),
 ("Où se trouve le lieu de rendez-vous ?", "À Athis-Mons, sur rendez-vous. Nous vous communiquons l'adresse exacte à la confirmation."),
 ("Quels documents apporter ?", "La carte grise, un contrôle technique de moins de 6 mois, le carnet d'entretien et les factures, une pièce d'identité et le double des clés."),
 ("Puis-je reprendre ma voiture en cours de mandat ?", f"Oui, à tout moment. Seuls les frais de diffusion, {DIFFUSION}, restent à votre charge.")],
[("Un interlocuteur en Essonne", "Nous recevons à Athis-Mons, dans le nord du département. Depuis Juvisy, Savigny-sur-Orge, Viry-Châtillon ou Morangis, vous êtes à côté. Depuis Massy, Évry-Courcouronnes ou Corbeil-Essonnes, un seul aller suffit : l'estimation se fait à distance avant de vous déplacer."),
 ("Des acheteurs de toute l'Île-de-France", "Votre annonce est diffusée sur La Centrale et sur notre site. Elle touche des acheteurs bien au-delà de votre commune, à Paris comme en petite couronne. C'est utile quand le modèle est peu recherché près de chez vous."),
 ("Une voiture bien présentée", "Des photos nettes, un historique clair et des factures classées rassurent un acheteur et limitent la négociation. Nous préparons cette présentation avec vous dès le dépôt et nous vous disons franchement si un petit défaut mérite d'être réparé avant la vente.")])

# ---------------------------------------------------------------- RACHAT DE VOITURE (vente immédiate)
pages["rachat-voiture.html"] = ("Rachat de voiture à Paris, 94 et 91 – CANACARS",
"Vendez votre voiture à un professionnel : estimation gratuite sous 24 h ouvrées, rachat avec ou sans achat, virement instantané le jour de la vente.",
f"""<section class="ap-hero">
<p class="ap-eyebrow">Rachat de voiture</p>
<h1>Nous rachetons<br><span>votre voiture</span></h1>
<p class="ap-lead">À Paris, dans le Val-de-Marne et en Essonne. Une estimation gratuite, un rendez-vous, et vous êtes payé par virement instantané le jour de la vente.</p>
<div class="ap-ctas"><a class="ap-btn" href="#estimation">Estimer ma voiture</a><a class="ap-link" href="{TEL}">{PHONE}</a></div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap">
<h2 class="ap-h2">Vendre sa voiture vite<br><span>Sans annonce ni visites</span></h2>
<div class="ap-bento">
<div class="ap-tile"><p class="ap-tile-kicker">Estimation</p><h3 class="ap-tile-mid">Gratuite</h3><p class="ap-tile-text">Réponse sous {DELAI_REPONSE}, sans engagement de votre part.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Liberté</p><h3 class="ap-tile-mid">Avec ou sans achat</h3><p class="ap-tile-text">Nous rachetons votre voiture même si vous n'en achetez pas une chez nous.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Paiement</p><h3 class="ap-tile-mid">Virement instantané</h3><p class="ap-tile-text">Vous êtes payé le jour où vous nous vendez votre voiture.</p></div>
<div class="ap-tile"><p class="ap-tile-kicker">Tranquillité</p><h3 class="ap-tile-mid">L'acheteur, c'est nous</h3><p class="ap-tile-text">Pas d'annonce à rédiger, pas d'appels, pas d'inconnus à recevoir.</p></div>
</div>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap">
<h2 class="ap-h2">Le rachat en quatre étapes<br><span>Un seul interlocuteur</span></h2>
<ol class="ap-steps">
<li><span>1</span><h3>Vous décrivez</h3><p>Modèle, année, kilométrage et état. Plus vous êtes précis, plus l'estimation est juste.</p></li>
<li><span>2</span><h3>Nous estimons</h3><p>Nous partons des annonces comparables, de l'historique et de l'état.</p></li>
<li><span>3</span><h3>Nous examinons</h3><p>Rendez-vous à Athis-Mons (91). Le prix est confirmé après examen du véhicule.</p></li>
<li><span>4</span><h3>Vous êtes payé</h3><p>Signature des papiers et virement instantané, le jour de la vente.</p></li>
</ol>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap">
<h2 class="ap-h2">Rachat ou dépôt-vente ?<br><span>Selon votre priorité</span></h2>
<div class="ap-compare">
<div class="ap-card ap-card-dark">
<p class="ap-tile-kicker">Rachat immédiat</p>
<p class="ap-card-title">Le plus rapide</p>
<dl><dt>Prix obtenu</dt><dd>Plus bas qu'en dépôt-vente, mais payé tout de suite</dd><dt>Délai</dt><dd>Virement instantané, le jour de la vente</dd><dt>Commission</dt><dd>Aucune</dd><dt>Idéal si</dt><dd>Vous voulez vendre vite</dd></dl>
<a class="ap-btn" href="#estimation">Estimer ma voiture</a>
</div>
<div class="ap-card">
<p class="ap-tile-kicker">Dépôt-vente</p>
<p class="ap-card-title">Le meilleur prix</p>
<dl><dt>Prix obtenu</dt><dd>Proche du prix du marché</dd><dt>Délai</dt><dd>Le temps de trouver un acheteur</dd><dt>Commission</dt><dd>{COMMISSION}, uniquement si vendu. Diffusion de l'annonce : {DIFFUSION}</dd><dt>Idéal si</dt><dd>Vous n'êtes pas pressé</dd></dl>
<a class="ap-btn ap-btn-line" href="vendre.html">Découvrir le dépôt-vente</a>
</div>
</div>
</div>
</section>

<section class="ap-section" id="estimation">
<div class="ap-wrap ap-narrow">
<h2 class="ap-h2">Estimer ma voiture<br><span>Gratuit et sans engagement</span></h2>
<form class="ap-form ap-form-inline" data-form="estimation" data-subject="Nouvelle demande de rachat" aria-label="Demande de rachat">
<input type="hidden" name="_subject" value="Nouvelle demande de rachat">
<input type="hidden" name="origine" value="Page Rachat de voiture">
{HONEYPOT}
<div class="ap-grid">
<label class="ap-field"><span>Marque et modèle</span><input type="text" name="modele" required autocomplete="off"></label>
<label class="ap-field"><span>Année</span><input type="text" name="annee" inputmode="numeric" required></label>
<label class="ap-field"><span>Kilométrage</span><input type="text" name="kilometrage" inputmode="numeric" required></label>
<label class="ap-field"><span>Ville</span><input type="text" name="ville" autocomplete="address-level2"></label>
<label class="ap-field"><span>Nom et prénom</span><input type="text" name="nom" required autocomplete="name"></label>
<label class="ap-field"><span>Téléphone</span><input type="tel" name="telephone" required autocomplete="tel"></label>
</div>
<button class="ap-btn ap-btn-block" type="submit">Recevoir mon estimation</button>
<p class="form-status"></p>
<p class="ap-note">Réponse sous {DELAI_REPONSE}, sans engagement. Vos données servent uniquement à traiter votre demande (<a href="confidentialite.html">confidentialité</a>).</p>
</form>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap ap-narrow ap-faq">
<h2 class="ap-h2">Questions fréquentes</h2>
<details><summary>Dois-je acheter une voiture chez vous pour vendre la mienne ?</summary><p>Non. Nous rachetons votre véhicule avec ou sans achat chez CANACARS. Si vous achetez chez nous, le montant est déduit de votre achat.</p></details>
<details><summary>Comment le prix de rachat est-il calculé ?</summary><p>Nous partons des annonces comparables, du kilométrage, de l'entretien et de l'état du véhicule. L'estimation donnée à distance est confirmée lors du rendez-vous.</p></details>
<details><summary>Faut-il un contrôle technique ?</summary><p>Il n'est pas obligatoire pour vendre à un professionnel. S'il est récent, apportez-le : il aide à établir un prix juste.</p></details>
<details><summary>Rachetez-vous tous les véhicules ?</summary><p>Nous étudions chaque demande selon le modèle, le kilométrage et l'état, toutes marques confondues.</p></details>
<details><summary>Quels documents dois-je apporter ?</summary><p>La carte grise, une pièce d'identité, le carnet d'entretien et les factures, le double des clés et un RIB pour le virement.</p></details>
<details><summary>Où se passe le rendez-vous ?</summary><p>À Athis-Mons (91), au sud de Paris. Nous vous communiquons l'adresse exacte à la confirmation. Nous recevons des vendeurs de Paris, du Val-de-Marne (Vitry, Créteil, Ivry, Villejuif) et de l'Essonne (Savigny-sur-Orge, Massy, Évry).</p></details>
</div>
</section>
""")

# ---------------------------------------------------------------- ESTIMATION GRATUITE
pages["estimation-voiture.html"] = ("Estimation gratuite de votre voiture, Paris, 94, 91 – CANACARS",
"Faites estimer votre voiture gratuitement par un professionnel. Réponse sous 24 h ouvrées, sans engagement, pour un dépôt-vente ou un rachat immédiat.",
f"""<section class="ap-hero" style="padding-bottom:0">
<p class="ap-eyebrow">Réponse sous {DELAI_REPONSE}</p>
<h1>Estimation gratuite<br><span>de votre voiture</span></h1>
<p class="ap-lead">Décrivez votre véhicule. Un professionnel l'étudie et vous donne son prix en dépôt-vente et en rachat immédiat, sans engagement.</p>
</section>

<section class="ap-section" id="estimation" style="padding-top:48px">
<div class="ap-wrap ap-narrow">
<form class="ap-form" data-form="estimation" data-subject="Nouvelle demande d'estimation" aria-label="Demande d'estimation">
<input type="hidden" name="_subject" value="Nouvelle demande d'estimation">
<input type="hidden" name="origine" value="Page Estimation gratuite">
{HONEYPOT}
<div class="ap-grid">
<label class="ap-field"><span>Marque et modèle</span><input type="text" name="modele" required autocomplete="off" placeholder="Peugeot 208"></label>
<label class="ap-field"><span>Finition (facultatif)</span><input type="text" name="finition" autocomplete="off" placeholder="Allure, GT Line…"></label>
<label class="ap-field"><span>Année</span><input type="text" name="annee" inputmode="numeric" required></label>
<label class="ap-field"><span>Kilométrage</span><input type="text" name="kilometrage" inputmode="numeric" required></label>
<label class="ap-field"><span>Nom et prénom</span><input type="text" name="nom" required autocomplete="name"></label>
<label class="ap-field"><span>Téléphone</span><input type="tel" name="telephone" required autocomplete="tel"></label>
</div>
<div class="ap-field">
<span>Photos du véhicule (facultatif)</span>
<label class="ap-drop" data-photo-drop>
<input type="file" accept="image/*" multiple hidden>
<span class="ap-drop-ico" aria-hidden="true">+</span>
<span class="ap-drop-txt"><strong>Ajoutez vos photos</strong> pour une estimation plus précise : extérieur, intérieur, compteur, défauts éventuels.</span>
</label>
<div class="ap-drop-list" data-photo-list></div>
</div>
<button class="ap-btn ap-btn-block" type="submit">Recevoir mon estimation gratuite</button>
<p class="form-status"></p>
<p class="ap-note">Sans engagement. Vos données servent uniquement à traiter votre demande (<a href="confidentialite.html">confidentialité</a>). Vous préférez en parler ? <a href="{TEL}">{PHONE}</a></p>
</form>
</div>
</section>

<section class="ap-section ap-grey">
<div class="ap-wrap">
<h2 class="ap-h2">Une estimation, deux solutions<br><span>À vous de choisir</span></h2>
<div class="ap-compare">
<div class="ap-card ap-card-dark">
<p class="ap-tile-kicker">Dépôt-vente</p>
<p class="ap-card-title">Le meilleur prix</p>
<dl><dt>Prix obtenu</dt><dd>Proche du prix du marché</dd><dt>Délai</dt><dd>Le temps de trouver un acheteur</dd><dt>Commission</dt><dd>{COMMISSION}, uniquement si vendu. Diffusion de l'annonce : {DIFFUSION}</dd></dl>
<a class="ap-btn" href="vendre.html">Découvrir le dépôt-vente</a>
</div>
<div class="ap-card">
<p class="ap-tile-kicker">Rachat immédiat</p>
<p class="ap-card-title">Le plus rapide</p>
<dl><dt>Prix obtenu</dt><dd>Plus bas qu'en dépôt-vente, mais payé tout de suite</dd><dt>Délai</dt><dd>Virement instantané, le jour de la vente</dd><dt>Commission</dt><dd>Aucune</dd></dl>
<a class="ap-btn ap-btn-line" href="rachat-voiture.html">Découvrir le rachat</a>
</div>
</div>
</div>
</section>

<section class="ap-section">
<div class="ap-wrap ap-narrow ap-faq">
<h2 class="ap-h2">Questions fréquentes</h2>
<details><summary>Comment le prix est-il calculé ?</summary><p>Nous partons des annonces comparables actuellement en vente, puis nous tenons compte du kilométrage, de la finition, de l'entretien et de l'état de votre voiture.</p></details>
<details><summary>L'estimation est-elle vraiment gratuite ?</summary><p>Oui. Elle est gratuite et ne vous engage à rien, que vous vendiez ou non.</p></details>
<details><summary>En combien de temps ai-je une réponse ?</summary><p>Sous {DELAI_REPONSE}. Nous vous rappelons au numéro indiqué.</p></details>
<details><summary>Le prix est-il définitif ?</summary><p>L'estimation est donnée à partir de vos informations et de vos photos. Elle est confirmée lors du rendez-vous à Athis-Mons (91), après examen du véhicule.</p></details>
<details><summary>Quelles informations préparer ?</summary><p>La carte grise pour la version exacte, le kilométrage, la date du dernier entretien et la liste des défauts éventuels.</p></details>
</div>
</section>
""")

for name, (title, desc, body) in pages.items():
    html = head(name, title, desc) + header(name) + body + FOOTER
    if name in ("rachat-voiture.html", "estimation-voiture.html"):
        html = html.replace('estimation-voiture.html">Estimer mon véhicule<', '#estimation">Estimer mon véhicule<').replace(" ?", "\u00a0?")
    if name == "vehicule.html":
        html = html.replace('<a class="call-bar-main" href="estimation-voiture.html">Estimer mon véhicule</a>', f'<a class="call-bar-wa" data-whatsapp href="{WHATSAPP}" target="_blank" rel="noopener">WhatsApp</a><a class="call-bar-main" href="#demande">Essai</a>')
    if name == "404.html":
        # GitHub Pages sert 404.html depuis n'importe quel chemin : chemins absolus
        html = re.sub(r'(href|src)="(?!https?:|/|#|tel:|mailto:)', r'\1="/', html).replace("<body", "<body data-404", 1)
    (OUT / name).write_text(html, encoding="utf-8")
    print("écrit", name)

# ---------------------------------------------------------------- PLAN DU SITE
urls = [n for n in pages if n not in ("404.html", "vehicule.html", "mentions-legales.html", "confidentialite.html")]
(OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + "".join(f"<url><loc>{SITE}{'' if n == 'index.html' else n}</loc></url>\n" for n in urls) + "</urlset>\n", encoding="utf-8")
print("écrit sitemap.xml")

# ---------------------------------------------------------------- ANCIENNES ADRESSES (site Tech3h)
for ancien, cible in {"occasions.html": "vehicules.html", "formulaire.html": "vendre.html#estimation", "protection-donnees.html": "confidentialite.html"}.items():
    (OUT / ancien).write_text(f"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>CANACARS</title>
<meta http-equiv="refresh" content="0; url=/{cible}"><link rel="canonical" href="{SITE}{cible.split('#')[0]}"></head>
<body><p><a href="/{cible}">Continuer vers CANACARS</a></p></body></html>
""", encoding="utf-8")
print("Relancer ensuite outils/build_voitures.py (ou laisser l'automatisation GitHub le faire)")
