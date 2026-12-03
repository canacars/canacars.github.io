#!/usr/bin/env python3
"""Génère les pages HTML statiques du site CANACARS (en-tête et pied de page communs)."""
import sys, pathlib

OUT = pathlib.Path(sys.argv[1])
PHONE = "[TÉLÉPHONE]"
EMAIL = "canacars.contact@gmail.com"
ADDRESS = "[ADRESSE], 94800 Villejuif"
HOURS_WEEK = "[HORAIRES]"
HOURS_SAT = "[HORAIRES]"
COMMISSION = "[VOTRE COMMISSION]"
DELAI_PAIEMENT = "[DÉLAI]"
DELAI_REPONSE = "[DÉLAI DE RÉPONSE]"

CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://formspree.io https://*.supabase.co; "
       "form-action 'self' https://formspree.io; base-uri 'self'; object-src 'none'")

NAV = [("vehicules.html", "Nos véhicules"), ("vendre.html", "Dépôt-vente"), ("vendre.html#reprise", "Reprise"), ("contact.html", "Contact")]


def head(title, desc):
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0B0B0C">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600;700;800&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="style.css?v=9">
</head>
<body>
<a class="skip-link" href="#contenu">Aller au contenu</a>
"""


def header(active):
    cur = ' aria-current="page"'
    links = "\n".join(
        '<a href="%s"%s>%s</a>' % (h, cur if (h == active) else "", t) for h, t in NAV)
    cta = '<a class="btn btn-red" href="vendre.html#estimation">Estimer mon véhicule</a>' if active != "index.html" else '<a class="btn btn-red" href="vehicules.html">Voir le stock</a>'
    return f"""<header class="site-header">
<div class="container header-inner">
<a class="logo" href="index.html" aria-label="CANACARS, accueil"><span class="logo-bar" aria-hidden="true"></span><span class="logo-text">CANACARS</span></a>
<nav class="main-nav" id="main-nav" aria-label="Navigation principale">
{links}
</nav>
<div class="header-actions">
<a class="header-phone" href="contact.html">{PHONE}</a>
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
<a class="logo" href="index.html"><span class="logo-bar" aria-hidden="true"></span><span class="logo-text">CANACARS</span></a>
<p>Véhicules d'occasion, dépôt-vente et reprise à Villejuif. Garantie 6 mois, carte grise et livraison.</p>
</div>
<div class="footer-col">
<span class="title">Show-room</span>
<span>{ADDRESS}</span>
<span>{PHONE}</span>
<a href="mailto:{EMAIL}">{EMAIL}</a>
</div>
<nav class="footer-col" aria-label="Liens du site">
<span class="title">Liens</span>
<a href="vehicules.html">Nos véhicules</a>
<a href="vendre.html">Dépôt-vente et reprise</a>
<a href="contact.html">Contact</a>
<a href="mentions-legales.html">Mentions légales</a>
<a href="confidentialite.html">Confidentialité</a>
</nav>
</div>
<div class="container footer-bottom">CANACARS SASU · SIREN 898 738 570 · Siège : 15 rue des Halles, 75001 Paris</div>
</footer>
<script src="config.js?v=7"></script>
<script src="main.js?v=17"></script>
<script src="forms.js?v=7"></script>
</body>
</html>
"""

CONSENT = '<label class="check"><input type="checkbox" name="consentement" value="oui" required><span>J\'accepte que mes données soient utilisées pour traiter ma demande, conformément à la <a href="confidentialite.html">politique de confidentialité</a>.</span></label>'
HONEYPOT = '<input class="hp" type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">'

pages = {}

# ---------------------------------------------------------------- ACCUEIL
pages["index.html"] = ("CANACARS – Véhicules d'occasion et dépôt-vente à Villejuif",
"Véhicules d'occasion garantis 6 mois et dépôt-vente automobile à Villejuif (94). Estimation gratuite, reprise, carte grise et livraison.",
f"""<section class="bg-black hero">
<div class="container hero-inner">
<div class="hero-text">
<p class="eyebrow on-dark">Véhicules d'occasion · Villejuif (94)</p>
<h1>Achetez votre prochaine voiture. Confiez-nous la vente de la vôtre.</h1>
<p class="hero-lead">Des occasions sélectionnées et garanties 6 mois, et un dépôt-vente qui vend votre véhicule au juste prix, sans contrainte.</p>
</div>
<form class="quick-search" id="quick-search" aria-label="Recherche de véhicule">
<label>Marque<select name="marque" id="qs-marque"><option value="">Toutes</option></select></label>
<label>Budget max<select name="budget"><option value="">Indifférent</option><option value="8000">8 000 €</option><option value="10000">10 000 €</option><option value="12000">12 000 €</option><option value="15000">15 000 €</option><option value="20000">20 000 €</option></select></label>
<label>Carrosserie<select name="carrosserie"><option value="">Toutes</option><option>Citadine</option><option>Compacte</option><option>SUV</option><option>Familiale</option></select></label>
<button class="btn btn-red" type="submit">Rechercher</button>
</form>
<div class="dual-entry">
<a class="entry-card" href="vehicules.html"><span><strong>Acheter</strong><span class="desc">Notre stock, garanti 6 mois, livré et immatriculé.</span></span><span class="arrow" aria-hidden="true">→</span></a>
<a class="entry-card" href="vendre.html"><span><strong>Vendre</strong><span class="desc">Dépôt-vente ou reprise immédiate, estimation gratuite.</span></span><span class="arrow" aria-hidden="true">→</span></a>
</div>
</div>
</section>

<section class="section">
<div class="container">
<div class="results-bar" style="margin-bottom:36px;align-items:flex-end">
<div class="section-head" style="margin:0"><p class="eyebrow">Nos véhicules</p><h2 class="section-title">Disponibles maintenant</h2></div>
<a class="btn btn-outline" href="vehicules.html">Voir tous les véhicules</a>
</div>
<div class="cars-grid" id="latest-cars" aria-live="polite"></div>
</div>
</section>

<section class="bg-grey section-sm">
<div class="container">
<h2 class="section-title" style="font-size:36px;margin-bottom:40px">Acheter chez CANACARS</h2>
<div class="features">
<div class="feature"><h3>Garantie 6 mois</h3><p>Incluse sur nos véhicules.</p></div>
<div class="feature"><h3>Historique transparent</h3><p>Entretien, contrôle technique et kilométrage communiqués.</p></div>
<div class="feature"><h3>Carte grise</h3><p>Nous réalisons l'immatriculation à votre nom.</p></div>
<div class="feature"><h3>Livraison</h3><p>Votre véhicule livré à l'adresse de votre choix.</p></div>
</div>
</div>
</section>

<section class="section">
<div class="container">
<div class="section-head"><p class="eyebrow">Vendre votre véhicule</p><h2 class="section-title">Deux solutions, selon votre priorité.</h2></div>
<div class="offers">
<div class="offer offer-dark">
<span class="offer-tag">Meilleur prix</span>
<h3>Dépôt-vente</h3>
<p>Nous vendons votre véhicule pour vous, au prix du marché. Vous restez propriétaire jusqu'à la vente.</p>
<ul><li>Estimation et prix fixés ensemble</li><li>Photos, annonces, appels et visites gérés par nous</li><li>Paiement sécurisé et démarches incluses</li><li>Commission : {COMMISSION}, uniquement si vendu</li></ul>
<a class="btn btn-red" href="vendre.html#estimation">Confier mon véhicule</a>
</div>
<div class="offer offer-light">
<span class="offer-tag">Le plus rapide</span>
<h3>Reprise immédiate</h3>
<p>Nous rachetons votre véhicule directement, avec ou sans achat chez nous.</p>
<ul><li>Offre ferme après inspection</li><li>Paiement sous {DELAI_PAIEMENT}</li><li>Aucune annonce ni visite à gérer</li><li>Déductible de votre achat chez CANACARS</li></ul>
<a class="btn btn-black" href="contact.html">Nous appeler</a>
</div>
</div>
</div>
</section>

<section class="bg-red estimate-band">
<div class="container">
<div class="intro"><h2>Confiez-nous votre véhicule</h2><p>Demande de dépôt-vente : estimation gratuite, réponse sous {DELAI_REPONSE}.</p></div>
<form class="inline-form" data-form="estimation" data-subject="Nouvelle demande de dépôt-vente" aria-label="Demande de dépôt-vente rapide">
<input type="hidden" name="_subject" value="Nouvelle demande de dépôt-vente">
<input type="hidden" name="origine" value="Bandeau page d'accueil">
{HONEYPOT}
<label>Marque et modèle<input type="text" name="modele" required autocomplete="off"></label>
<label>Kilométrage<input type="text" name="kilometrage" inputmode="numeric" required></label>
<label>Téléphone<input type="tel" name="telephone" required autocomplete="tel"></label>
<button class="btn btn-black" type="submit">Envoyer</button>
<p class="form-status" style="flex-basis:100%"></p>
</form>
</div>
</section>

<section class="section">
<div class="container experience">
<div class="visual">Photo du show-room de Villejuif</div>
<div class="text">
<span class="big-number">25 ans</span>
<h2>d'expérience dans l'automobile.</h2>
<p>CANACARS est une entreprise familiale fondée par Frédéric Canario. Chaque véhicule est choisi, contrôlé et présenté avec son historique, pour que vous achetiez ou vendiez en confiance.</p>
<a href="contact.html" style="font-weight:600">Venir au show-room →</a>
</div>
</div>
</section>

<section class="bg-grey section faq">
<div class="narrow">
<h2>Questions fréquentes</h2>
<details><summary>Que couvre la garantie 6 mois ?</summary><p>[DÉTAIL DE LA GARANTIE]</p></details>
<details><summary>Dépôt-vente ou reprise : que choisir ?</summary><p>Le dépôt-vente vous rapporte généralement plus, la reprise est immédiate. Nous vous présentons les deux options lors de l'estimation.</p></details>
<details><summary>Combien de temps dure le mandat de dépôt-vente ?</summary><p>[DURÉE DU MANDAT]</p></details>
<details><summary>Livrez-vous partout en France ?</summary><p>[ZONE ET TARIF DE LIVRAISON]</p></details>
</div>
</section>
""")

# ---------------------------------------------------------------- STOCK
pages["vehicules.html"] = ("Nos véhicules d'occasion – CANACARS Villejuif",
"Tous les véhicules d'occasion disponibles chez CANACARS à Villejuif : citadines, compactes, SUV et familiales, garantis 6 mois.",
"""<section class="bg-black page-hero">
<div class="container">
<h1>Nos véhicules</h1>
<p><span data-count>…</span> véhicules disponibles à Villejuif · garantie 6 mois · carte grise et livraison possibles</p>
</div>
</section>
<div class="container stock-layout">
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
"Fiche détaillée du véhicule : caractéristiques, historique, équipements. Garantie 6 mois, essai à Villejuif.",
f"""<div class="container" id="product">
<nav class="breadcrumb" aria-label="Fil d'Ariane"><a href="index.html">Accueil</a> / <a href="vehicules.html">Nos véhicules</a> / <span data-p="crumb">…</span></nav>
<div class="product-top">
<div class="gallery">
<div class="gallery-main"><div data-p="photo" class="gallery-photo"></div>
<button class="gallery-nav prev" type="button" aria-label="Photo précédente">‹</button>
<button class="gallery-nav next" type="button" aria-label="Photo suivante">›</button>
<button class="gallery-open" type="button"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span class="gallery-count">Voir la galerie</span></button></div>
<div class="thumbs"></div>
</div>
<aside class="buy-box">
<p class="p-brand" data-p="brand"></p>
<h1 class="p-title"><span data-p="title">…</span> <span class="p-version" data-p="version"></span></h1>
<div class="spec-grid" data-p="specs"></div>
<div class="highlights" data-p="highlights" hidden><span class="label-caps">Points forts</span><ul></ul></div>
<span class="status-pill">Disponible</span>
<div class="price-card">
<span class="label-caps">Prix de vente</span>
<span class="price-big" data-p="price"></span>
<span class="p-ref" data-p="ref"></span>
<div class="buy-actions">
<a class="btn btn-pill btn-black" href="#demande">Demander un essai</a>
<a class="btn btn-pill btn-grey" href="vendre.html#reprise">Faire estimer ma reprise</a>
<a class="btn btn-pill btn-outline" href="contact.html"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6.6 3.5h3l1.5 4-2 1.3a11 11 0 0 0 6 6l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>{PHONE}</a>
</div>
<ul class="buy-perks"><li>Garantie 6 mois incluse</li><li>Carte grise réalisée par nos soins</li><li>Livraison possible</li><li>Visible à Villejuif (94), sur rendez-vous</li></ul>
</div>
</aside>
</div>
<div class="product-details">
<div class="product-main">
<section><h2 class="label-caps">Description du véhicule</h2><p class="desc-text" data-p="desc"></p></section>
<section><h2 class="label-caps">Historique et entretien</h2><div class="history-grid" data-p="history"></div></section>
<section><h2 class="label-caps">Caractéristiques</h2><table class="spec-table"><tbody data-p="table"></tbody></table></section>
<section><h2 class="label-caps">Équipements</h2><ul class="equip" data-p="equip"></ul></section>
</div>
<div class="product-aside">
<form class="form-card dark" id="demande" data-form="vehicule" data-subject="Demande d'essai" aria-label="Demande d'essai sur ce véhicule">
<h2 style="font-size:24px;font-weight:500">Ce véhicule vous intéresse ?</h2>
<p style="font-size:14px;color:var(--grey-on-dark)">Laissez vos coordonnées : nous vous rappelons pour organiser un essai.</p>
<input type="hidden" name="_subject" value="Demande d'essai">
<input type="hidden" name="vehicule" value="">
{HONEYPOT}
<label class="field">Nom et prénom<input type="text" name="nom" required autocomplete="name"></label>
<label class="field">Téléphone<input type="tel" name="telephone" required autocomplete="tel"></label>
<label class="field">E-mail<input type="email" name="email" autocomplete="email"></label>
<label class="field">Disponibilités (facultatif)<input type="text" name="disponibilites" placeholder="Ex. samedi matin"></label>
<label class="field">Message (facultatif)<textarea name="message" rows="3" placeholder="Reprise de votre véhicule, questions…"></textarea></label>
{CONSENT}
<button class="btn btn-red btn-block" type="submit">Demander un essai</button>
<p class="form-status"></p>
<p style="font-size:13px;color:var(--grey-on-dark)">Ou appelez-nous : {PHONE} · <a data-p="mailto" href="mailto:{EMAIL}" style="color:#fff">écrire un e-mail</a></p>
</form>
</div>
</div>
</div>
<section class="similar-band"><div class="container"><h2 class="light-title">Ces véhicules pourraient vous intéresser</h2><div class="cars-grid cars-grid-4" id="similar-cars"></div></div></section>
<section class="section"><div class="container faq">
<h2 class="light-title">Questions fréquentes</h2>
<details><summary data-p="faq-dispo">Ce véhicule est-il toujours disponible ?</summary><p>Oui, tant que l'annonce est en ligne : elle est retirée dès la vente. Appelez-nous au {PHONE} ou demandez un essai ci-dessus pour le réserver.</p></details>
<details><summary>Puis-je l'essayer avant d'acheter ?</summary><p>Oui, sur rendez-vous à Villejuif (94). Prévoyez votre permis de conduire.</p></details>
<details><summary>Quelle garantie est incluse ?</summary><p>Tous nos véhicules sont vendus avec une garantie de 6 mois, incluse dans le prix affiché.</p></details>
<details><summary>Reprenez-vous mon véhicule actuel ?</summary><p>Oui. Nous l'estimons gratuitement et déduisons la reprise du prix d'achat. Vous pouvez aussi nous le confier en dépôt-vente.</p></details>
<details><summary>Vous occupez-vous de la carte grise et de la livraison ?</summary><p>Oui, nous réalisons la carte grise à votre nom et pouvons livrer le véhicule chez vous.</p></details>
</div></section>
<div class="lightbox" id="lightbox" hidden role="dialog" aria-modal="true" aria-label="Galerie photos">
<button class="lb-close" type="button" aria-label="Fermer">×</button>
<button class="lb-nav prev" type="button" aria-label="Photo précédente">‹</button>
<img alt="">
<button class="lb-nav next" type="button" aria-label="Photo suivante">›</button>
<span class="lb-count"></span>
</div>
""")

# ---------------------------------------------------------------- VENDRE
pages["vendre.html"] = ("Dépôt-vente et reprise de véhicule – CANACARS Villejuif",
"Vendez votre voiture au juste prix : dépôt-vente ou reprise immédiate à Villejuif. Estimation gratuite et sans engagement.",
f"""<section class="bg-black hero">
<div class="container hero-text">
<p class="eyebrow on-dark">Vendre votre véhicule</p>
<h1 style="font-size:56px">Le juste prix, sans annonces ni visites à gérer.</h1>
<p class="hero-lead">Dépôt-vente pour obtenir le meilleur prix, ou reprise immédiate pour être payé rapidement. Nous vous présentons les deux options lors de l'estimation.</p>
<div class="hero-actions"><a class="btn btn-red" href="#estimation">Demande de dépôt-vente</a><a class="btn btn-ghost-dark" href="#comparatif">Comparer les deux options</a></div>
</div>
</section>

<section class="section">
<div class="container">
<div class="section-head"><p class="eyebrow">Le dépôt-vente</p><h2 class="section-title" style="font-size:40px">Quatre étapes, un seul interlocuteur.</h2></div>
<ol class="steps">
<li><span class="num">01</span><h3>Estimation</h3><p>Selon le marché actuel, l'historique et l'état du véhicule. Le prix de vente est fixé ensemble.</p></li>
<li><span class="num">02</span><h3>Mandat et préparation</h3><p>Signature du mandat, nettoyage, photos et dépôt sur notre parc de Villejuif.</p></li>
<li><span class="num">03</span><h3>Diffusion et visites</h3><p>Annonce sur notre site et La Centrale. Appels, visites et essais gérés par nous.</p></li>
<li><span class="num">04</span><h3>Vente et paiement</h3><p>Encaissement sécurisé, démarches administratives, puis versement du prix convenu sous {DELAI_PAIEMENT}.</p></li>
</ol>
</div>
</section>

<section class="bg-grey section-sm" id="comparatif">
<div class="container">
<h2 class="section-title" style="font-size:36px;margin-bottom:32px" id="reprise">Dépôt-vente ou reprise ?</h2>
<div class="table-wrap">
<table class="compare">
<thead><tr><th scope="col"><span class="sr-only">Critère</span></th><th scope="col" class="hl">Dépôt-vente</th><th scope="col">Reprise immédiate</th></tr></thead>
<tbody>
<tr><th scope="row">Prix obtenu</th><td>Proche du prix du marché</td><td class="alt">Plus bas, mais immédiat</td></tr>
<tr><th scope="row">Délai</th><td>Le temps de trouver un acheteur</td><td class="alt">Paiement sous {DELAI_PAIEMENT}</td></tr>
<tr><th scope="row">Annonces, appels, visites</th><td>Gérés par CANACARS</td><td class="alt">Aucun</td></tr>
<tr><th scope="row">Notre rémunération</th><td>{COMMISSION}, uniquement si vendu</td><td class="alt">Incluse dans l'offre</td></tr>
<tr><th scope="row">Idéal si</th><td><strong>Vous n'êtes pas pressé</strong></td><td><strong>Vous voulez vendre vite</strong></td></tr>
</tbody>
</table>
</div>
</div>
</section>

<section class="section" id="estimation">
<div class="container" style="display:flex;flex-wrap:wrap;gap:48px;align-items:flex-start">
<div style="flex:1 1 320px;display:flex;flex-direction:column;gap:16px">
<h2 class="section-title" style="font-size:40px">Demande de dépôt-vente</h2>
<p class="muted" style="font-size:16px">Estimation gratuite, réponse sous {DELAI_REPONSE}, sans engagement.</p>
<p style="font-size:15px">Plutôt une reprise immédiate ? <a href="contact.html">Appelez-nous</a>.</p>
<div style="background:var(--grey-50);border-radius:10px;padding:20px">
<p class="eyebrow" style="color:var(--grey-500);font-size:12px;margin-bottom:8px">Documents à prévoir</p>
<ul style="margin:0;padding-left:18px;font-size:14px;color:var(--grey-600)"><li>Carte grise</li><li>Contrôle technique de moins de 6 mois</li><li>Carnet d'entretien et factures</li><li>Pièce d'identité</li><li>Double des clés</li></ul>
</div>
</div>
<form class="form-card" style="flex:2 1 560px;min-width:0" data-form="estimation" data-subject="Nouvelle demande de dépôt-vente" aria-label="Demande de dépôt-vente">
<input type="hidden" name="_subject" value="Nouvelle demande de dépôt-vente">
<input type="hidden" name="origine" value="Page Vendre">
{HONEYPOT}
<div class="form-grid">
<label class="field">Plaque d'immatriculation<input type="text" name="plaque" placeholder="AB-123-CD" autocomplete="off"></label>
<label class="field">Marque et modèle<input type="text" name="modele" required></label>
<label class="field">Année<input type="text" name="annee" inputmode="numeric"></label>
<label class="field">Kilométrage<input type="text" name="kilometrage" inputmode="numeric" required></label>
<label class="field">Nom et prénom<input type="text" name="nom" required autocomplete="name"></label>
<label class="field">Téléphone<input type="tel" name="telephone" required autocomplete="tel"></label>
<label class="field">E-mail<input type="email" name="email" autocomplete="email"></label>
<label class="field">Prix souhaité (facultatif)<input type="text" name="prix_souhaite" inputmode="numeric"></label>
</div>
<label class="field">Message (état, options, entretien…)<textarea name="message" rows="4"></textarea></label>
{CONSENT}
<button class="btn btn-red btn-block" type="submit">Envoyer ma demande de dépôt-vente</button>
<p class="form-status"></p>
</form>
</div>
</section>

<section class="bg-grey section faq">
<div class="narrow">
<h2>Questions des vendeurs</h2>
<details><summary>Combien de temps dure le mandat ?</summary><p>[DURÉE DU MANDAT]</p></details>
<details><summary>Qui assure le véhicule pendant le dépôt ?</summary><p>[CONDITIONS D'ASSURANCE]</p></details>
<details><summary>Puis-je reprendre mon véhicule en cours de mandat ?</summary><p>[CONDITIONS DE RETRAIT]</p></details>
<details><summary>La reprise est-elle possible sans acheter chez vous ?</summary><p>Oui, nous rachetons votre véhicule avec ou sans achat chez CANACARS.</p></details>
</div>
</section>
""")

# ---------------------------------------------------------------- CONTACT
pages["contact.html"] = ("Contact – CANACARS Villejuif",
"Contactez CANACARS : show-room à Villejuif, téléphone et e-mail. Essai, reprise, dépôt-vente.",
f"""<section class="bg-black page-hero">
<div class="container"><h1>Contact</h1><p>Une question, un essai, une estimation : nous vous répondons rapidement.</p></div>
</section>
<div class="container contact-layout">
<div class="form-card" style="gap:20px">
<h2 style="font-size:24px;font-weight: 700">Comment pouvons-nous vous aider ?</h2>
<div class="features" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:20px">
<div class="feature"><h3>Un véhicule vous intéresse</h3><p>Essai, disponibilité, reprise : appelez-nous.</p><a class="btn btn-black" href="#coordonnees">Appeler {PHONE}</a></div>
<div class="feature"><h3>Vendre votre véhicule</h3><p>Dépôt-vente : estimation gratuite en quelques minutes.</p><a class="btn btn-red" href="vendre.html#estimation">Demande de dépôt-vente</a></div>
<div class="feature"><h3>Une autre question</h3><p>Écrivez-nous, nous répondons rapidement.</p><a class="btn btn-outline" href="mailto:{EMAIL}">Envoyer un e-mail</a></div>
</div>
</div>
<aside class="contact-aside">
<div class="info-card" id="coordonnees">
<div><span class="label">Téléphone</span><span class="phone">{PHONE}</span></div>
<div><span class="label">E-mail</span><a href="mailto:{EMAIL}">{EMAIL}</a></div>
<div><span class="label">Show-room</span><span>{ADDRESS}</span></div>
<div class="hours"><span class="label">Horaires</span>
<div><span>Lundi – vendredi</span><span>{HOURS_WEEK}</span></div>
<div><span>Samedi</span><span>{HOURS_SAT}</span></div>
<div style="color:#8A8A90"><span>Dimanche</span><span>[Fermé / sur rendez-vous]</span></div>
</div>
</div>
<p class="muted" style="font-size:14px">Accès : [MÉTRO / BUS / PARKING]</p>
</aside>
</div>
""")

# ---------------------------------------------------------------- LÉGAL
pages["mentions-legales.html"] = ("Mentions légales – CANACARS", "Mentions légales du site CANACARS.",
f"""<div class="legal">
<div><h1>Mentions légales</h1><p class="muted" style="margin-top:8px">Dernière mise à jour : [DATE]</p></div>
<section><h2>Éditeur du site</h2><p>CANACARS, société par actions simplifiée unipersonnelle (SASU) au capital de [CAPITAL] €<br>Siège social : 15 rue des Halles, 75001 Paris<br>SIREN 898 738 570 – RCS Paris<br>N° TVA intracommunautaire : [N° TVA]<br>Show-room : {ADDRESS}<br>Téléphone : {PHONE} – E-mail : {EMAIL}</p></section>
<section><h2>Directeur de la publication</h2><p>Frédéric Canario, en qualité de représentant légal de CANACARS.</p></section>
<section><h2>Hébergement</h2><p>Site hébergé par GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.<br>Formulaires traités par Formspree, Inc. (formspree.io), États-Unis.</p></section>
<section><h2>Annonces et prix</h2><p>Les annonces sont publiées à titre informatif et sous réserve de disponibilité. Les prix sont indiqués toutes taxes comprises, hors frais d'immatriculation sauf mention contraire. Seul le bon de commande signé fait foi. Les photos sont non contractuelles.</p></section>
<section><h2>Médiation de la consommation</h2><p>Conformément aux articles L.612-1 et suivants du Code de la consommation, le client peut recourir gratuitement au médiateur suivant : [NOM DU MÉDIATEUR, ADRESSE, SITE].</p></section>
<section><h2>Propriété intellectuelle</h2><p>L'ensemble des contenus du site (textes, photos, logo, mise en page) est la propriété de CANACARS, sauf mention contraire. Toute reproduction sans autorisation écrite est interdite.</p></section>
<section><h2>Données personnelles</h2><p>Le traitement des données collectées via les formulaires est décrit dans notre <a href="confidentialite.html">politique de confidentialité</a>.</p></section>
</div>
""")

pages["confidentialite.html"] = ("Politique de confidentialité – CANACARS", "Politique de confidentialité et traitement des données personnelles du site CANACARS.",
f"""<div class="legal">
<div><h1>Politique de confidentialité</h1><p class="muted" style="margin-top:8px">Dernière mise à jour : [DATE]</p></div>
<section><h2>Responsable du traitement</h2><p>CANACARS, SASU, 15 rue des Halles, 75001 Paris, SIREN 898 738 570. Contact : {EMAIL}.</p></section>
<section><h2>Données collectées</h2><p>Via les formulaires de demande de dépôt-vente et de demande d'essai : nom, prénom, téléphone, e-mail, informations sur votre véhicule (plaque, modèle, année, kilométrage) et le contenu de votre message.</p></section>
<section><h2>Finalités et base légale</h2><ul><li>Répondre à vos demandes et établir une estimation : mesures précontractuelles prises à votre demande.</li><li>Gérer la vente, le dépôt-vente ou la reprise : exécution du contrat.</li><li>Respecter nos obligations comptables et réglementaires : obligation légale.</li></ul></section>
<section><h2>Durée de conservation</h2><p>Demandes sans suite : 3 ans à compter du dernier contact. Clients : durée de la relation commerciale, puis durées légales de conservation (10 ans pour les pièces comptables).</p></section>
<section><h2>Destinataires et hébergement</h2><p>Vos données sont destinées à CANACARS et, si nécessaire, à ses prestataires techniques : GitHub, Inc. (hébergement du site) et Formspree, Inc. (transmission des formulaires par e-mail), situés aux États-Unis. Ces transferts sont encadrés par [GARANTIES APPLICABLES]. Vos données ne sont jamais vendues.</p></section>
<section><h2>Vos droits</h2><p>Vous disposez d'un droit d'accès, de rectification, d'effacement, d'opposition, de limitation et de portabilité de vos données. Pour les exercer : {EMAIL}. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).</p></section>
<section><h2>Cookies</h2><p>Le site n'utilise ni outil de mesure d'audience ni cookie publicitaire. Seules des ressources techniques nécessaires à son fonctionnement sont chargées (polices Google Fonts).</p></section>
</div>
""")

pages["404.html"] = ("Page introuvable – CANACARS", "Page introuvable.",
"""<section class="bg-black page-hero" style="padding:120px 0">
<div class="container"><h1>Page introuvable</h1><p>Cette page n'existe pas ou plus. Le véhicule a peut-être été vendu.</p>
<div class="hero-actions" style="margin-top:24px"><a class="btn btn-red" href="vehicules.html">Voir nos véhicules</a><a class="btn btn-ghost-dark" href="index.html">Accueil</a></div></div>
</section>
""")

for name, (title, desc, body) in pages.items():
    html = head(title, desc) + header(name) + body + FOOTER
    if name == "404.html":
        # GitHub Pages sert 404.html depuis n'importe quel chemin : chemins absolus
        html = html.replace('href="style.css?v=9"', 'href="/style.css"').replace('src="main.js"', 'src="/main.js"').replace('src="forms.js"', 'src="/forms.js"').replace('href="favicon.svg"', 'href="/favicon.svg"')
    (OUT / name).write_text(html, encoding="utf-8")
    print("écrit", name)
