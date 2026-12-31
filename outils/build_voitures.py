#!/usr/bin/env python3
"""Crée une page par véhicule publié : voitures/<id>.html, avec titre, description, prix, photo de
partage et données structurées, pour que Google et WhatsApp lisent l'annonce sans JavaScript.
Remplit aussi la liste de vehicules.html et ajoute les fiches à sitemap.xml.

Lancé toutes les 30 minutes par .github/workflows/voitures.yml. Usage : python3 outils/build_voitures.py [fichier.json]
Les règles de correction (année, Crit'Air, garantie 20 ans) reprennent celles de normalize() dans main.js."""
import datetime, hashlib, html, io, json, pathlib, re, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://canacars-automobiles.fr/"
DOSSIER, PARTAGE = ROOT / "voitures", ROOT / "images" / "voitures"
esc = lambda t: html.escape(str(t), quote=True)


def http(url, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (CANACARS)", **(headers or {})}), timeout=40) as r:
        return r.read()


def charger():
    if len(sys.argv) > 1:
        return json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    cfg = (ROOT / "config.js").read_text(encoding="utf-8")
    url = re.search(r"SUPABASE_URL:\s*'([^']+)'", cfg).group(1)
    cle = re.search(r"SUPABASE_ANON_KEY:\s*'([^']+)'", cfg).group(1)
    return json.loads(http(url + "/rest/v1/vehicules?select=*&publie=eq.true", {"apikey": cle}))


def normaliser(v):
    mec = str(v.get("mise_en_circulation") or "")
    if not v.get("annee") and (m := re.search(r"\d{4}", mec)):
        v["annee"] = int(m.group())
    crit = v.get("critair") or ""
    if v.get("energie") == "Électrique":
        v["critair"] = "Crit’Air 0 (électrique)"
    elif re.search(r"vert|électrique|\b0\b", crit, re.I):
        v["critair"] = "Crit’Air 1" if re.search("Essence|Hybride", v.get("energie") or "") and (v.get("annee") or 0) > 2010 else None
    t = datetime.date.today()
    limite = datetime.date(t.year - 20, t.month, min(t.day, 28) if t.month == 2 else t.day)
    if m := re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})", mec):
        v["garantie"] = (int(m[3]), int(m[2]), int(m[1])) >= (limite.year, limite.month, limite.day)
    else:
        v["garantie"] = not v.get("annee") or int(v["annee"]) >= limite.year
    if v.get("description"):  # anciennes annonces : le parc de Villejuif n'est plus utilisé
        v["description"] = re.sub(r" (?:dans|sur) notre parc de Villejuif", "", v["description"])
    if not v["garantie"] and v.get("description"):
        v["description"] = "\n".join(l for l in v["description"].split("\n") if "garantie" not in l.lower())
    return v


vendu = lambda v: bool((v.get("historique") or {}).get("vendu"))
nombre = lambda n: f"{int(n):,}".replace(",", " ")
titre = lambda v: f"{v['marque']} {v['modele']}"
page = lambda v: f"voitures/{v['id']}.html"


def version(v):
    ver, mot = v.get("version") or "", re.sub(r" ch\b", "", v.get("motorisation") or "", count=1)
    return ver if not mot or ver.startswith(mot) else f"{mot} {ver}".strip()


def photo_partage(v, manifeste):
    """Copie légère de la photo principale : WhatsApp ignore les images trop lourdes."""
    photos = v.get("photos") or []
    if not photos:
        return SITE + "images/partage.jpg"
    nom, cle = f"{v['id']}.jpg", hashlib.sha256(photos[0].encode()).hexdigest()[:12]
    if manifeste.get(nom) != cle or not (PARTAGE / nom).exists():
        try:
            from PIL import Image
            im = Image.open(io.BytesIO(http(photos[0]))).convert("RGB")
            im.thumbnail((1000, 1000))
            PARTAGE.mkdir(parents=True, exist_ok=True)
            im.save(PARTAGE / nom, quality=78, optimize=True, progressive=True)
            manifeste[nom] = cle
        except Exception as e:
            print("photo de partage impossible pour", v["id"], "-", type(e).__name__)
            return photos[0] if photos[0].startswith("https://") else SITE + "images/partage.jpg"
    return f"{SITE}images/voitures/{nom}?v={manifeste[nom]}"


def carte(v):
    ph = (v.get("photos") or ["/images/placeholder-voiture.svg"])[0]
    prix = "Vendu" if vendu(v) else nombre(v["prix"]) + " €" if v.get("prix") else "Prix sur demande"
    km = nombre(v["km"]) + " km" if v.get("km") is not None else ""
    pastille = '<span class="badge badge-sold">Vendu</span>' if vendu(v) else ""
    return (f'<a class="car-card{" is-sold" if vendu(v) else ""}" href="/{page(v)}"><span class="car-photo"><img src="{esc(ph)}" alt="{esc(titre(v))}" loading="lazy">{pastille}</span>'
            f'<span class="car-info"><span class="car-name">{esc(titre(v))}</span><span class="car-version">{esc(version(v))}</span>'
            f'<span class="car-line"><span>{km}</span><span>{esc(v.get("annee") or "")}</span></span><span class="car-price">{prix}</span></span></a>')


def fiche(modele, v, image):
    url = SITE + page(v)
    nom = " ".join(str(x) for x in (titre(v), version(v), v.get("annee")) if x)
    prix = nombre(v["prix"]) + " €" if v.get("prix") else None
    km = nombre(v["km"]) + " km" if v.get("km") is not None else None
    desc = f"{nom} d’occasion" + (f", {km}" if km else "") + (f", {v['energie'].lower()}" if v.get("energie") else "") + \
           (f", {prix}" if prix and not vendu(v) else "") + "." + (" Garantie 6 mois, essai" if v["garantie"] else " Essai") + " sur rendez-vous à Athis-Mons (91)."
    entete = f"{titre(v)} {v.get('annee') or ''}".strip() + " d’occasion – CANACARS"
    partage = nom + (" – Vendu" if vendu(v) else f" – {prix}" if prix else "")
    ld = {"@context": "https://schema.org", "@type": "Car", "name": nom, "url": url, "description": desc, "image": [image] + (v.get("photos") or [])[:4],
          "brand": {"@type": "Brand", "name": v["marque"]}, "model": v["modele"], "itemCondition": "https://schema.org/UsedCondition"}
    if v.get("annee"): ld["vehicleModelDate"] = str(v["annee"])
    if km: ld["mileageFromOdometer"] = {"@type": "QuantitativeValue", "value": v["km"], "unitCode": "KMT"}
    for cle, champ in (("fuelType", "energie"), ("vehicleTransmission", "boite"), ("color", "couleur")):
        if v.get(champ): ld[cle] = v[champ]
    if v.get("prix"):
        ld["offers"] = {"@type": "Offer", "price": v["prix"], "priceCurrency": "EUR", "url": url,
                        "availability": "https://schema.org/" + ("SoldOut" if vendu(v) else "InStock"), "seller": {"@type": "AutoDealer", "name": "CANACARS"}}
    # « < » neutralisé : une annonce ne peut pas refermer la balise script
    ldjson = json.dumps(ld, ensure_ascii=False).replace("<", "\\u003c")
    h = modele

    def rep(motif, val):
        nonlocal h
        h, n = re.subn(motif, lambda m: m.group(1) + val + m.group(2), h, count=1, flags=re.S)
        assert n == 1, motif

    rep(r"(<title>).*?(</title>)", esc(entete))
    rep(r'(<meta name="description" content=").*?(">)', esc(desc))
    rep(r'(<meta property="og:title" content=").*?(">)', esc(partage))
    rep(r'(<meta property="og:description" content=").*?(">)', esc(desc))
    rep(r'(<meta property="og:url" content=").*?(">)', url)
    rep(r'(<meta property="og:image" content=").*?(">)', esc(image))
    rep(r"()(</head>)", f'<link rel="canonical" href="{url}">\n<script type="application/ld+json">{ldjson}</script>\n')
    rep(r'(id="product")(>)', f' data-id="{v["id"]}"')
    span = lambda cle, val: rep(rf'(data-p="{cle}"[^>]*>).*?(</)', esc(val))
    span("crumb", titre(v)); span("brand", v["marque"]); span("title", v["modele"]); span("version", version(v))
    span("price", "Vendu" if vendu(v) else prix or "Prix sur demande"); span("ref", "Réf. " + v["id"]); span("desc", v.get("description") or "")
    if vendu(v): rep(r'(<span class="status-pill">).*?(</span>)', "Vendu")
    mec = v.get("mise_en_circulation")
    rep(r'(data-p="specs">)(</div>)', "".join(f"<div><span>{a}</span><strong>{esc(b)}</strong></div>" for a, b in
        (("Kilométrage", km), ("Mise en circulation" if mec else "Année", mec or v.get("annee")), ("Énergie", v.get("energie")), ("Boîte", v.get("boite")),
         ("Puissance", f"{v['puissance_ch']} ch" if v.get("puissance_ch") else None), ("Puissance fiscale", f"{v['puissance_fiscale']} CV" if v.get("puissance_fiscale") else None),
         ("Couleur", v.get("couleur")), ("Carrosserie", v.get("carrosserie")), ("Portes", v.get("portes")), ("Places", v.get("places"))) if b))
    rep(r'(data-p="equip">)(</ul>)', "".join(f"<li>{esc(e)}</li>" for e in v.get("equipements") or []))
    if v.get("photos"):
        rep(r'(data-p="photo" class="gallery-photo">)(</div>)', f'<img src="{esc(v["photos"][0])}" alt="{esc(titre(v))}">')
    if not v["garantie"]:
        rep(r'(<li data-p="garantie")(>)', " hidden")
    # la page est dans un sous-dossier : chemins absolus
    return re.sub(r'(href|src)="(?!https?:|/|#|tel:|mailto:|data:)', r'\1="/', h)


def main():
    liste = [normaliser(v) for v in charger() if v.get("publie") and re.fullmatch(r"[a-z0-9-]+", v.get("id") or "") and v.get("marque") and v.get("modele")]
    if not liste:
        sys.exit("Aucun véhicule reçu : rien n'est modifié.")
    liste.sort(key=lambda v: v.get("date_ajout") or "", reverse=True)
    liste.sort(key=vendu)
    modele = (ROOT / "vehicule.html").read_text(encoding="utf-8")
    fman = ROOT / "data" / "photos-partage.json"
    manifeste = json.loads(fman.read_text()) if fman.exists() else {}
    DOSSIER.mkdir(exist_ok=True)
    noms = set()
    for v in liste:
        (DOSSIER / f"{v['id']}.html").write_text(fiche(modele, v, photo_partage(v, manifeste)), encoding="utf-8")
        noms.add(v["id"])
    for d, ext in ((DOSSIER, "*.html"), (PARTAGE, "*.jpg")):
        for f in d.glob(ext):
            if f.stem not in noms: f.unlink()
    fman.write_text(json.dumps({k: x for k, x in sorted(manifeste.items()) if k[:-4] in noms}, indent=1) + "\n")
    # liste du stock lisible sans JavaScript
    cartes = [carte(v) for v in liste]
    if vendus := sum(map(vendu, liste)):
        cartes.insert(len(liste) - vendus, '<h2 class="sold-title">Véhicules vendus</h2>')
    p = ROOT / "vehicules.html"
    s, n = re.subn(r'(<div[^>]*id="stock-grid"[^>]*>).*?(</div><!--/stock-->|</div>)', lambda m: m.group(1) + "\n" + "\n".join(cartes) + "\n</div><!--/stock-->", p.read_text(encoding="utf-8"), count=1, flags=re.S)
    assert n == 1
    p.write_text(s, encoding="utf-8")
    p = ROOT / "sitemap.xml"
    s = re.sub(r"<url><loc>[^<]*/voitures/.*?</url>\n", "", p.read_text(encoding="utf-8"))
    p.write_text(s.replace("</urlset>", "".join(f"<url><loc>{SITE}{page(v)}</loc></url>\n" for v in liste if not vendu(v)) + "</urlset>"), encoding="utf-8")
    print(len(liste), "fiches écrites")


main()
