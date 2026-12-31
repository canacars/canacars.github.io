/* ==========================================================================
   CANACARS — JavaScript commun
   1. Menu mobile
   2. Données véhicules (data/vehicules.json)
   3. Mise en forme
   4. Carte véhicule
   5. Accueil : derniers véhicules + recherche rapide
   6. Page stock : filtres et tri
   7. Fiche véhicule
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 1. MENU MOBILE ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---------- ANCIENNES ADRESSES (page 404) ---------- */
  if (document.body.hasAttribute('data-404')) {
    var path = window.location.pathname;
    var car = path.match(/^\/voitures\/([a-z0-9-]+)(?:\.html)?$/);
    // Annonce toute récente dont la page n'est pas encore générée, ou véhicule retiré
    if (car) window.location.replace('/vehicule.html?id=' + car[1]);
    // Fiches de l'ancien site (/vehicule/peugeot-…)
    else if (/^\/(vehicules?|occasions)\//.test(path)) window.location.replace('/vehicules.html');
  }

  /* ---------- 2. DONNÉES ---------- */
  function loadVehicles() {
    var cfg = window.CANACARS_CONFIG || {};
    var fromSupabase = cfg.SUPABASE_URL && cfg.SUPABASE_URL !== 'A_CONFIGURER'
      ? fetch(cfg.SUPABASE_URL + '/rest/v1/vehicules?select=*&publie=eq.true', {
          headers: { apikey: cfg.SUPABASE_ANON_KEY }
        }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      : Promise.reject();
    return fromSupabase
      .catch(function () { return fetch('/data/vehicules.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }); })
      .then(function (list) {
        return soldLast(list.filter(function (v) { return v.publie; }).map(normalize)
          .sort(function (a, b) { return (b.date_ajout || '').localeCompare(a.date_ajout || ''); }));
      });
  }

  /* Corrige les oublis de saisie : année absente, Crit'Air incohérent avec l'énergie */
  function normalize(v) {
    var mec = String(v.mise_en_circulation || '').match(/\d{4}/);
    if (!v.annee && mec) v.annee = +mec[0];
    if (v.energie === 'Électrique') v.critair = 'Crit\u2019Air 0 (électrique)';
    else if (critLevel(v.critair) === 0) {
      // Seuls les véhicules électriques ou hydrogène ont le niveau 0 ; essence depuis 2011 : niveau 1
      v.critair = /Essence|Hybride/.test(v.energie || '') && v.annee > 2010 ? 'Crit\u2019Air 1' : null;
    }
    // Anciennes annonces : le parc de Villejuif n'est plus utilisé
    if (v.description) v.description = v.description.replace(/ (?:dans|sur) notre parc de Villejuif/g, '');
    // Garantie 6 mois : non applicable au-delà de 20 ans, y compris dans le texte de l'annonce
    v.garantie = underTwenty(v);
    if (!v.garantie && v.description) {
      v.description = v.description.split('\n').filter(function (l) { return !/garantie/i.test(l); }).join('\n');
    }
    return v;
  }
  function underTwenty(v) {
    var limit = new Date(); limit.setFullYear(limit.getFullYear() - 20);
    var d = String(v.mise_en_circulation || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (d) return new Date(+d[3], d[2] - 1, +d[1]) >= limit;
    return !v.annee || v.annee >= limit.getFullYear();
  }

  /* Véhicules vendus : restent visibles, avec une pastille « Vendu », toujours en bas de liste */
  function isSold(v) { return !!(v.historique && v.historique.vendu); }
  function soldLast(list) { return list.filter(function (v) { return !isSold(v); }).concat(list.filter(isSold)); }

  /* ---------- 3. MISE EN FORME ---------- */
  function fmtNumber(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function fmtPrice(v) { return v.prix ? fmtNumber(v.prix) + ' €' : 'Prix sur demande'; }
  function fmtKm(v) { return v.km != null ? fmtNumber(v.km) + ' km' : null; }
  // Page propre à chaque véhicule, générée par outils/build_voitures.py
  function pageUrl(v) { return '/voitures/' + encodeURIComponent(v.id) + '.html'; }
  function title(v) { return v.marque + ' ' + v.modele; }
  function meta(v) {
    return [v.annee, fmtKm(v), v.energie, v.boite === 'Automatique' ? 'Auto' : v.boite]
      .filter(Boolean).join(' · ');
  }
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function badgeFor(v) {
    if (isSold(v)) return el('span', { class: 'badge badge-sold', text: 'Vendu' });
    return v.garantie ? el('span', { class: 'badge', text: 'Garantie 6 mois' }) : null;
  }
  function photoOrPlaceholder(v, i) {
    var src = v.photos && v.photos[i || 0];
    if (src) return el('img', { src: src, alt: title(v) + (i ? ' – photo ' + (i + 1) : ''), loading: 'lazy' });
    return el('img', { src: '/images/placeholder-voiture.svg', alt: '', class: 'placeholder-car' });
  }

  /* ---------- 4. CARTE VÉHICULE ---------- */
  // « version » contient désormais la version complète (« 1.0 VTi 72 Allure ») ;
  // pour les anciennes annonces (finition seule), on la complète avec la motorisation.
  function versionText(v) {
    var ver = v.version || '', mot = (v.motorisation || '').replace(/ ch\b/, '');
    if (!mot || ver.indexOf(mot) === 0) return ver;
    return (mot + ' ' + ver).trim();
  }
  function card(v) {
    return el('a', { class: 'car-card' + (isSold(v) ? ' is-sold' : ''), href: pageUrl(v) }, [
      el('span', { class: 'car-photo' }, [photoOrPlaceholder(v, 0), isSold(v) ? badgeFor(v) : null]),
      el('span', { class: 'car-info' }, [
        isSold(v) ? null : badgeFor(v),
        el('span', { class: 'car-name' }, [document.createTextNode(v.marque + ' '), el('span', { class: 'car-model', text: v.modele })]),
        el('span', { class: 'car-version', text: versionText(v) || [v.energie, v.boite].filter(Boolean).join(' · ') }),
        el('span', { class: 'car-line' }, [el('span', { text: fmtKm(v) || '' }), el('span', { text: v.annee ? String(v.annee) : '' })]),
        el('span', { class: 'car-price', text: isSold(v) ? 'Vendu' : fmtPrice(v) })
      ])
    ]);
  }
  function renderGrid(container, list) {
    container.innerHTML = '';
    if (!list.length) {
      container.appendChild(el('p', { class: 'empty-state', text: 'Aucun véhicule ne correspond à votre recherche pour le moment. Contactez-nous : nous recevons de nouveaux véhicules chaque semaine.' }));
      return;
    }
    list.forEach(function (v) { container.appendChild(card(v)); });
  }
  /* ---------- 5. ACCUEIL ---------- */
  var latest = document.getElementById('latest-cars');
  if (latest) {
    loadVehicles().then(function (list) {
      // Section titrée « Garantis 6 mois » : véhicules garantis uniquement
      renderGrid(latest, list.filter(function (v) { return v.garantie; }).slice(0, 12));
      // Toujours des lignes complètes : 2 lignes sur grand écran, 6 véhicules sur mobile et tablette
      function fullRows() {
        var cols = getComputedStyle(latest).gridTemplateColumns.split(' ').length;
        var n = cols > 2 ? cols * 2 : 6;
        latest.querySelectorAll('.car-card').forEach(function (c, i) { c.style.display = i < n ? '' : 'none'; });
      }
      fullRows();
      window.addEventListener('resize', fullRows);
      var brandSelect = document.getElementById('qs-marque');
      if (brandSelect) fillBrands(brandSelect, list);
    }).catch(function () { latest.textContent = ''; });
  }
  var quick = document.getElementById('quick-search');
  if (quick) {
    quick.addEventListener('submit', function (e) {
      e.preventDefault();
      var p = new URLSearchParams();
      ['marque', 'budget', 'carrosserie'].forEach(function (k) {
        var val = quick.elements[k].value;
        if (val) p.set(k, val);
      });
      window.location.href = '/vehicules.html' + (p.toString() ? '?' + p.toString() : '');
    });
  }
  function fillBrands(select, list) {
    var brands = Array.from(new Set(list.map(function (v) { return v.marque; }))).sort();
    brands.forEach(function (b) { select.appendChild(el('option', { value: b, text: b })); });
  }

  /* ---------- 6. PAGE STOCK ---------- */
  var stock = document.getElementById('stock-grid');
  if (stock) {
    var form = document.getElementById('filters');
    var countEls = document.querySelectorAll('[data-count]');
    var sortSel = document.getElementById('sort');
    var all = [];
    var params = new URLSearchParams(window.location.search);

    loadVehicles().then(function (list) {
      all = list;
      fillBrands(form.elements.marque, list);
      if (params.get('marque')) form.elements.marque.value = params.get('marque');
      if (params.get('budget')) form.elements.prixmax.value = params.get('budget');
      if (params.get('carrosserie')) {
        var chip = form.querySelector('[data-body="' + params.get('carrosserie') + '"]');
        if (chip) chip.setAttribute('aria-pressed', 'true');
      }
      apply();
    });

    form.addEventListener('input', apply);
    form.addEventListener('change', apply);
    sortSel.addEventListener('change', apply);
    form.querySelectorAll('[data-body]').forEach(function (b) {
      b.addEventListener('click', function () {
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        apply();
      });
    });
    form.addEventListener('reset', function () {
      form.querySelectorAll('[data-body]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
      setTimeout(apply, 0);
    });

    // Mobile : filtres repliés derrière un bouton
    var fBtn = document.querySelector('.filters-toggle');
    function toggleFilters(open) {
      form.classList.toggle('open', open);
      fBtn.setAttribute('aria-expanded', String(open));
      fBtn.textContent = open ? 'Masquer les filtres' : 'Filtrer les véhicules';
    }
    if (fBtn) {
      fBtn.addEventListener('click', function () { toggleFilters(!form.classList.contains('open')); });
      form.querySelector('.filters-close').addEventListener('click', function () { toggleFilters(false); fBtn.scrollIntoView({ block: 'center' }); });
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); });

    function checked(name) {
      return Array.from(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (i) { return i.value; });
    }
    function apply() {
      var f = form.elements;
      var min = parseInt(f.prixmin.value.replace(/\D/g, ''), 10) || 0;
      var max = parseInt(f.prixmax.value.replace(/\D/g, ''), 10) || Infinity;
      var kmMax = parseInt(f.kmmax.value, 10) || Infinity;
      var bodies = Array.from(form.querySelectorAll('[data-body][aria-pressed="true"]')).map(function (b) { return b.getAttribute('data-body'); });
      var energies = checked('energie');
      var boites = checked('boite');
      var types = checked('type');
      var list = all.filter(function (v) {
        if (f.marque.value && v.marque !== f.marque.value) return false;
        if (v.prix && (v.prix < min || v.prix > max)) return false;
        if (!v.prix && (min > 0 || max !== Infinity)) return false;
        if (v.km != null && v.km > kmMax) return false;
        if (bodies.length && bodies.indexOf(v.carrosserie) === -1) return false;
        if (energies.length && energies.indexOf(v.energie) === -1) return false;
        if (boites.length && boites.indexOf(v.boite) === -1) return false;
        if (types.length && types.indexOf(v.type) === -1) return false;
        return true;
      });
      var s = sortSel.value;
      list = list.slice().sort(function (a, b) {
        if (s === 'prix-asc') return (a.prix || Infinity) - (b.prix || Infinity);
        if (s === 'prix-desc') return (b.prix || 0) - (a.prix || 0);
        if (s === 'km') return (a.km || 0) - (b.km || 0);
        return (b.date_ajout || '').localeCompare(a.date_ajout || '');
      });
      list = soldLast(list);
      countEls.forEach(function (c) { c.textContent = list.filter(function (x) { return !isSold(x); }).length; });
      renderGrid(stock, list);
      // Séparation entre les véhicules disponibles et les véhicules vendus
      var firstSold = stock.querySelector('.car-card.is-sold');
      if (firstSold) stock.insertBefore(el('h2', { class: 'sold-title', text: 'Véhicules vendus' }), firstSold);
    }
  }

  /* ---------- 7. FICHE VÉHICULE ---------- */
  var product = document.getElementById('product');
  if (product) {
    var id = product.getAttribute('data-id') || new URLSearchParams(window.location.search).get('id');
    loadVehicles().then(function (list) {
      var v = list.filter(function (x) { return x.id === id; })[0];
      if (!v) {
        product.innerHTML = '';
        document.querySelectorAll('.similar-band, .faq').forEach(function (n) { (n.closest('section') || n).hidden = true; });
        product.appendChild(el('div', { class: 'empty-state' }, [
          el('p', { text: 'Ce véhicule n’est plus disponible. ' }),
          el('a', { href: '/vehicules.html', text: 'Voir tous nos véhicules' })
        ]));
        return;
      }
      fillProduct(v, list);
    });
  }

  function critLevel(c) {
    if (!c) return null;
    if (/vert|électrique|\b0\b/i.test(c)) return 0;
    var m = String(c).match(/[1-5]/);
    return m ? +m[0] : null;
  }
  function setText(sel, text) {
    var n = document.querySelector(sel);
    if (n) n.textContent = text;
  }
  // ---------------------------------------------------------- Financement
  function finCalc(F, prix, apport, n) {
    var capital = prix - apport;
    var fd = F.fraisDossierPct != null ? Math.round(capital * F.fraisDossierPct) / 100 : F.fraisDossier;
    var P = capital + fd;
    var r = F.tauxDebiteur / 100 / 12;
    var m = Math.round(P * r / (1 - Math.pow(1 + r, -n)) * 100) / 100;
    // TAEG : taux annuel t tel que capital versé = somme des échéances actualisées
    var lo = 0, hi = 1;
    for (var k = 0; k < 80; k++) {
      var t = (lo + hi) / 2, pv = 0;
      for (var i = 1; i <= n; i++) pv += m / Math.pow(1 + t, i / 12);
      if (pv > capital) lo = t; else hi = t;
    }
    var ass = Math.round(P * F.assuranceDI) / 100;
    return { capital: capital, m: m, taeg: lo * 100, total: m * n, cout: m * n - capital, ass: ass, fd: fd };
  }
  /* Volets de la fiche : un lien #financement ou #demande ouvre le volet concerné */
  function openTarget(id) {
    var t = document.getElementById(id); if (!t) return false;
    var d = t.closest('details') || t.querySelector('details'); if (!d) return false;
    d.open = true;
    d.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }
  if (document.getElementById('product')) document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && openTarget(a.getAttribute('href').slice(1))) e.preventDefault();
  });
  function setupFinancement(v) {
    var F = (window.CANACARS_CONFIG || {}).FINANCEMENT;
    var sec = document.getElementById('financement');
    if (!F || !sec || isSold(v) || !v.prix || v.prix < F.prixMin) return;
    var an = parseInt(v.annee, 10);
    if (an && new Date().getFullYear() - an > F.ageMax) return;
    var maxApport = Math.floor((v.prix - F.montantMin) / 100) * 100;
    if (maxApport < 0) return;
    var eur = function (x, d) { return x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' €'; };
    var pct = function (x, d) { return x.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: d || 2 }) + ' %'; };
    var range = sec.querySelector('.fin-range'), apVal = sec.querySelector('.fin-apport-val');
    var ass = sec.querySelector('.fin-ass'), dz = sec.querySelector('.fin-durees');
    range.max = maxApport;
    range.value = Math.min(maxApport, Math.round(v.prix * 0.2 / 500) * 500);
    var n = F.dureeDefaut;
    F.durees.forEach(function (d) {
      var b = el('button', { type: 'button', role: 'radio', 'aria-checked': String(d === n), class: 'fin-dur' + (d === n ? ' on' : ''), text: d + ' mois' });
      b.addEventListener('click', function () {
        n = d;
        dz.querySelectorAll('.fin-dur').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
        render();
      });
      dz.appendChild(b);
    });
    var res;
    function render() {
      var apport = parseInt(range.value, 10) || 0;
      apVal.textContent = eur(apport, 0);
      res = finCalc(F, v.prix, apport, n);
      var mens = res.m + (ass.checked ? res.ass : 0);
      sec.querySelector('.fin-mens').innerHTML = eur(mens, 2) + '<small> /mois × ' + n + '</small>';
      sec.querySelector('.fin-taeg').textContent = 'TAEG fixe ' + pct(res.taeg);
      var rows = [['Montant financé', eur(res.capital, 0)]];
      if (ass.checked) rows.push(['Dont assurance facultative', '≈ ' + eur(res.ass, 2) + ' /mois']);
      var dl = sec.querySelector('.fin-detail'); dl.innerHTML = '';
      rows.forEach(function (r) { dl.appendChild(el('dt', { text: r[0] })); dl.appendChild(el('dd', { text: r[1] })); });
      dl.appendChild(el('dt', { class: 'fin-note', text: 'Simulation indicative, montant définitif selon votre dossier.' }));
      sec.querySelector('.fin-legal').innerHTML =
        'Exemple pour un véhicule à ' + eur(v.prix, 0) + ' avec un apport de ' + eur(apport, 0) + ' : crédit affecté de ' + eur(res.capital, 2) +
        ' sur ' + n + ' mois, ' + n + ' mensualités de ' + eur(res.m, 2) + ' hors assurance facultative. Taux débiteur fixe ' + pct(F.tauxDebiteur, 3) +
        ', <b>TAEG fixe ' + pct(res.taeg) + '</b>. Frais de dossier de ' + eur(res.fd, 2) + ' inclus. Coût total du crédit ' + eur(res.cout, 2) +
        ', montant total dû ' + eur(res.total, 2) + '. Simulation indicative, sans valeur d\'offre, sous réserve d\'étude et d\'acceptation du dossier par ' + F.preteur +
        '. Le montant de l\'assurance facultative est une estimation. Vous disposez d\'un délai de rétractation de 14 jours. CANACARS intervient en qualité d\'intermédiaire de crédit, sans agir en qualité de prêteur' +
        (F.orias ? ' (ORIAS n° ' + F.orias + ').' : '.');
    }
    range.addEventListener('input', render);
    ass.addEventListener('change', render);
    sec.querySelector('.fin-cta').addEventListener('click', function () {
      var msg = document.querySelector('#demande textarea[name="message"]');
      if (msg) msg.value = 'Demande de financement : apport ' + eur(parseInt(range.value, 10) || 0, 0) + ', durée ' + n + ' mois, mensualité estimée ' + eur(res.m, 2) + ' (hors assurance).';
      var f = document.getElementById('demande');
      if (f) { openTarget('demande'); var nom = f.querySelector('input[name="nom"]'); if (nom) setTimeout(function () { nom.focus({ preventScroll: true }); }, 400); }
    });
    render();
    sec.hidden = false;
    var link = document.querySelector('.fin-link'); if (link) link.hidden = false;
  }

  /* Référencement : description, adresse canonique et données structurées propres au véhicule */
  function seoVehicle(v) {
    var url = 'https://canacars-automobiles.fr' + pageUrl(v);
    var name = [title(v), versionText(v), v.annee].filter(Boolean).join(' ');
    var desc = name + ' d\u2019occasion' + (v.km != null ? ', ' + fmtKm(v) : '') + (v.energie ? ', ' + v.energie.toLowerCase() : '') +
      (v.prix && !isSold(v) ? ', ' + fmtPrice(v) : '') + '.' + (v.garantie ? ' Garantie 6 mois, essai' : ' Essai') + ' sur rendez-vous à Athis-Mons (91).';
    var m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute('content', desc);
    // Page déjà complète (voitures/…) : on ne double pas les balises
    if (document.querySelector('link[rel="canonical"]')) return;
    document.head.appendChild(el('link', { rel: 'canonical', href: url }));
    var data = {
      '@context': 'https://schema.org', '@type': 'Car', name: name, url: url, description: desc,
      image: (v.photos || []).slice(0, 5), brand: { '@type': 'Brand', name: v.marque }, model: v.modele,
      itemCondition: 'https://schema.org/UsedCondition'
    };
    if (v.annee) data.vehicleModelDate = String(v.annee);
    if (v.km != null) data.mileageFromOdometer = { '@type': 'QuantitativeValue', value: v.km, unitCode: 'KMT' };
    if (v.energie) data.fuelType = v.energie;
    if (v.boite) data.vehicleTransmission = v.boite;
    if (v.couleur) data.color = v.couleur;
    if (v.prix) data.offers = {
      '@type': 'Offer', price: v.prix, priceCurrency: 'EUR', url: url,
      availability: 'https://schema.org/' + (isSold(v) ? 'SoldOut' : 'InStock'),
      seller: { '@type': 'AutoDealer', name: 'CANACARS' }
    };
    var tag = el('script', { type: 'application/ld+json' });
    tag.textContent = JSON.stringify(data);
    document.head.appendChild(tag);
  }

  function fillProduct(v, list) {
    // Contenu pré-rempli pour Google : remplacé par les données du moment
    ['specs', 'history', 'equip'].forEach(function (k) { document.querySelector('[data-p="' + k + '"]').innerHTML = ''; });
    document.querySelector('[data-p="highlights"] ul').innerHTML = '';
    document.title = title(v) + ' ' + (v.annee || '') + ' d\u2019occasion – CANACARS';
    seoVehicle(v);
    setText('[data-p="brand"]', v.marque);
    if (isSold(v)) {
      var sp = document.querySelector('.status-pill');
      if (sp) { sp.textContent = 'Vendu'; sp.classList.add('is-sold'); }
      document.body.classList.add('vehicle-sold');
    }
    setText('[data-p="title"]', v.modele);
    setText('[data-p="crumb"]', title(v));
    var vt = versionText(v);
    setText('[data-p="version"]', vt);
    setText('[data-p="price"]', isSold(v) ? 'Vendu' : fmtPrice(v));
    setText('[data-p="ref"]', 'Réf. ' + v.id);
    setText('[data-p="faq-dispo"]', 'Le véhicule ' + title(v) + ' ' + (v.annee || '') + ' est-il toujours disponible ?');
    setText('[data-p="desc"]', v.description || '');
    var vehInput = document.querySelector('input[name="vehicule"]');
    if (vehInput) vehInput.value = title(v) + ' ' + (v.annee || '') + ', ' + (fmtKm(v) || '') + ' (réf. ' + v.id + ')';
    var mail = document.querySelector('[data-p="mailto"]');
    if (mail) mail.href = mail.getAttribute('href') + '?subject=' + encodeURIComponent('Demande sur ' + title(v) + ' ' + (v.annee || '') + ' (réf. ' + v.id + ')');

    // WhatsApp : message prérempli avec le véhicule et le lien de l'annonce
    var waText = 'Bonjour, je suis intéressé(e) par votre ' + [title(v), versionText(v), v.annee].filter(Boolean).join(' ') +
      (v.prix && !isSold(v) ? ' à ' + fmtPrice(v) : '') + '. Est-il toujours disponible ?\n' +
      'https://canacars-automobiles.fr' + pageUrl(v);
    document.querySelectorAll('[data-whatsapp]').forEach(function (a) {
      a.href = a.getAttribute('href') + '?text=' + encodeURIComponent(waText);
    });

    // Infos clés
    var specs = [
      ['Kilométrage', fmtKm(v)], [v.mise_en_circulation ? 'Mise en circulation' : 'Année', v.mise_en_circulation || v.annee],
      ['Énergie', v.energie], ['Boîte', v.boite],
      ['Puissance', v.puissance_ch ? v.puissance_ch + ' ch' : null], ['Puissance fiscale', v.puissance_fiscale ? v.puissance_fiscale + ' CV' : null],
      ['Couleur', v.couleur], ['Carrosserie', v.carrosserie],
      ['Portes', v.portes], ['Places', v.places]
    ].filter(function (s) { return s[1]; });
    var grid = document.querySelector('[data-p="specs"]');
    specs.forEach(function (s) {
      grid.appendChild(el('div', {}, [el('span', { text: s[0] }), el('strong', { text: String(s[1]) })]));
    });

    // Pastille Crit'Air (discrète, à côté de « Disponible »)
    var cb = document.querySelector('[data-p="critair"]');
    var cl = critLevel(v.critair);
    if (cb && cl !== null) {
      cb.querySelector('.critair-dot').textContent = String(cl);
      cb.querySelector('.critair-txt').textContent = 'Crit\u2019Air ' + cl;
      cb.className = 'critair-badge critair-' + cl;
      cb.title = 'Vignette Crit\u2019Air ' + cl;
      cb.hidden = false;
    }

    // Points forts (options cochées dans l'espace pro)
    var h = v.historique || {};
    var hl = document.querySelector('[data-p="highlights"]');
    if (hl && h.options && h.options.length) {
      var ul = hl.querySelector('ul');
      h.options.forEach(function (o) { ul.appendChild(el('li', { text: o })); });
      hl.hidden = false;
    }

    // Historique
    var hist = [
      ['Première main', h.proprietaires === '1re main' ? 'Oui' : h.proprietaires],
      ['Carnet d’entretien', h.entretien], ['Rapport Histovec', h.histovec || 'Disponible sur demande']
    ].filter(function (s) { return s[1]; });
    var histGrid = document.querySelector('[data-p="history"]');
    if (hist.length) hist.forEach(function (s) {
      histGrid.appendChild(el('div', {}, [el('span', { text: s[0] }), el('strong', { text: s[1] })]));
    }); else histGrid.closest('section').hidden = true;

    // Équipements
    var eq = document.querySelector('[data-p="equip"]');
    if (v.equipements && v.equipements.length) {
      v.equipements.forEach(function (e) { eq.appendChild(el('li', { text: e })); });
      eq.closest('details').querySelector('summary span').appendChild(el('span', { class: 'f-count', text: String(v.equipements.length) }));
    }
    else eq.closest('section').hidden = true;

    // Badge
    var row = document.querySelector('.status-row');
    var bdg = badgeFor(v);
    if (row && bdg && !isSold(v)) row.appendChild(bdg);
    var gar = document.querySelector('[data-p="garantie"]');
    if (gar && !v.garantie) gar.hidden = true;

    // Galerie
    var photos = v.photos || [];
    var current = 0;
    var holder = document.querySelector('[data-p="photo"]');
    var count = document.querySelector('.gallery-count');
    var openBtn = document.querySelector('.gallery-open');
    var thumbs = document.querySelector('.thumbs');
    var lb = document.getElementById('lightbox');
    var lbImg = lb.querySelector('img');
    var lbCount = lb.querySelector('.lb-count');
    var lbCap = lb.querySelector('.lb-caption');
    var lastFocus = null;
    // La visionneuse sert à la galerie et aux photos des défauts
    var lbItems = [], lbIdx = 0, lbMode = 'gallery';
    var defauts = ((v.historique || {}).defauts || []).filter(function (d) { return d && d.url; });
    function show(i) {
      current = (i + photos.length) % photos.length;
      holder.innerHTML = '';
      holder.appendChild(photoOrPlaceholder(v, current));
      thumbs.querySelectorAll('button').forEach(function (b, j) { b.setAttribute('aria-current', j === current ? 'true' : 'false'); });
      // Garde la miniature active visible, sans faire défiler la page
      var on = thumbs.children[current];
      if (on) thumbs.scrollTo({ left: on.offsetLeft - (thumbs.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
    }
    function lbShow() {
      var it = lbItems[lbIdx];
      lbImg.src = it.src;
      lbImg.alt = it.cap || (title(v) + ' – photo ' + (lbIdx + 1));
      lbCount.textContent = (lbMode === 'defauts' ? 'Défaut ' : '') + (lbIdx + 1) + ' / ' + lbItems.length;
      lbCap.textContent = it.cap || '';
      lbCap.hidden = !it.cap;
      lb.querySelectorAll('.lb-nav').forEach(function (n) { n.hidden = lbItems.length < 2; });
    }
    function lbMove(d) { lbIdx = (lbIdx + d + lbItems.length) % lbItems.length; lbShow(); }
    function openLb(mode, i) {
      lbMode = mode;
      lbItems = mode === 'defauts'
        ? defauts.map(function (d) { return { src: d.url, cap: d.legende }; })
        : photos.map(function (src) { return { src: src }; });
      lbIdx = i != null ? i : (mode === 'gallery' ? current : 0);
      lastFocus = document.activeElement;
      lb.hidden = false;
      lb.classList.toggle('is-defauts', mode === 'defauts');
      document.body.style.overflow = 'hidden';
      lbShow();
      lb.querySelector('.lb-close').focus();
    }
    function closeLb() {
      lb.hidden = true;
      document.body.style.overflow = '';
      if (lbMode === 'gallery' && photos.length) show(lbIdx);
      if (lastFocus) lastFocus.focus();
    }
    lb.querySelector('.lb-close').addEventListener('click', closeLb);
    lb.querySelector('.lb-nav.prev').addEventListener('click', function () { lbMove(-1); });
    lb.querySelector('.lb-nav.next').addEventListener('click', function () { lbMove(1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
    // Balayage au doigt dans la visionneuse : la photo suit le doigt, puis la suivante arrive
    var lbFig = lb.querySelector('.lb-figure');
    var sw = null, swBusy = false;
    var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function lbSlide(x, ms) {
      lbFig.style.transition = ms && !calme ? 'transform ' + ms + 'ms ease-out' : 'none';
      lbFig.style.transform = x ? 'translateX(' + x + 'px)' : '';
    }
    function lbPreload() {
      [1, -1].forEach(function (d) { new Image().src = lbItems[(lbIdx + d + lbItems.length) % lbItems.length].src; });
    }
    function lbSwipe(d) {
      var w = window.innerWidth;
      swBusy = true;
      lbSlide(-d * w, 160);
      setTimeout(function () {
        if (lb.hidden) { lbSlide(0); swBusy = false; return; }
        lbMove(d);
        lbSlide(d * w);
        var fait = false;
        var entre = function () {
          if (fait) return;
          fait = true;
          void lbFig.offsetWidth; // applique la position de départ avant l'animation
          lbSlide(0, 200);
          swBusy = false;
          if (!lb.hidden) lbPreload();
        };
        if (lbImg.complete) entre();
        else {
          lbImg.addEventListener('load', entre, { once: true });
          lbImg.addEventListener('error', entre, { once: true });
          setTimeout(entre, 1500);
        }
      }, calme ? 0 : 160);
    }
    lb.addEventListener('touchstart', function (e) {
      // Deux doigts ou photo déjà zoomée : on laisse le zoom du téléphone agir
      var zoom = window.visualViewport && window.visualViewport.scale > 1.05;
      if (e.touches.length > 1 || zoom || swBusy || lbItems.length < 2) {
        if (sw && sw.h) lbSlide(0, 200);
        sw = null;
        return;
      }
      sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), dx: 0, h: false };
      lbPreload();
    }, { passive: true });
    lb.addEventListener('touchmove', function (e) {
      if (!sw) return;
      var dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
      if (!sw.h) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
        sw.h = true;
      }
      if (e.cancelable) e.preventDefault();
      sw.dx = dx;
      lbSlide(dx);
    }, { passive: false });
    lb.addEventListener('touchend', function () {
      if (!sw) return;
      var s = sw;
      sw = null;
      if (!s.h) return;
      var rapide = Date.now() - s.t < 300 && Math.abs(s.dx) > 25;
      if (rapide || Math.abs(s.dx) > window.innerWidth * 0.2) lbSwipe(s.dx < 0 ? 1 : -1);
      else lbSlide(0, 200);
    });
    lb.addEventListener('touchcancel', function () { if (sw && sw.h) lbSlide(0, 200); sw = null; });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') lbMove(-1);
      else if (e.key === 'ArrowRight') lbMove(1);
    });
    if (photos.length) {
      photos.forEach(function (src, i) {
        // Tec3h fournit une version réduite : évite de charger 20 photos pleine taille
        var b = el('button', { type: 'button', 'aria-label': 'Afficher la photo ' + (i + 1) }, [el('img', { src: src.replace('/l2560/', '/l320/'), alt: '', loading: 'lazy' })]);
        b.addEventListener('click', function () { show(i); });
        thumbs.appendChild(b);
      });
      document.querySelectorAll('.f-strip-nav').forEach(function (n) {
        n.hidden = photos.length < 6;
        n.addEventListener('click', function () { thumbs.scrollBy({ left: (n.classList.contains('prev') ? -1 : 1) * thumbs.clientWidth * 0.8, behavior: 'smooth' }); });
      });
      count.textContent = 'Voir la galerie · ' + photos.length;
      openBtn.addEventListener('click', function () { openLb('gallery'); });
      holder.addEventListener('click', function () { openLb('gallery'); });
      document.querySelector('.gallery-nav.prev').addEventListener('click', function () { show(current - 1); });
      document.querySelector('.gallery-nav.next').addEventListener('click', function () { show(current + 1); });
      if (photos.length < 2) document.querySelectorAll('.gallery-nav').forEach(function (b) { b.hidden = true; });
      show(0);
    } else {
      holder.appendChild(photoOrPlaceholder(v, 0));
      holder.style.cursor = 'default';
      openBtn.hidden = true;
      document.querySelectorAll('.gallery-nav').forEach(function (b) { b.hidden = true; });
    }

    // Photos des défauts : bouton sous la galerie
    var defBox = document.querySelector('[data-p="defauts"]');
    if (defBox && defauts.length && !isSold(v)) {
      var strip = defBox.querySelector('.def-strip');
      defauts.slice(0, 4).forEach(function (d, i) {
        var b = el('button', { type: 'button', 'aria-label': 'Voir le défaut ' + (i + 1) + (d.legende ? ' : ' + d.legende : '') }, [el('img', { src: d.url, alt: '', loading: 'lazy' })]);
        b.addEventListener('click', function () { openLb('defauts', i); });
        strip.appendChild(b);
      });
      var btn = defBox.querySelector('.def-btn');
      btn.querySelector('span').textContent = 'Voir les défauts (' + defauts.length + ')';
      btn.addEventListener('click', function () { openLb('defauts', 0); });
      defBox.hidden = false;
      var sec = defBox.closest('.def-section'); if (sec) sec.hidden = false;
    }

    setupFinancement(v);

    // Similaires
    var sim = document.getElementById('similar-cars');
    var others = list.filter(function (x) { return x.id !== v.id && !isSold(x); })
      .sort(function (a, b) { return (a.carrosserie === v.carrosserie ? -1 : 0) - (b.carrosserie === v.carrosserie ? -1 : 0); })
      .slice(0, 4);
    if (others.length) renderGrid(sim, others); else sim.closest('section').hidden = true;
  }
})();
