/* ==========================================================================
   CANACARS — Espace pro, partie « Gestion » (privée) : clients et mandats de dépôt-vente
   Tables Supabase : public.clients, public.mandats (voir outils/gestion.sql)
   Aucune de ces données n'est lisible depuis le site public (RLS : équipe connectée uniquement).
   ========================================================================== */
(function () {
  'use strict';
  var A = window.CANACARS_ADMIN;
  if (!A) return;
  var api = A.api, el = A.el, $ = A.$, $$ = A.$$, fmtNum = A.fmtNum, int = A.int, txt = A.txt, status = A.status;

  var SOCIETE = {
    nom: 'CANACARS', forme: 'SASU', siren: '898 738 570', adresse: '15 rue des Halles, 75001 Paris',
    representant: 'Frédéric Canario, gérant', tel: '06 95 96 76 86', email: 'canacars.contact@gmail.com', site: 'canacars.github.io'
  };
  var VIEWS = { mandats: '#view-mandats', mandat: '#view-mandat', clients: '#view-clients', client: '#view-client' };
  var clients = [], mandats = [], editingM = null, editingC = null, afterClientSave = null, presetNext = null;

  /* ---------- utilitaires ---------- */
  function eur(n) { return n == null || n === '' ? '–' : fmtNum(n) + ' €'; }
  function frDate(d) { return d ? d.split('-').reverse().join('/') : '–'; }
  // Lieu de signature : Villejuif jusqu'au 31/12/2026, Athis-Mons ensuite (les anciens documents réimprimés gardent leur lieu)
  function lieuSignature(d) { return d && d < '2027-01-01' ? 'Villejuif' : 'Athis-Mons'; }
  function today() { return new Date().toISOString().slice(0, 10); }
  function addMonths(d, n) { var x = new Date(d + 'T12:00:00'); x.setMonth(x.getMonth() + (+n || 0)); return x.toISOString().slice(0, 10); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function commissionFor(prix) { return prix && prix >= 25000 ? 1500 : 990; }
  function clientName(c) { if (!c) return '–'; return c.type === 'professionnel' && c.societe ? c.societe : [c.prenom, (c.nom || '').toUpperCase()].filter(Boolean).join(' '); }
  function clientById(id) { return clients.filter(function (c) { return c.id === id; })[0]; }
  var STATUTS = { en_cours: ['pill-on', 'En cours'], vendu: ['pill-sold', 'Vendu'], retire: ['pill-off', 'Retiré'], expire: ['pill-off', 'Expiré'] };
  function setupError(e) {
    if (/relation|does not exist|PGRST205|schema cache/i.test(e.message)) { $('#g-setup').hidden = false; return true; }
    return false;
  }

  /* ---------- navigation ---------- */
  window.CANACARS_GESTION = {
    mailMenuForAnnonce: function (btn, v) { mailMenuForAnnonce(btn, v); },
    /* Pour les notifications du tableau de bord */
    data: function (vehicules) { if (vehicules) annoncesCache = vehicules; return loadAll().then(function () { return { mandats: mandats, clients: clients }; }); },
    clientName: function (c) { return clientName(c); },
    openMail: function (btn, m, prix) { if (menuEl) { closeMenu(); return; } showMailMenu(btn, m, clientById(m.client_id), prix); },
    openRachat: function (m, prix) { rachatDialog(m, clientById(m.client_id), prix); },
    addMonths: function (d, n) { return addMonths(d, n); },
    hideAll: function () { Object.keys(VIEWS).forEach(function (k) { $(VIEWS[k]).hidden = true; }); $('#g-setup').hidden = true; },
    show: function (view, id) {
      $(VIEWS[view]).hidden = false;
      if (view === 'mandats') loadMandats();
      else if (view === 'clients') loadClients();
      else if (view === 'mandat') openMandat(id);
      else if (view === 'client') openClient(id);
    }
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-gnew]');
    if (!b) return;
    A.go(b.getAttribute('data-gnew'));
  });
  function loadAll() {
    return Promise.all([
      api('/rest/v1/clients?select=*&order=nom.asc'),
      api('/rest/v1/mandats?select=*&order=numero.desc')
    ]).then(function (r) { clients = r[0] || []; mandats = r[1] || []; });
  }
  function segment(id, onChange) {
    var box = $(id);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      $$('button', box).forEach(function (x) { x.classList.toggle('on', x === b); });
      onChange(b.getAttribute('data-f') || b.getAttribute('data-t'));
    });
  }

  /* ---------- liste des mandats ---------- */
  var mFilter = 'tous';
  segment('#gm-filter', function (f) { mFilter = f; renderMandats(); });
  $('#gm-search').addEventListener('input', renderMandats);
  function loadMandats() {
    $('#gm-rows').innerHTML = '<tr><td colspan="5" class="muted">Chargement…</td></tr>';
    loadAll().then(renderMandats).catch(function (e) {
      $('#gm-rows').innerHTML = '';
      if (!setupError(e)) status($('#gm-status'), 'err', 'Chargement impossible : ' + e.message);
    });
  }
  function renderMandats() {
    var q = $('#gm-search').value.trim().toLowerCase(), tb = $('#gm-rows'); tb.innerHTML = '';
    var enc = mandats.filter(function (m) { return m.statut === 'en_cours'; });
    var ven = mandats.filter(function (m) { return m.statut === 'vendu'; });
    $('#gm-encours').textContent = enc.length;
    $('#gm-vendus').textContent = ven.length;
    $('#gm-ca').textContent = eur(ven.reduce(function (s, m) { return s + (m.commission || 0); }, 0));
    var list = mandats.filter(function (m) {
      if (mFilter !== 'tous' && m.statut !== mFilter) return false;
      if (!q) return true;
      var c = clientById(m.client_id);
      return [m.marque, m.modele, m.version, m.immatriculation, clientName(c), c && c.telephone].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    if (!list.length) { tb.appendChild(el('tr', {}, [el('td', { colspan: '5', class: 'muted', text: mandats.length ? 'Aucun mandat ne correspond.' : 'Aucun mandat pour le moment. Cliquez sur « Nouveau mandat ».' })])); return; }
    list.forEach(function (m) {
      var fin = addMonths(m.date_debut, m.duree_mois), late = m.statut === 'en_cours' && fin < today();
      var st = STATUTS[m.statut] || STATUTS.en_cours;
      var AG = window.CANACARS_AGE, days = AG && m.statut === 'en_cours' ? AG.days(m.date_debut) : null, lvl = days == null ? null : AG.level(days);
      var ageBadge = lvl ? el('em', { class: 'age age-' + lvl, text: AG.label[lvl] + ' · ' + days + ' j' }) : null;
      var left = Math.ceil((new Date(fin + 'T12:00:00') - Date.now()) / 864e5), soon = m.statut === 'en_cours' && !late && left <= 7;
      var tr = el('tr', { class: 'g-row' + (m.statut === 'en_cours' ? '' : ' is-sold') }, [
        el('td', {}, [el('strong', { text: [m.marque, m.modele].filter(Boolean).join(' ') }), el('span', { class: 'g-sub', text: [m.immatriculation, m.km != null ? fmtNum(m.km) + ' km' : null].filter(Boolean).join(' · ') }), ageBadge]),
        el('td', { text: clientName(clientById(m.client_id)) }),
        el('td', {}, [el('div', { text: eur(m.prix_affiche) }), lvl === 'old' ? el('span', { class: 'price-hint', text: 'Proposer une baisse au vendeur' }) : null]),
        el('td', { class: late ? 'g-late' : soon ? 'g-soon' : '', text: frDate(fin) + (late ? ' · dépassé' : soon ? ' · dans ' + left + ' j' : '') }),
        el('td', {}, [el('span', { class: 'pill ' + st[0], text: st[1] })])
      ]);
      tr.addEventListener('click', function () { A.go('mandat', m.id); });
      tb.appendChild(tr);
    });
  }

  /* ---------- fiche mandat ---------- */
  var mf = $('#mandat-form');

  /* Sélecteur véhicule (marque → modèle → année → énergie / boîte → version), comme pour les annonces */
  var vp = (function () {
    var MOD = window.CANACARS_MODELES || {}, GAM = window.CANACARS_GAMMES || {}, FIN = window.CANACARS_FINITIONS || {}, MOT = window.CANACARS_MOTORISATIONS || {};
    var f = mf.elements, bSel = $('#gm-marque'), mSel = $('#gm-modele'), vSel = $('#gm-version'), hint = $('#gm-hint'), list = [];
    function short(e) { return e[0].replace(/ ch\b/, ''); }
    function full(v) { return ((v.engine ? short(v.engine) : '') + ' ' + (v.trim || '')).trim(); }
    function bKey(v) { var n = (v || '').trim().toLowerCase(); return Object.keys(MOD).filter(function (k) { return k.toLowerCase() === n; })[0]; }
    bSel.appendChild(el('option', { value: '', text: '— Choisir une marque —' }));
    Object.keys(MOD).sort(function (a, b) { return a.localeCompare(b, 'fr'); }).forEach(function (m) { bSel.appendChild(el('option', { value: m, text: m })); });
    bSel.appendChild(el('option', { value: '__autre', text: 'Autre marque (saisir)…' }));
    function syncBrand() {
      var k = bKey(f.marque.value);
      if (k) { bSel.value = k; f.marque.value = k; f.marque.hidden = true; }
      else if (f.marque.value.trim()) { bSel.value = '__autre'; f.marque.hidden = false; }
      else { bSel.value = ''; f.marque.hidden = true; }
    }
    function fillModels() {
      var k = bKey(f.marque.value), cur = f.modele.value.trim();
      mSel.innerHTML = '';
      if (!k) { mSel.hidden = true; f.modele.hidden = false; f.modele.placeholder = 'Choisissez d\u2019abord la marque'; return; }
      mSel.appendChild(el('option', { value: '', text: '— Choisir un modèle ' + k + ' —' }));
      MOD[k].forEach(function (m) { mSel.appendChild(el('option', { value: m, text: m })); });
      mSel.appendChild(el('option', { value: '__autre', text: 'Autre modèle (saisir)…' }));
      mSel.hidden = false;
      if (!cur) { mSel.value = ''; f.modele.hidden = true; }
      else if (MOD[k].indexOf(cur) !== -1) { mSel.value = cur; f.modele.hidden = true; }
      else { mSel.value = '__autre'; f.modele.hidden = false; }
    }
    function gens() { return GAM[bKey(f.marque.value) + '|' + f.modele.value.trim()]; }
    function fillYears() {
      var sel = f.annee, cur = sel.value, now = new Date().getFullYear(), g = gens(), from = 1995, to = now;
      if (g && g.length) { from = Math.min.apply(null, g.map(function (x) { return x.de; })); to = Math.min(now, Math.max.apply(null, g.map(function (x) { return x.a; }))); }
      sel.innerHTML = '';
      sel.appendChild(el('option', { value: '', text: '— Choisir l\u2019année —' }));
      for (var y = to; y >= from; y--) sel.appendChild(el('option', { value: String(y), text: String(y) }));
      if (cur && (+cur < from || +cur > to)) sel.appendChild(el('option', { value: cur, text: cur + ' (hors production connue)' }));
      sel.value = cur;
    }
    function fillVersions() {
      var brand = bKey(f.marque.value), model = f.modele.value.trim(), key = brand + '|' + model, year = int(f.annee.value);
      var g = GAM[key];
      if (!g) {
        var tr = (brand && (FIN[key] || FIN[brand])) || [], en = (brand && MOT[key]) || [];
        g = (tr.length || en.length) ? [{ de: null, a: null, f: tr, m: en }] : [];
      }
      var shown = g.filter(function (x) { return !year || x.de == null || (year >= x.de && year <= x.a); });
      var energy = f.energie.value, gearbox = f.boite.value;
      if (!brand || !model) hint.textContent = '';
      else if (GAM[key] && !year) hint.textContent = 'Choisissez l\u2019année : la liste ne montrera que les versions de cette génération.';
      else if (GAM[key] && !shown.length) hint.textContent = 'Aucune génération connue pour ' + year + ' : utilisez « Autre version ».';
      else hint.textContent = '';
      vSel.innerHTML = ''; list = [];
      vSel.appendChild(el('option', { value: '', text: brand && model ? '— Choisir la version —' : '— Choisissez d\u2019abord la marque et le modèle —' }));
      var multi = shown.length > 1;
      shown.forEach(function (x) {
        var period = x.de != null && multi ? ' (' + x.de + '–' + (x.a >= 2026 ? 'auj.' : x.a) + ')' : '';
        if (x.m && x.m.length) {
          x.m.filter(function (e) { return (!energy || e[2] === energy) && (!gearbox || e[3] === gearbox); }).forEach(function (e) {
            var og = el('optgroup', { label: e[0] + ' \u00b7 ' + e[2] + ' \u00b7 ' + e[3] + (e[4] ? ' (' + e[4] + ')' : '') + period });
            (x.f && x.f.length ? x.f : ['']).forEach(function (t) {
              list.push({ engine: e, trim: t });
              og.appendChild(el('option', { value: String(list.length - 1), text: (short(e) + ' ' + t).trim() + ' \u00b7 ' + e[1] + ' ch \u00b7 ' + e[2] }));
            });
            vSel.appendChild(og);
          });
        } else (x.f || []).forEach(function (t) { list.push({ engine: null, trim: t }); vSel.appendChild(el('option', { value: String(list.length - 1), text: t })); });
      });
      vSel.appendChild(el('option', { value: '__autre', text: 'Autre version (saisir)…' }));
      var cur = f.version.value.trim(), found = -1;
      list.forEach(function (v, i) { if (found === -1 && cur && full(v) === cur) found = i; });
      f.version.hidden = true;
      if (!cur) vSel.value = '';
      else if (found !== -1) vSel.value = String(found);
      else { vSel.insertBefore(el('option', { value: '__actuelle', text: cur + ' (enregistrée)' }), vSel.children[1] || null); vSel.value = '__actuelle'; }
    }
    bSel.addEventListener('change', function () {
      if (bSel.value === '__autre') { f.marque.hidden = false; f.marque.value = ''; f.marque.focus(); }
      else { f.marque.hidden = true; f.marque.value = bSel.value; }
      f.modele.value = ''; f.version.value = '';
      fillModels(); fillYears(); fillVersions();
      if (!mSel.hidden) mSel.focus();
    });
    f.marque.addEventListener('input', function () { fillModels(); fillVersions(); });
    mSel.addEventListener('change', function () {
      if (mSel.value === '__autre') { f.modele.hidden = false; f.modele.value = ''; f.modele.placeholder = 'Tapez le modèle'; f.modele.focus(); }
      else { f.modele.hidden = true; f.modele.value = mSel.value; }
      f.version.value = ''; fillYears(); fillVersions();
    });
    f.modele.addEventListener('input', function () { fillVersions(); });
    f.annee.addEventListener('change', fillVersions);
    function refilter() { var c = list[+vSel.value]; if (!vSel.value || isNaN(+vSel.value) || !c || !c.engine || c.engine[2] !== f.energie.value || c.engine[3] !== f.boite.value) fillVersions(); }
    f.energie.addEventListener('change', refilter);
    f.boite.addEventListener('change', refilter);
    vSel.addEventListener('change', function () {
      f.version.hidden = true;
      if (vSel.value === '__actuelle') return;
      if (vSel.value === '__autre') { f.version.hidden = false; f.version.value = ''; f.version.focus(); return; }
      if (vSel.value === '') { f.version.value = ''; return; }
      var v = list[+vSel.value];
      f.version.value = full(v);
      if (v.engine) {
        f.energie.value = v.engine[2]; f.boite.value = v.engine[3];
        [f.energie, f.boite].forEach(function (x) { x.classList.add('autofilled'); setTimeout(function () { x.classList.remove('autofilled'); }, 1500); });
      }
    });
    // la date de 1re mise en circulation propose l'année si elle est vide
    f.date_mec.addEventListener('change', function () {
      if (f.date_mec.value && !f.annee.value) { var y = f.date_mec.value.slice(0, 4); if (!Array.prototype.some.call(f.annee.options, function (o) { return o.value === y; })) f.annee.appendChild(new Option(y, y)); f.annee.value = y; fillVersions(); }
    });
    return { sync: function () { syncBrand(); fillModels(); fillYears(); fillVersions(); } };
  })();
  function fillClientSelect(selected) {
    var s = $('#gmf-client'); s.innerHTML = '';
    s.appendChild(new Option('— Choisir un client —', ''));
    clients.forEach(function (c) { s.appendChild(new Option(clientName(c) + (c.ville ? ' · ' + c.ville : '') + (c.telephone ? ' · ' + c.telephone : ''), c.id)); });
    if (selected) s.value = selected;
  }
  function openMandat(id) {
    var presetClient = presetNext; presetNext = null;
    status($('#gmf-status'), '', '');
    loadAll().then(function () {
      mf.reset();
      var m = id ? mandats.filter(function (x) { return x.id === id; })[0] : null;
      editingM = m ? m.id : null;
      fillClientSelect(m ? m.client_id : presetClient);
      $('#gmf-title').textContent = m ? [m.marque, m.modele].filter(Boolean).join(' ') : 'Nouveau mandat';
      var f = mf.elements;
      if (m) {
        ['marque', 'modele', 'version', 'annee', 'immatriculation', 'vin', 'date_mec', 'km', 'energie', 'boite', 'couleur', 'ct_date', 'net_vendeur', 'prix_affiche', 'commission', 'frais_diffusion', 'date_debut', 'duree_mois', 'statut', 'date_vente', 'notes']
          .forEach(function (k) {
            var fe = f[k]; if (m[k] == null || !fe) return;
            if (fe.tagName === 'SELECT' && !Array.prototype.some.call(fe.options, function (o) { return o.value === String(m[k]); })) fe.appendChild(new Option(String(m[k]), String(m[k])));
            fe.value = m[k];
          });
        f.ct_ok.checked = !!m.ct_ok;
      } else {
        f.date_debut.value = today();
      }
      linkedAnnonce = m ? m.annonce_id || null : null;
      fillAnnonceSelect();
      vp.sync();
      recalc(false);
      updateActions(m);
    }).catch(function (e) { if (!setupError(e)) status($('#gmf-status'), 'err', e.message); });
  }
  /* Relier le mandat à une annonce déjà publiée */
  var linkedAnnonce = null, annoncesCache = [];
  var aSel = $('#gm-annonce');
  function fillAnnonceSelect() {
    aSel.innerHTML = '';
    aSel.appendChild(el('option', { value: '', text: 'Chargement des annonces…' }));
    api('/rest/v1/vehicules?select=id,marque,modele,version,annee,km,energie,boite,couleur,prix,mise_en_circulation,publie,historique,puissance_ch,puissance_fiscale,critair,date_ajout,photos&order=date_ajout.desc').then(function (rows) {
      annoncesCache = rows || [];
      var used = mandats.filter(function (m) { return m.annonce_id && m.id !== editingM; }).map(function (m) { return m.annonce_id; });
      aSel.innerHTML = '';
      aSel.appendChild(el('option', { value: '', text: '— Aucune : véhicule saisi à la main —' }));
      annoncesCache.filter(function (v) { return used.indexOf(v.id) === -1; }).forEach(function (v) {
        var sold = v.historique && v.historique.vendu;
        aSel.appendChild(el('option', { value: v.id, text: [v.marque + ' ' + v.modele, v.version, v.annee, v.km != null ? fmtNum(v.km) + ' km' : null, v.prix ? fmtNum(v.prix) + ' €' : null].filter(Boolean).join(' · ') + (sold ? ' (vendu)' : !v.publie ? ' (retiré)' : '') }));
      });
      if (linkedAnnonce && !annoncesCache.some(function (v) { return v.id === linkedAnnonce; })) aSel.appendChild(el('option', { value: linkedAnnonce, text: 'Annonce ' + linkedAnnonce + ' (introuvable)' }));
      aSel.value = linkedAnnonce || '';
    }).catch(function () { aSel.innerHTML = ''; aSel.appendChild(el('option', { value: '', text: 'Annonces indisponibles' })); });
  }
  aSel.addEventListener('change', function () {
    linkedAnnonce = aSel.value || null;
    var v = annoncesCache.filter(function (x) { return x.id === aSel.value; })[0];
    if (!v) return;
    var f = mf.elements;
    var set = { marque: v.marque, modele: v.modele, version: v.version, annee: v.annee, km: v.km, energie: v.energie, boite: v.boite, couleur: v.couleur };
    Object.keys(set).forEach(function (k) {
      var fe = f[k]; if (!fe || set[k] == null || set[k] === '') return;
      if (fe.tagName === 'SELECT' && !Array.prototype.some.call(fe.options, function (o) { return o.value === String(set[k]); })) fe.appendChild(new Option(String(set[k]), String(set[k])));
      fe.value = set[k];
    });
    var mec = (v.mise_en_circulation || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (mec && !f.date_mec.value) f.date_mec.value = mec[3] + '-' + mec[2] + '-' + mec[1];
    if (v.prix) { f.prix_affiche.value = v.prix; f.net_vendeur.value = v.prix - commissionFor(v.prix); }
    vp.sync(); recalc(false);
    [f.marque, f.modele, f.km, f.prix_affiche, f.net_vendeur].forEach(function (x) { x.classList.add('autofilled'); setTimeout(function () { x.classList.remove('autofilled'); }, 1500); });
  });
  var prixTouched = false;
  mf.elements.prix_affiche.addEventListener('input', function () { prixTouched = true; recalc(false); });
  mf.elements.net_vendeur.addEventListener('input', function () { prixTouched = false; recalc(true); });
  mf.addEventListener('input', function (e) { if (e.target.name !== 'prix_affiche' && e.target.name !== 'net_vendeur') recalc(false); });
  mf.addEventListener('change', function () { recalc(false); });
  function recalc(fromNet) {
    var f = mf.elements, net = int(f.net_vendeur.value), prix = int(f.prix_affiche.value), com;
    if (fromNet && net != null) {
      com = net + 990 < 25000 ? 990 : 1500;
      prix = net + com; f.prix_affiche.value = prix;
    } else com = commissionFor(prix != null ? prix : net);
    f.commission.value = com;
    if (f.statut.value === 'vendu' && !f.date_vente.value) f.date_vente.value = today();
    $('#gs-prix').textContent = eur(prix);
    $('#gs-net').textContent = eur(net);
    $('#gs-com').textContent = eur(com);
    var fin = f.date_debut.value ? addMonths(f.date_debut.value, f.duree_mois.value) : null;
    $('#gs-fin').textContent = frDate(fin);
    var j = f.date_debut.value ? Math.max(0, Math.round((Date.now() - new Date(f.date_debut.value + 'T12:00:00')) / 864e5)) : null;
    $('#gs-jours').textContent = j == null ? '–' : j + ' jour' + (j > 1 ? 's' : '');
    var ct = $('#gs-ct');
    ct.textContent = f.ct_ok.checked ? 'CT OK' : f.ct_date.value ? 'À vérifier' : '–';
    ct.className = f.ct_ok.checked ? 'g-ok' : '';
  }
  function updateActions(m) {
    ['#ga-mandat', '#ga-facture', '#ga-proposition', '#ga-compromis', '#ga-parebrise', '#ga-rachat', '#ga-publier', '#ga-mail'].forEach(function (s) { $(s).disabled = !m; });
    updateFactureBtn(m);
    $('#ga-note').hidden = !!m;
    $('#ga-publier').textContent = m && m.annonce_id ? 'Voir l’annonce sur le site ↗' : 'Publier l’annonce sur le site';
  }
  function collectM() {
    var f = mf.elements;
    var dateOrNull = function (v) { return v || null; };
    return {
      client_id: f.client_id.value || null,
      marque: txt(f.marque.value), modele: txt(f.modele.value), version: txt(f.version.value),
      annee: int(f.annee.value) || (f.date_mec.value ? +f.date_mec.value.slice(0, 4) : null),
      immatriculation: txt((f.immatriculation.value || '').toUpperCase()), vin: txt((f.vin.value || '').toUpperCase()),
      date_mec: dateOrNull(f.date_mec.value), km: int(f.km.value), energie: txt(f.energie.value), boite: txt(f.boite.value), couleur: txt(f.couleur.value),
      ct_date: dateOrNull(f.ct_date.value), ct_ok: f.ct_ok.checked,
      net_vendeur: int(f.net_vendeur.value), prix_affiche: int(f.prix_affiche.value), commission: int(f.commission.value), frais_diffusion: int(f.frais_diffusion.value) || 0,
      date_debut: f.date_debut.value || today(), duree_mois: +f.duree_mois.value, statut: f.statut.value, date_vente: dateOrNull(f.date_vente.value), notes: txt(f.notes.value),
      annonce_id: linkedAnnonce
    };
  }
  mf.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = collectM(), st = $('#gmf-status');
    if (!d.client_id) { status(st, 'err', 'Choisissez le client vendeur (ou créez-le).'); $('#gmf-client').focus(); return; }
    if (!d.marque || !d.modele) { status(st, 'err', 'La marque et le modèle sont obligatoires.'); return; }
    if (d.net_vendeur == null) { status(st, 'err', 'Indiquez le net vendeur.'); return; }
    var before = editingM ? mandats.filter(function (x) { return x.id === editingM; })[0] : null;
    var btn = $('#gmf-save'); btn.disabled = true;
    var req = editingM
      ? api('/rest/v1/mandats?id=eq.' + editingM, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(d) })
      : api('/rest/v1/mandats', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(d) });
    req.then(function (rows) {
      var m = rows && rows[0];
      if (m && m.annonce_id && (!before || before.annonce_id !== m.annonce_id)) {
        api('/rest/v1/vehicules?id=eq.' + encodeURIComponent(m.annonce_id), { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ type: 'depot-vente' }) }).catch(function () {});
      }
      // Mandat vendu : l'annonce liée passe en « Vendu » sur le site (et inversement)
      if (m && m.annonce_id && (!before || before.statut !== m.statut) && (m.statut === 'vendu' || (before && before.statut === 'vendu'))) {
        return syncAnnonce(m).then(function () { return m; });
      }
      return m;
    }).then(function (m) {
      status(st, 'ok', 'Mandat enregistré.');
      editingM = m.id;
      return loadAll().then(function () {
        var fresh = mandats.filter(function (x) { return x.id === m.id; })[0] || m;
        $('#gmf-title').textContent = [fresh.marque, fresh.modele].filter(Boolean).join(' ');
        updateActions(fresh);
      });
    }).catch(function (e2) { if (!setupError(e2)) status(st, 'err', 'Enregistrement impossible : ' + e2.message); })
      .then(function () { btn.disabled = false; });
  });
  function syncAnnonce(m) {
    return api('/rest/v1/vehicules?select=id,historique&id=eq.' + encodeURIComponent(m.annonce_id)).then(function (r) {
      var v = r && r[0]; if (!v) return;
      var h = Object.assign({}, v.historique || {});
      if (m.statut === 'vendu') h.vendu = m.date_vente || today(); else delete h.vendu;
      return api('/rest/v1/vehicules?id=eq.' + encodeURIComponent(v.id), { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ historique: h, updated_at: new Date().toISOString() }) });
    }).catch(function () {});
  }
  $('#gmf-newclient').addEventListener('click', function () {
    afterClientSave = 'mandat';
    A.go('client');
  });
  function currentM() { return mandats.filter(function (x) { return x.id === editingM; })[0]; }
  $('#ga-publier').addEventListener('click', function () {
    var m = currentM(); if (!m) return;
    if (m.annonce_id) { window.open('../vehicule.html?id=' + encodeURIComponent(m.annonce_id), '_blank', 'noopener'); return; }
    A.annonceFromMandat(m);
  });
  $('#ga-mandat').addEventListener('click', function () { var m = currentM(); if (m) printDoc(mandatHTML(m, clientById(m.client_id)), null, 'Mandat de vente - ' + [m.marque, m.modele, m.immatriculation].filter(Boolean).join(' ')); });
  $('#ga-facture').addEventListener('click', function () { var m = currentM(); if (m) factureDiffusion(m); });
  $('#ga-proposition').addEventListener('click', function () { var m = currentM(); if (m) propositionDialog(m); });
  $('#ga-compromis').addEventListener('click', function () { var m = currentM(); if (m) compromisDialog(m); });
  $('#ga-rachat').addEventListener('click', function () { var m = currentM(); if (m) rachatDialog(m, clientById(m.client_id), m.prix_affiche); });
  $('#ga-parebrise').addEventListener('click', function () { var m = currentM(); if (m) printDoc(parebriseHTML(m), 'landscape', 'Fiche pare-brise - ' + [m.marque, m.modele].filter(Boolean).join(' ')); });

  /* ---------- Mails pré-rédigés au vendeur (dépôt-vente) ---------- */
  var GMAIL_ACCOUNT = 'canacars.contact@gmail.com';
  function gmailUrl(to, subject, body) {
    return 'https://mail.google.com/mail/?authuser=' + encodeURIComponent(GMAIL_ACCOUNT) + '&view=cm&fs=1&to=' + encodeURIComponent(to || '') +
      '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }
  function politeName(c) {
    if (!c) return 'Bonjour,';
    if (c.type === 'professionnel' && c.societe && !c.nom) return 'Bonjour,';
    var nom = (c.nom || '').toLowerCase().replace(/(^|[\s-])\S/g, function (x) { return x.toUpperCase(); });
    return 'Bonjour ' + (c.civilite ? c.civilite + ' ' + nom : [c.prenom, nom].filter(Boolean).join(' ')) + ',';
  }
  function vendorMails(m, c, prixActuel) {
    var car = [m.marque, m.modele].filter(Boolean).join(' ');
    var prix = prixActuel || m.prix_affiche;
    var AG = window.CANACARS_AGE, days = AG ? AG.days(m.date_debut) : null;
    var sp = AG && prix ? AG.suggest(prix) : null;
    var newNet = sp ? sp - commissionFor(sp) : null;
    var fin = addMonths(m.date_debut, m.duree_mois);
    var hello = politeName(c), end = '\n\nNous restons à votre disposition au ' + SOCIETE.tel + '.\n\nBien cordialement,';
    var list = [];
    if (sp) list.push({ label: 'Proposer une baisse de prix', subject: 'Votre ' + car + ' : proposition d’ajustement du prix',
      body: hello + '\n\nVotre ' + car + ' est en vente chez nous depuis ' + days + ' jours, au prix de ' + fmtNum(prix) + ' €.' +
        '\n\nAu vu des annonces comparables actuellement en ligne, nous vous proposons d’ajuster le prix affiché à ' + fmtNum(sp) + ' €, afin d’accélérer la vente. Votre net vendeur serait alors de ' + fmtNum(newNet) + ' €.' +
        '\n\nSi vous êtes d’accord, il vous suffit de répondre à ce mail en confirmant ce nouveau prix : nous mettrons l’annonce à jour le jour même.' + end });
    list.push({ label: 'Mandat bientôt terminé', subject: 'Votre ' + car + ' : renouvellement du mandat',
      body: hello + '\n\nLe mandat de vente de votre ' + car + ' arrive à échéance le ' + frDate(fin) + '.' +
        '\n\nNous vous proposons de le renouveler pour ' + m.duree_mois + ' mois aux mêmes conditions' + (sp ? ', éventuellement avec un prix ajusté à ' + fmtNum(sp) + ' € pour accélérer la vente (net vendeur : ' + fmtNum(newNet) + ' €)' : '') + '.' +
        '\n\nMerci de nous indiquer votre choix en réponse à ce mail.' + end });
    return list;
  }
  var menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  document.addEventListener('click', function (e) { if (menuEl && !e.target.closest('.mail-menu') && !e.target.closest('.btn-mail')) closeMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  function showMailMenu(btn, m, c, prixActuel) {
    closeMenu();
    menuEl = el('div', { class: 'mail-menu', role: 'menu' }, [el('p', { class: 'mail-menu-title', text: (c && c.email ? 'Mail à ' : 'Vendeur : ') + clientName(c) })]);
    if (!c || !c.email) menuEl.appendChild(el('p', { class: 'mail-menu-note', text: 'Pas d’adresse e-mail dans la fiche client : ajoutez-la pour envoyer les mails.' }));
    (c && c.email ? vendorMails(m, c, prixActuel) : []).forEach(function (t) {
      var a = el('a', { role: 'menuitem', href: gmailUrl(c.email, t.subject, t.body), target: '_blank', rel: 'noopener', text: t.label });
      a.addEventListener('click', function () { setTimeout(closeMenu, 50); });
      menuEl.appendChild(a);
    });
    var rb = el('button', { type: 'button', role: 'menuitem', class: 'mail-menu-doc', text: 'Offre de rachat (PDF)' });
    rb.addEventListener('click', function () { closeMenu(); rachatDialog(m, c, prixActuel); });
    menuEl.appendChild(rb);
    menuEl.appendChild(el('p', { class: 'mail-menu-note', text: 'Les mails s’ouvrent dans Gmail (' + GMAIL_ACCOUNT + '), prêts à relire avant envoi. L’offre se télécharge en PDF à joindre.' }));
    document.body.appendChild(menuEl);
    var r = btn.getBoundingClientRect();
    menuEl.style.top = (window.scrollY + r.bottom + 6) + 'px';
    menuEl.style.left = Math.max(12, Math.min(window.scrollX + r.right - menuEl.offsetWidth, window.innerWidth - menuEl.offsetWidth - 12)) + 'px';
  }
  function mailMenuForAnnonce(btn, v) {
    if (menuEl) { closeMenu(); return; }
    btn.disabled = true;
    loadAll().then(function () {
      var m = mandats.filter(function (x) { return x.annonce_id === v.id && x.statut === 'en_cours'; })[0] || mandats.filter(function (x) { return x.annonce_id === v.id; })[0];
      if (!m) { window.alert('Cette annonce n’est reliée à aucun mandat. Créez le mandat du vendeur (Gestion > Mandats) et reliez-le à l’annonce pour retrouver son e-mail.'); return; }
      showMailMenu(btn, m, clientById(m.client_id), v.prix);
    }).catch(function (e) { window.alert('Impossible de charger le mandat : ' + e.message); })
      .then(function () { btn.disabled = false; });
  }
  $('#ga-mail').addEventListener('click', function () {
    var m = currentM(); if (!m) return;
    if (menuEl) { closeMenu(); return; }
    showMailMenu($('#ga-mail'), m, clientById(m.client_id), m.prix_affiche);
  });

  /* ---------- clients ---------- */
  var cFilter = 'tous';
  segment('#gc-filter', function (f) { cFilter = f; renderClients(); });
  $('#gc-search').addEventListener('input', renderClients);
  function loadClients() {
    $('#gc-rows').innerHTML = '<tr><td colspan="5" class="muted">Chargement…</td></tr>';
    loadAll().then(renderClients).catch(function (e) {
      $('#gc-rows').innerHTML = '';
      if (!setupError(e)) status($('#gc-status'), 'err', 'Chargement impossible : ' + e.message);
    });
  }
  function renderClients() {
    var q = $('#gc-search').value.trim().toLowerCase(), tb = $('#gc-rows'); tb.innerHTML = '';
    var list = clients.filter(function (c) {
      if (cFilter !== 'tous' && c.type !== cFilter) return false;
      return !q || [c.nom, c.prenom, c.societe, c.telephone, c.email, c.ville].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    $('#gc-count').textContent = clients.length + ' fiche' + (clients.length > 1 ? 's' : '') + ' · données privées.';
    if (!list.length) { tb.appendChild(el('tr', {}, [el('td', { colspan: '5', class: 'muted', text: clients.length ? 'Aucun client ne correspond.' : 'Aucun client pour le moment.' })])); return; }
    list.forEach(function (c) {
      var n = mandats.filter(function (m) { return m.client_id === c.id; }).length;
      var tr = el('tr', { class: 'g-row' }, [
        el('td', {}, [el('strong', { text: clientName(c) })]),
        el('td', { text: c.telephone || '–' }), el('td', { text: c.email || '–' }),
        el('td', { text: [c.ville, c.code_postal ? '(' + c.code_postal + ')' : ''].filter(Boolean).join(' ') || '–' }),
        el('td', {}, [n ? el('span', { class: 'pill pill-sold', text: n + ' mandat' + (n > 1 ? 's' : '') }) : el('span', { class: 'muted', text: '–' })]),
        el('td', { text: c.created_at ? frDate(c.created_at.slice(0, 10)) : '–' })
      ]);
      tr.addEventListener('click', function () { A.go('client', c.id); });
      tb.appendChild(tr);
    });
  }
  $('#gc-export').addEventListener('click', function () {
    var cols = ['type', 'civilite', 'nom', 'prenom', 'societe', 'siret', 'adresse', 'code_postal', 'ville', 'telephone', 'email', 'notes'];
    var csv = [cols.join(';')].concat(clients.map(function (c) { return cols.map(function (k) { return '"' + String(c[k] == null ? '' : c[k]).replace(/"/g, '""') + '"'; }).join(';'); })).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'clients-canacars-' + today() + '.csv'; a.click();
  });

  var cf = $('#client-form');
  segment('#gcf-type', function (t) { setType(t); });
  function setType(t) {
    cf.elements.type.value = t;
    $$('button', $('#gcf-type')).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); });
    $$('.g-pro', cf).forEach(function (x) { x.hidden = t !== 'professionnel'; });
  }
  function openClient(id) {
    status($('#gcf-status'), '', '');
    loadAll().then(function () {
      cf.reset();
      var c = id ? clientById(id) : null;
      editingC = c ? c.id : null;
      $('#gcf-title').textContent = c ? clientName(c) : 'Nouveau client';
      if (c) ['civilite', 'nom', 'prenom', 'societe', 'siret', 'adresse', 'code_postal', 'ville', 'telephone', 'email', 'notes'].forEach(function (k) { if (c[k] != null) cf.elements[k].value = c[k]; });
      setType(c ? c.type : 'particulier');
      $('#gcf-mandat').hidden = !c;
    }).catch(function (e) { if (!setupError(e)) status($('#gcf-status'), 'err', e.message); });
  }
  cf.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = cf.elements, st = $('#gcf-status');
    if (!f.nom.value.trim()) { status(st, 'err', 'Le nom est obligatoire.'); f.nom.focus(); return; }
    var d = { type: f.type.value };
    ['civilite', 'nom', 'prenom', 'societe', 'siret', 'adresse', 'code_postal', 'ville', 'telephone', 'email', 'notes'].forEach(function (k) { d[k] = txt(f[k].value); });
    if (d.nom) d.nom = d.nom.toUpperCase();
    var req = editingC
      ? api('/rest/v1/clients?id=eq.' + editingC, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(d) })
      : api('/rest/v1/clients', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(d) });
    $('#gcf-save').disabled = true;
    req.then(function (rows) {
      var c = rows && rows[0];
      status(st, 'ok', 'Client enregistré.');
      if (afterClientSave === 'mandat' && c) { afterClientSave = null; presetNext = c.id; A.go('mandat'); return; }
      editingC = c.id; $('#gcf-title').textContent = clientName(c); $('#gcf-mandat').hidden = false;
    }).catch(function (e2) { if (!setupError(e2)) status(st, 'err', 'Enregistrement impossible : ' + e2.message); })
      .then(function () { $('#gcf-save').disabled = false; });
  });
  $('#gcf-mandat').addEventListener('click', function () { presetNext = editingC; A.go('mandat'); });

  /* ---------- adresse : suggestions (Base Adresse Nationale, service public gratuit) ---------- */
  (function () {
    var input = cf.elements.adresse, list = $('#addr-list'), timer = null, items = [], idx = -1, lastQ = '';
    function close() { list.hidden = true; list.innerHTML = ''; items = []; idx = -1; input.setAttribute('aria-expanded', 'false'); }
    function pick(p) {
      input.value = p.name || p.label;
      cf.elements.code_postal.value = p.postcode || '';
      cf.elements.ville.value = p.city || '';
      [cf.elements.code_postal, cf.elements.ville].forEach(function (x) { x.classList.add('autofilled'); setTimeout(function () { x.classList.remove('autofilled'); }, 1500); });
      close();
    }
    function highlight() { $$('li', list).forEach(function (li, i) { li.classList.toggle('on', i === idx); li.setAttribute('aria-selected', i === idx ? 'true' : 'false'); }); }
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var q = input.value.trim();
      if (q.length < 4) { close(); return; }
      timer = setTimeout(function () {
        lastQ = q;
        fetch('https://data.geopf.fr/geocodage/search?index=address&autocomplete=1&limit=6&lat=48.79&lon=2.36&q=' + encodeURIComponent(q))
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (q !== lastQ || input.value.trim() !== q) return;
            items = (j.features || []).map(function (f) { return f.properties; });
            list.innerHTML = '';
            if (!items.length) { close(); return; }
            items.forEach(function (p, i) {
              var li = el('li', { role: 'option' }, [el('strong', { text: p.name || p.label }), el('span', { text: [p.postcode, p.city].filter(Boolean).join(' ') })]);
              li.addEventListener('mousedown', function (e) { e.preventDefault(); pick(p); });
              list.appendChild(li);
            });
            idx = -1; list.hidden = false; input.setAttribute('aria-expanded', 'true');
          }).catch(close);
      }, 250);
    });
    input.addEventListener('keydown', function (e) {
      if (list.hidden || !items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % items.length; highlight(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + items.length) % items.length; highlight(); }
      else if (e.key === 'Enter' && idx >= 0) { e.preventDefault(); pick(items[idx]); }
      else if (e.key === 'Escape') close();
    });
    input.addEventListener('blur', function () { setTimeout(close, 150); });
  })();

  /* ---------- impression ---------- */
  function printDoc(html, orientation, filename) {
    var area = $('#print-area'), oldTitle = document.title;
    if (filename) document.title = filename; // nom proposé pour le fichier PDF
    area.innerHTML = html;
    area.className = orientation === 'landscape' ? 'landscape' : '';
    document.body.classList.add('printing');
    var done = function () { document.body.classList.remove('printing'); document.title = oldTitle; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    // Attend que le logo soit chargé avant d'imprimer (3 s au plus)
    var ready = Promise.all($$('img', area).map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; }));
    Promise.race([ready, new Promise(function (r) { setTimeout(r, 3000); })]).then(function () {
      setTimeout(function () { window.print(); setTimeout(done, 1000); }, 50);
    });
  }
  function line(label, val) { return '<tr><th>' + esc(label) + '</th><td>' + (val == null || val === '' ? '<span class="blank"></span>' : esc(val)) + '</td></tr>'; }
  /* Mandat de vente : modèle CANACARS (recto : conditions particulières ; verso : conditions générales) */
  var CG = [["1. Objet.", "Le mandant confie au mandataire, qui l’accepte, la mission de rechercher un acquéreur et de vendre en son nom et pour son compte le véhicule désigné ci-dessus, aux prix et conditions du présent mandat. Le mandataire agit en qualité d’intermédiaire et informe par écrit tout acquéreur, avant la vente, que le vendeur est le mandant."], ["2. Prix et rémunération.", "Le prix affiché est fixé d’un commun accord. Le mandant perçoit le prix net vendeur indiqué ; la rémunération du mandataire correspond à la commission indiquée et n’est due qu’en cas de vente conclue pendant la durée du mandat avec un acquéreur présenté par le mandataire. Toute modification du prix requiert l’accord écrit du mandant (courrier, e-mail ou SMS)."], ["3. Durée et exclusivité.", "Le mandat est conclu pour la durée indiquée. Pendant la période d’exclusivité éventuelle, le mandant s’interdit de vendre le véhicule directement ou par un autre intermédiaire ; à défaut, il doit au mandataire une indemnité égale à la commission prévue. Hors exclusivité, chaque partie peut mettre fin au mandat par écrit avec un préavis de huit jours."], ["4. Engagements du mandant.", "Le mandant déclare être propriétaire du véhicule ou agir avec l’accord de tous les cotitulaires ; que le véhicule n’est ni gagé, ni frappé d’opposition, ni soumis à une procédure de véhicule endommagé non levée ; et il déclare les antécédents dont il a connaissance (sinistres, réparations importantes, usage antérieur). Il remet le certificat d’immatriculation, le procès-verbal de contrôle technique de moins de six mois si le véhicule a plus de quatre ans, le carnet et les factures d’entretien et le double des clés."], ["5. Engagements du mandataire.", "Le mandataire diffuse le véhicule sur ses supports, organise les visites et les essais, vérifie l’identité des acquéreurs et la réalité des paiements, prépare les documents de cession et rend compte de sa mission. Il est tenu d’une obligation de moyens."], ["6. Garde du véhicule.", "Lorsque le véhicule est déposé au parc du mandataire, celui-ci en assure la garde jusqu’à la vente ou la restitution, dans les conditions des articles 1927 et suivants du code civil. Les essais ont lieu en présence d’un collaborateur du mandataire, après vérification du permis de conduire de l’essayeur. Les contraventions relevées pendant la garde sont à la charge du mandataire, que le mandant peut désigner comme conducteur."], ["7. Propriété, risques et responsabilité.", "Le véhicule reste la propriété du mandant jusqu’à la vente. Le mandataire n’en est ni le propriétaire ni le vendeur et ne garantit pas son état, son fonctionnement ni sa conformité. Le mandant conserve la charge des risques liés au véhicule et maintient, jusqu’à la vente, une assurance couvrant au minimum sa responsabilité civile, le vol et l’incendie étant recommandés. Le mandataire ne répond pas des pannes, défauts, vices ou usures affectant le véhicule, qu’ils existent avant le dépôt ou apparaissent pendant celui-ci sans faute de sa part, de la dégradation normale liée à l’immobilisation (batterie, pneumatiques, freins), des dommages résultant d’un cas de force majeure, ni des objets personnels laissés dans le véhicule. Il répond des seuls dommages causés par sa faute ou celle de ses préposés, notamment pendant la garde et les essais. Le mandant garantit le mandataire contre toute réclamation de l’acquéreur ou d’un tiers fondée sur l’inexactitude de ses déclarations ou sur un défaut du véhicule dont il avait connaissance."], ["8. Paiement.", "La vente est conclue directement entre le mandant et l’acquéreur. Le prix est payé par l’acquéreur exclusivement par virement sur un compte séquestre ouvert auprès d’un prestataire de paiement sécurisé ; le mandataire n’encaisse pas le prix de vente. Les fonds sont libérés à la signature du certificat de cession et à la remise du véhicule : le prix net vendeur est versé au mandant ; la commission du mandataire, qui fait l’objet d’une facture, est réglée sur ces fonds ou directement par le mandant."], ["9. Garanties dues à l’acquéreur.", "La vente est conclue directement entre le mandant et l’acquéreur. Le mandant, en sa qualité de vendeur, est seul tenu des garanties légales dues à l’acquéreur, notamment la garantie des vices cachés (articles 1641 et suivants du code civil). Lorsque le mandant n’est pas un professionnel, la garantie légale de conformité du code de la consommation ne s’applique pas. Toute garantie commerciale proposée par le mandataire fait l’objet d’un contrat distinct, qui précise son garant."], ["10. Rétractation.", "Lorsque le mandat est signé hors établissement, le mandant dispose d’un délai de quatorze jours pour se rétracter (articles L. 221-18 et suivants du code de la consommation)."], ["11. Données et médiation.", "Les données du mandant sont utilisées pour l’exécution du mandat et les formalités de cession. En cas de litige, le mandant peut recourir gratuitement au médiateur de la consommation : Médiateur de Mobilians, 43 bis route de Vaugirard, CS 80016, 92197 Meudon Cedex, mediateur@mediateur-mobilians.fr, www.mediateur-mobilians.fr."]];
  var LOGO = '<img class="mv-logo" src="../images/logo-canacars-noir-hd.png" alt="CANACARS" width="1256" height="112">';
  new Image().src = '../images/logo-canacars-noir-hd.png'; // préchargé pour l'impression
  function docHead(title, sub) {
    return '<header class="mv-head"><div class="mv-brand">' + LOGO +
      '<div class="mv-addr">CANACARS Automobiles · Siège : 15 rue des Halles, 75001 Paris<br>Sur rendez-vous à Athis-Mons (91) · ' + esc(SOCIETE.email) + ' · canacars-automobiles.fr</div></div>' +
      '<div class="mv-title"><h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div></header>';
  }
  function docFoot(n, total) { return '<footer class="mv-foot"><span>CANACARS SASU – Siège : 15 rue des Halles, 75001 Paris – SIREN 898 738 570 – RCS Paris – TVA FR36898738570</span><span>' + n + ' / ' + (total || 2) + '</span></footer>'; }
  function eur2(n) { return n == null ? '—' : Number(n).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
  function cell(k, v) { return '<div class="mv-cell"><span>' + esc(k) + '</span><strong>' + (v == null || v === '' ? '—' : esc(v)) + '</strong></div>'; }
  function box(t) { return '<span class="mv-check"><i></i>' + esc(t) + '</span>'; }
  function mandatHTML(m, c) {
    c = c || {};
    var fin = addMonths(m.date_debut, m.duree_mois);
    var annonce = annoncesCache.filter(function (v) { return v.id === m.annonce_id; })[0] || {};
    var puiss = [annonce.puissance_fiscale ? annonce.puissance_fiscale + ' CV' : null, annonce.puissance_ch ? annonce.puissance_ch + ' ch' : null].filter(Boolean).join(', ');
    var nomClient = c.type === 'professionnel' && c.societe ? c.societe : [c.civilite, (c.prenom || '').toUpperCase(), (c.nom || '').toUpperCase()].filter(Boolean).join(' ');
    var mec = m.date_mec ? m.date_mec.slice(5, 7) + '/' + m.date_mec.slice(0, 4) : (m.annee || '');
    var p1 = '<section class="mv-page">' + docHead('Mandat de vente', 'Dépôt-vente · ' + frDate(m.date_debut)) +
      '<div class="mv-parties">' +
        '<div class="mv-panel"><p class="mv-label">Le mandant <em>propriétaire</em></p><p class="mv-name">' + esc(nomClient) + '</p><p>' +
          esc([c.adresse, [c.ville, c.code_postal ? '(' + c.code_postal + ')' : ''].filter(Boolean).join(' ')].filter(Boolean).join(', ')) + '<br>' +
          esc([c.telephone, c.email].filter(Boolean).join(' · ')) + (c.siret ? '<br>SIRET ' + esc(c.siret) : '') + '</p></div>' +
        '<div class="mv-panel"><p class="mv-label">Le mandataire</p><p class="mv-name">CANACARS</p><p>15 rue des Halles, 75001 Paris<br>SIREN 898738570, RCS Paris</p></div>' +
      '</div>' +
      '<div class="mv-block"><div class="mv-block-head"><p class="mv-label">Véhicule</p><p class="mv-car">' + esc([m.marque, m.modele].filter(Boolean).join(' ')) + ' <span>' + esc(m.version || '') + '</span></p></div>' +
        '<div class="mv-cells">' +
          cell('Marque, modèle', [m.marque, m.modele].filter(Boolean).join(' ')) + cell('Version', m.version) +
          cell('Immatriculation', m.immatriculation) + cell('N° VIN (E)', m.vin) +
          cell('1re mise en circulation', mec) + cell('Kilométrage', m.km != null ? fmtNum(m.km) + ' km (non garanti)' : null) +
          cell('Énergie, boîte', [m.energie, m.boite].filter(Boolean).join(', ')) + cell('Puissance', puiss) +
          cell('Couleur', m.couleur) + cell('Genre, type (D.2)', null) +
        '</div></div>' +
      '<div class="mv-cols">' +
        '<div class="mv-block"><p class="mv-label">Conditions particulières</p>' +
          '<div class="mv-price"><span>Prix de vente affiché TTC</span><strong>' + eur2(m.prix_affiche) + '</strong></div>' +
          '<div class="mv-rows">' +
            '<div><span>Prix net vendeur</span><strong>' + eur2(m.net_vendeur) + '</strong></div>' +
            '<div><span>Commission du mandataire TTC</span><b>' + eur2(m.commission) + '</b></div>' +
            '<div><span>Frais de dossier TTC (diffusion du véhicule)</span><b>' + eur2(m.frais_diffusion) + '</b></div>' +
          '</div>' +
          '<div class="mv-rows mv-rows-soft">' +
            '<div><span>Durée</span><b>' + m.duree_mois + ' mois, du ' + frDate(m.date_debut) + ' au ' + frDate(fin) + '</b></div>' +
            '<div><span>Exclusivité</span><b>Sans exclusivité</b></div>' +
            '<div><span>Garde du véhicule</span><b>Conservé par le mandant</b></div>' +
          '</div></div>' +
        '<div class="mv-block"><p class="mv-label">Déclarations du mandant</p>' +
          '<div class="mv-checks">' + box('Aucun sinistre connu') + box('Sinistre(s) :') + box('Véhicule non gagé') + box('Aucune procédure VE / VEI') + '</div>' +
          '<p class="mv-fill">Défauts connus :</p><p class="mv-line"></p>' +
          '<p class="mv-label" style="margin-top:12px">Documents et éléments remis</p>' +
          '<div class="mv-checks">' + ['Certificat d’immatriculation', 'Carnet et factures', 'Contrôle technique < 6 mois', 'Double des clés', 'Certificat de non-gage', 'Manuel d’utilisation'].map(box).join('') + '</div>' +
        '</div>' +
      '</div>' +
      '<p class="mv-note">Le mandant reconnaît avoir pris connaissance des conditions générales du mandat figurant au verso et en accepter les termes.</p>' +
      '<p class="mv-place">Fait à <strong>' + lieuSignature(m.date_debut) + '</strong>, le <strong>' + frDate(m.date_debut) + '</strong>, en deux exemplaires.</p>' +
      '<div class="mv-signs"><div><p class="mv-label">Le mandant</p><small>Mention « Bon pour mandat » et signature</small></div><div><p class="mv-label">Le mandataire</p><small>Nom, qualité, cachet et signature</small></div></div>' +
      docFoot(1) + '</section>';
    var p2 = '<section class="mv-page">' + docHead('Conditions générales du mandat', 'Mandat de vente · dépôt-vente') +
      '<div class="mv-cg">' + CG.map(function (x) { var n = x[0].match(/^(\d+)\.\s*(.*)$/); return '<p><b class="mv-num">' + n[1] + '</b><strong>' + esc(n[2]) + '</strong> ' + esc(x[1]) + '</p>'; }).join('') + '</div>' +
      '<div class="mv-signs mv-paraphe"><div><p class="mv-label">Paraphe du mandant</p></div><div><p class="mv-label">Paraphe du mandataire</p></div></div>' +
      docFoot(2) + '</section>';
    return '<article class="mv">' + p1 + p2 + '</article>';
  }
  /* ---------- Offre de rachat (dépôt-vente) ---------- */
  function addDays(d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function rachatHTML(m, c, o) {
    c = c || {};
    var annonce = annoncesCache.filter(function (v) { return v.id === m.annonce_id; })[0] || {};
    var prix = o.prixActuel || m.prix_affiche;
    var netActuel = prix ? prix - (m.commission || commissionFor(prix)) : m.net_vendeur;
    var AG = window.CANACARS_AGE, days = AG ? AG.days(annonce.date_ajout || m.date_debut) : null;
    var puiss = [annonce.puissance_fiscale ? annonce.puissance_fiscale + ' CV' : null, annonce.puissance_ch ? annonce.puissance_ch + ' ch' : null].filter(Boolean).join(', ');
    var nomClient = c.type === 'professionnel' && c.societe ? c.societe : [c.civilite, (c.prenom || '').toUpperCase(), (c.nom || '').toUpperCase()].filter(Boolean).join(' ');
    var mec = m.date_mec ? m.date_mec.slice(5, 7) + '/' + m.date_mec.slice(0, 4) : (m.annee || '');
    var adv = ['Paiement par virement instantané le jour de la cession', 'Le mandat de dépôt-vente prend fin sans frais', 'Plus d’attente ni de visites à prévoir', 'Nous prenons en charge les démarches de cession'];
    return '<article class="mv"><section class="mv-page">' + docHead('Offre de rachat', 'Proposition d’achat ferme · ' + frDate(o.date)) +
      '<div class="mv-parties">' +
        '<div class="mv-panel"><p class="mv-label">Le vendeur <em>propriétaire</em></p><p class="mv-name">' + esc(nomClient || '—') + '</p><p>' +
          esc([c.adresse, [c.ville, c.code_postal ? '(' + c.code_postal + ')' : ''].filter(Boolean).join(' ')].filter(Boolean).join(', ')) + '<br>' +
          esc([c.telephone, c.email].filter(Boolean).join(' · ')) + '</p></div>' +
        '<div class="mv-panel"><p class="mv-label">L’acquéreur</p><p class="mv-name">CANACARS</p><p>15 rue des Halles, 75001 Paris<br>SIREN 898738570, RCS Paris</p></div>' +
      '</div>' +
      '<div class="mv-block"><div class="mv-block-head"><p class="mv-label">Véhicule</p><p class="mv-car">' + esc([m.marque, m.modele].filter(Boolean).join(' ')) + ' <span>' + esc(m.version || '') + '</span></p></div>' +
        '<div class="mv-cells">' +
          cell('Immatriculation', m.immatriculation) + cell('N° VIN (E)', m.vin) +
          cell('1re mise en circulation', mec) + cell('Kilométrage', m.km != null ? fmtNum(m.km) + ' km' : null) +
          cell('Énergie, boîte', [m.energie, m.boite].filter(Boolean).join(', ')) + cell('Puissance', puiss) +
        '</div></div>' +
      '<div class="rc-offer"><div><p class="mv-label">Notre offre de rachat</p><strong>' + eur2(o.montant) + '</strong><span>Montant net versé au vendeur, sans commission ni frais</span></div>' +
        '<div class="rc-valid"><span>Offre valable jusqu’au</span><b>' + frDate(o.validite) + '</b></div></div>' +
      '<div class="mv-cols">' +
        '<div class="mv-block"><p class="mv-label">Aujourd’hui en dépôt-vente</p><div class="mv-rows">' +
          '<div><span>Prix affiché</span><b>' + eur2(prix) + '</b></div>' +
          '<div><span>Net vendeur après vente</span><b>' + eur2(netActuel) + '</b></div>' +
          (days != null ? '<div><span>En vente depuis</span><b>' + days + ' jour' + (days > 1 ? 's' : '') + '</b></div>' : '') +
          '<div><span>Encaissement</span><b>À la vente, sans date garantie</b></div>' +
        '</div></div>' +
        '<div class="mv-block rc-adv"><p class="mv-label">Avec notre offre</p><ul>' + adv.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>' +
      '</div>' +
      '<div class="mv-block"><p class="mv-label">Conditions</p><p class="rc-cond">Offre ferme, valable jusqu’à la date indiquée, sous réserve que l’état et le kilométrage du véhicule soient identiques à ceux constatés lors de son dépôt, et que le véhicule ne soit ni gagé ni frappé d’opposition. ' + (o.conditions ? esc(o.conditions) + ' ' : '') + 'Documents à remettre le jour de la cession :</p>' +
        '<div class="mv-checks">' + ['Certificat d’immatriculation barré et signé', 'Certificat de cession (cerfa 15776) signé', 'Certificat de non-gage de moins de 15 jours', 'Double des clés', 'Carnet et factures d’entretien', 'Pièce d’identité du titulaire'].map(box).join('') + '</div></div>' +
      '<p class="mv-place">Fait à <strong>' + lieuSignature(o.date) + '</strong>, le <strong>' + frDate(o.date) + '</strong>.</p>' +
      '<div class="mv-signs"><div><p class="mv-label">Le vendeur</p><small>Mention « Bon pour accord », date et signature</small></div><div><p class="mv-label">CANACARS</p><small>' + esc(SOCIETE.representant) + '</small></div></div>' +
      docFoot(1, 1) + '</section></article>';
  }
  function rachatDialog(m, c, prixActuel) {
    var prix = prixActuel || m.prix_affiche;
    var netActuel = prix ? prix - (m.commission || commissionFor(prix)) : m.net_vendeur;
    var d = el('dialog', { class: 'sell-dlg', 'aria-labelledby': 'rc-title' });
    var f = el('form', { method: 'dialog', class: 'sell-form' });
    f.appendChild(el('h2', { id: 'rc-title', text: 'Offre de rachat' }));
    f.appendChild(el('p', { class: 'muted sell-sub', text: [m.marque, m.modele, m.version].filter(Boolean).join(' ') + ' · net vendeur actuel ' + eur(netActuel) }));
    var grid = el('div', { class: 'sell-grid' });
    var iM = el('input', { name: 'montant', inputmode: 'numeric', required: 'required', autocomplete: 'off', placeholder: 'Ex. ' + fmtNum(Math.round((netActuel || 0) * 0.85 / 100) * 100) });
    var iV = el('select', { name: 'validite' }, [3, 7, 15].map(function (n) { return el('option', { value: String(n), text: n + ' jours' }); }));
    iV.value = '7';
    var iC = el('input', { name: 'conditions', autocomplete: 'off', placeholder: 'Facultatif, ex. sous réserve d’essai routier' });
    grid.appendChild(el('label', { class: 'field' }, [document.createTextNode('Montant proposé (€)'), iM]));
    grid.appendChild(el('label', { class: 'field' }, [document.createTextNode('Validité de l’offre'), iV]));
    grid.appendChild(el('label', { class: 'field field-wide', style: 'grid-column:1/-1' }, [document.createTextNode('Condition particulière'), iC]));
    f.appendChild(grid);
    var st = el('p', { class: 'form-status', role: 'status' });
    var bC = el('button', { type: 'button', class: 'btn btn-outline', text: 'Annuler' });
    var bOk = el('button', { type: 'submit', class: 'btn btn-red', text: 'Télécharger le PDF' });
    f.appendChild(st); f.appendChild(el('div', { class: 'sell-actions' }, [bC, bOk]));
    d.appendChild(f); document.body.appendChild(d);
    function close() { d.close(); d.remove(); }
    bC.addEventListener('click', close);
    d.addEventListener('cancel', function () { setTimeout(function () { d.remove(); }, 0); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var montant = int(iM.value);
      if (!montant) { st.className = 'form-status err'; st.textContent = 'Indiquez le montant de l’offre.'; return; }
      var date = todayIso();
      close();
      printDoc(rachatHTML(m, c, { montant: montant, date: date, validite: addDays(date, +iV.value), conditions: iC.value.trim(), prixActuel: prix }), null,
        'Offre de rachat - ' + [m.marque, m.modele, m.immatriculation].filter(Boolean).join(' '));
    });
    d.showModal(); iM.focus();
  }
  /* ---------- Facture des frais de diffusion (dépôt-vente) ---------- */
  function factureHTML(f, m, c) {
    c = c || {};
    var ttc = Number(f.montant_ttc), taux = Number(f.taux_tva || 20);
    var ht = Math.round(ttc / (1 + taux / 100) * 100) / 100, tva = Math.round((ttc - ht) * 100) / 100;
    var pro = c.type === 'professionnel';
    var nomClient = pro && c.societe ? c.societe : [c.civilite, c.prenom, (c.nom || '').toUpperCase()].filter(Boolean).join(' ');
    var car = [m.marque, m.modele, m.version].filter(Boolean).join(' ');
    var fin = addMonths(m.date_debut, m.duree_mois);
    return '<article class="mv"><section class="mv-page">' + docHead('Facture', 'N° ' + esc(f.numero) + ' · ' + frDate(f.date_facture)) +
      '<div class="mv-parties">' +
        '<div class="mv-panel"><p class="mv-label">Émetteur</p><p class="mv-name">CANACARS SASU</p><p>15 rue des Halles, 75001 Paris<br>SIREN 898 738 570 · RCS Paris<br>TVA intracommunautaire FR36898738570<br>' + esc(SOCIETE.tel) + ' · ' + esc(SOCIETE.email) + '</p></div>' +
        '<div class="mv-panel"><p class="mv-label">Client</p><p class="mv-name">' + esc(nomClient || '—') + '</p><p>' +
          esc(c.adresse || '') + (c.adresse ? '<br>' : '') + esc([c.code_postal, c.ville].filter(Boolean).join(' ')) +
          (pro && c.siret ? '<br>SIRET ' + esc(c.siret) : '') + '</p></div>' +
      '</div>' +
      '<div class="fx-meta">' + cell('Numéro de facture', f.numero) + cell('Date de facture', frDate(f.date_facture)) + cell('Date de la prestation', frDate(m.date_debut)) + cell('Référence', 'Mandat de dépôt-vente du ' + frDate(m.date_debut)) + '</div>' +
      '<table class="fx-table"><thead><tr><th>Désignation</th><th>Qté</th><th>Prix unit. HT</th><th>TVA</th><th>Total HT</th></tr></thead><tbody>' +
        '<tr><td><strong>' + esc(f.libelle) + '</strong><br><span>' + esc(car) + (m.immatriculation ? ' · ' + esc(m.immatriculation) : '') + '<br>Mandat du ' + frDate(m.date_debut) + ' au ' + frDate(fin) + '</span></td>' +
        '<td>1</td><td>' + eur2(ht) + '</td><td>' + String(taux).replace('.', ',') + ' %</td><td>' + eur2(ht) + '</td></tr>' +
      '</tbody></table>' +
      '<div class="fx-totals"><div><span>Total HT</span><b>' + eur2(ht) + '</b></div><div><span>TVA ' + String(taux).replace('.', ',') + ' %</span><b>' + eur2(tva) + '</b></div><div class="fx-ttc"><span>Total TTC</span><strong>' + eur2(ttc) + '</strong></div></div>' +
      '<div class="mv-block fx-legal"><p class="mv-label">Conditions</p><p>Paiement à réception de la facture, par virement. Pas d’escompte pour paiement anticipé.' +
        (pro ? ' En cas de retard de paiement, pénalités au taux de trois fois le taux d’intérêt légal et indemnité forfaitaire de 40 € pour frais de recouvrement (articles L. 441-10 et D. 441-5 du code de commerce).' : '') +
        '</p><p>Ces frais de dossier couvrent la préparation et la diffusion de l’annonce du véhicule pendant la durée du mandat. Ils sont dus indépendamment de la vente du véhicule.</p></div>' +
      docFoot(1, 1) + '</section></article>';
  }
  function factureDiffusion(m) {
    var c = clientById(m.client_id);
    if (!c) { window.alert('Choisissez d’abord le client du mandat.'); return; }
    var btn = $('#ga-facture'); btn.disabled = true;
    var fname = function (f) { return 'Facture ' + f.numero + ' - ' + [m.marque, m.modele].filter(Boolean).join(' '); };
    api('/rest/v1/factures?mandat_id=eq.' + encodeURIComponent(m.id) + '&select=*&order=created_at.asc').then(function (rows) {
      if (rows && rows.length) return factureExistante(rows[0], m, c);
      // Date et montant au choix avant d'attribuer le numéro définitif
      return api('/rest/v1/factures?select=numero,date_facture&order=date_facture.desc,created_at.desc&limit=1').catch(function () { return []; }).then(function (last) {
        return factureDialog(m, c, last && last[0]);
      }).then(function (choix) {
        if (!choix) return null;
        return api('/rest/v1/factures', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
          body: JSON.stringify({ mandat_id: m.id, client_id: c.id, libelle: 'Frais de dossier – diffusion du véhicule', montant_ttc: choix.montant, date_facture: choix.date, taux_tva: 20 }) })
          .then(function (r) { return r && r[0]; });
      });
    }).then(function (f) {
      if (!f) return;
      printDoc(factureHTML(f, m, c), null, fname(f));
      updateFactureBtn(m);
    }).catch(function (e) {
      window.alert(/relation|does not exist|PGRST205|schema cache/i.test(e.message) ? 'La table des factures n’existe pas encore dans Supabase (fichier outils/factures.sql).' : 'Facture impossible : ' + e.message);
    }).then(function () { btn.disabled = false; });
  }
  /* Facture déjà créée : re-télécharger ou supprimer (facture d'essai ou jamais envoyée) */
  function factureExistante(fx, m, c) {
    return new Promise(function (resolve) {
      var d = el('dialog', { class: 'sell-dlg', 'aria-labelledby': 'fxe-title' });
      var f = el('form', { method: 'dialog', class: 'sell-form' });
      f.appendChild(el('h2', { id: 'fxe-title', text: 'Facture ' + fx.numero }));
      f.appendChild(el('p', { class: 'muted sell-sub', text: clientName(c) + ' · ' + frDate(fx.date_facture) + ' · ' + eur2(Number(fx.montant_ttc)) + ' TTC' }));
      f.appendChild(el('p', { class: 'muted', style: 'font-size:13px;margin:0', text: 'Pour changer la date ou le montant, supprimez cette facture puis recréez-la. Ne supprimez qu’une facture d’essai ou jamais envoyée au client : pour une facture envoyée, il faut un avoir.' }));
      var bDel = el('button', { type: 'button', class: 'btn btn-outline fx-del', text: 'Supprimer la facture' });
      var bC = el('button', { type: 'button', class: 'btn btn-outline', text: 'Fermer' });
      var bDl = el('button', { type: 'submit', class: 'btn btn-red', text: 'Télécharger le PDF' });
      var st = el('p', { class: 'form-status', role: 'status' });
      f.appendChild(st); f.appendChild(el('div', { class: 'sell-actions fx-actions' }, [bDel, el('span', { style: 'flex:1' }), bC, bDl]));
      d.appendChild(f); document.body.appendChild(d);
      var done = false;
      function close(v) { if (done) return; done = true; d.close(); d.remove(); resolve(v); }
      bC.addEventListener('click', function () { close(null); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); close(null); });
      f.addEventListener('submit', function (e) { e.preventDefault(); close(fx); });
      bDel.addEventListener('click', function () {
        if (!window.confirm('Supprimer définitivement la facture ' + fx.numero + ' ?\n\nCe numéro ne sera pas réutilisé.')) return;
        bDel.disabled = true;
        api('/rest/v1/factures?id=eq.' + encodeURIComponent(fx.id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } }).then(function () {
          close(null); updateFactureBtn(m);
          window.alert('Facture ' + fx.numero + ' supprimée. Cliquez à nouveau sur le bouton pour créer la facture avec la date et le montant de votre choix.');
        }).catch(function (err) { bDel.disabled = false; st.className = 'form-status err'; st.textContent = 'Suppression impossible : ' + err.message; });
      });
      d.showModal();
    });
  }
  function factureDialog(m, c, last) {
    return new Promise(function (resolve) {
      var d = el('dialog', { class: 'sell-dlg', 'aria-labelledby': 'fx-title' });
      var f = el('form', { method: 'dialog', class: 'sell-form' });
      f.appendChild(el('h2', { id: 'fx-title', text: 'Facture des frais de diffusion' }));
      f.appendChild(el('p', { class: 'muted sell-sub', text: clientName(c) + ' · ' + [m.marque, m.modele, m.immatriculation].filter(Boolean).join(' ') }));
      var today = todayIso();
      var iD = el('input', { type: 'date', required: 'required', value: today });
      if (last && last.date_facture) iD.min = last.date_facture;
      var def = m.frais_diffusion != null ? m.frais_diffusion : 49;
      var iM = el('input', { inputmode: 'decimal', required: 'required', autocomplete: 'off', value: String(def).replace('.', ',') });
      var info = el('p', { class: 'cp-res' });
      function dec(v) { var n = parseFloat(String(v || '').replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 0 : Math.round(n * 100) / 100; }
      function upd() { var t = dec(iM.value), ht = Math.round(t / 1.2 * 100) / 100; info.textContent = eur2(ht) + ' HT + ' + eur2(Math.round((t - ht) * 100) / 100) + ' de TVA = ' + eur2(t) + ' TTC'; }
      iM.addEventListener('input', upd); upd();
      f.appendChild(el('div', { class: 'sell-grid' }, [
        el('label', { class: 'field' }, [document.createTextNode('Date de la facture'), iD]),
        el('label', { class: 'field' }, [document.createTextNode('Montant TTC (€)'), iM])
      ]));
      f.appendChild(info);
      if (last && last.numero) f.appendChild(el('p', { class: 'muted', style: 'font-size:13px;margin:0', text: 'Dernière facture : ' + last.numero + ' du ' + frDate(last.date_facture) + '. La date ne peut pas être antérieure, pour garder la numérotation dans l’ordre.' }));
      f.appendChild(el('p', { class: 'muted', style: 'font-size:13px;margin:0', text: 'Un numéro de facture définitif sera attribué : la facture ne pourra plus être modifiée ensuite.' }));
      var st = el('p', { class: 'form-status', role: 'status' });
      var bC = el('button', { type: 'button', class: 'btn btn-outline', text: 'Annuler' });
      var bOk = el('button', { type: 'submit', class: 'btn btn-red', text: 'Créer la facture' });
      f.appendChild(st); f.appendChild(el('div', { class: 'sell-actions' }, [bC, bOk]));
      d.appendChild(f); document.body.appendChild(d);
      var done = false;
      function close(v) { if (done) return; done = true; d.close(); d.remove(); resolve(v); }
      bC.addEventListener('click', function () { close(null); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); close(null); });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var montant = dec(iM.value);
        if (!iD.value) { st.className = 'form-status err'; st.textContent = 'Indiquez la date.'; return; }
        if (last && last.date_facture && iD.value < last.date_facture) { st.className = 'form-status err'; st.textContent = 'La date ne peut pas être antérieure à la dernière facture (' + frDate(last.date_facture) + ').'; return; }
        if (!(montant > 0)) { st.className = 'form-status err'; st.textContent = 'Indiquez un montant.'; return; }
        close({ date: iD.value, montant: montant });
      });
      d.showModal(); iM.focus();
    });
  }
  function updateFactureBtn(m) {
    var b = $('#ga-facture'); if (!b) return;
    b.textContent = 'Facture frais de diffusion (PDF)';
    if (!m) return;
    api('/rest/v1/factures?mandat_id=eq.' + encodeURIComponent(m.id) + '&select=numero').then(function (r) {
      if (r && r.length && currentM() === m) b.textContent = 'Facture ' + r[0].numero + ' (PDF)';
    }).catch(function () {});
  }
  /* ---------- Compromis de vente entre particuliers (vendeur du mandat / acheteur) ----------
     Document neutre : aucune mention de CANACARS. */
  var CP_REGL = ['CashSentinel', 'Virement bancaire', 'Virement instantané', 'Chèque de banque', 'Financement à crédit'];
  function cpName(p) { p = p || {}; return [(p.nom || '').toUpperCase(), p.prenom].filter(Boolean).join(' ') || '…………………………'; }
  function personHTML(label, role, p) {
    p = p || {};
    return '<div class="mv-panel"><p class="mv-label">' + label + '</p><p class="mv-name">' + esc(cpName(p)) + '</p><p>' +
      esc(p.adresse || '') + (p.adresse ? '<br>' : '') + esc([p.code_postal, p.ville].filter(Boolean).join(' ')) +
      (p.co ? '<br>Co-titulaire : ' + esc(p.co) : '') + '<br><em class="cp-role">Ci-après « ' + role + ' »</em></p></div>';
  }
  function euro0(n) { return Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €'; }
  /* Texte des clauses : repris mot pour mot du modèle de compromis fourni par CANACARS (déc. 2026) */
  function compromisHTML(m, vend, ach, o) {
    var annonce = annoncesCache.filter(function (v) { return v.id === m.annonce_id; })[0] || {};
    var mec = m.date_mec ? frDate(m.date_mec) : (annonce.mise_en_circulation || '');
    var nv = esc(cpName(vend)), na = esc(cpName(ach)) + (ach.co ? ' et ' + esc(ach.co) : '');
    var conds = ['Sous réserve de validité du CT au jour de la livraison.'];
    if (o.c_essai) conds.push('Sous réserve d’un examen visuel et d’un essai du véhicule.');
    if (o.c_ct) conds.push('Sous réserve d’un contrôle technique valide de moins de 6 mois.');
    if (o.c_credit) conds.push('Sous réserve d’acceptation du crédit.');
    if (o.conditions) o.conditions.split(/\n+/).forEach(function (l) { if (l.trim()) conds.push(l.trim()); });
    function art(n, title, body) { return '<section class="cp-a"><h3><b>' + n + '.</b> ' + title + ' :</h3>' + body + '</section>'; }
    function p(t) { return '<p>' + t + '</p>'; }
    var arts = [
      art(1, 'Objet', p('LE VENDEUR <strong>' + nv + '</strong> propriétaire du véhicule désigné ci-dessus, promet de le vendre à : L’ACHETEUR, <strong>' + na + '</strong> qui accepte d’acheter le véhicule sus désigné.')),
      art(2, 'Prix et modalités de paiement', p('Le prix de vente du véhicule convenu est de <strong>' + euro0(o.prix) + '</strong> et sera payé de la façon suivante :') +
        p('La totalité du prix du véhicule soit <strong>' + euro0(o.prix) + '</strong> le jour de signature de l’acte de vente par : <strong>' + esc(o.reglement) + '</strong> au nom du vendeur.') +
        (o.reservation ? p('À la date de signature des présentes : <strong>' + euro0(o.reservation) + '</strong> à titre de droit de réservation, correspondant aux frais de carte grise (' + euro0(o.cg) + ') et aux frais de mise à la route (' + euro0(o.frais) + '). Cette somme est encaissée par l’intermédiaire désigné à l’article 8, chargé des démarches d’immatriculation, du compte séquestre et de la garantie de 6 mois. Elle ne fait pas partie du prix du véhicule et n’est pas versée au Vendeur. Les frais d’ouverture du compte séquestre sont compris dans les frais de mise à la route.') : '')),
      art(3, 'Date de livraison', p('Les Parties conviennent de la date de livraison suivante : <strong>' + frDate(o.livraison) + '</strong>') +
        p('La date de livraison du véhicule ne pourra dépasser de plus de 2 semaines la date initialement prévue.')),
      art(4, 'Conditions suspensives', conds.map(function (c) { return p(esc(c)); }).join('')),
      art(5, 'Annulation de la vente', p('Seule une décision de justice ou un accord commun entre les deux parties peut annuler la vente. À défaut d’exécution de la vente par le Vendeur, ce dernier devra à l’Acheteur une indemnité correspondante au droit de réservation, et le droit de réservation est restitué à l’Acheteur. À défaut d’exécution de la vente par l’Acheteur, le droit de réservation initialement versé est reversé au Vendeur.')),
      art(6, 'Réserve de propriété', p('Le véhicule reste la propriété du Vendeur jusqu’au complet paiement du prix par l’Acheteur.')),
      art(7, 'Élection du domicile', p('Les parties font élection de domicile en leurs demeures respectives, telles qu’elles sont énoncées ci-dessus.')),
      art(8, 'Rôle de l’intermédiaire', p('L’intermédiaire est la société CANACARS SASU, 15 rue des Halles, 75001 Paris, SIREN 898 738 570. Le véhicule est vendu directement par le Vendeur à l’Acheteur. L’intermédiaire n’est pas partie à la vente : il intervient uniquement en qualité de mandataire du Vendeur pour la présentation du véhicule et la mise en relation des parties, ainsi que, pour le compte de l’Acheteur, pour les démarches d’immatriculation et l’ouverture du compte séquestre. Il n’est ni propriétaire, ni vendeur, ni garant du véhicule, et n’encaisse pas le prix du véhicule, versé au Vendeur par le compte séquestre.')),
      art(9, 'État du véhicule et garanties', p('Le Vendeur déclare être propriétaire du véhicule, que celui-ci n’est ni gagé ni frappé d’opposition, que le kilométrage indiqué est à sa connaissance réel, et avoir informé l’Acheteur de tous les défauts dont il a connaissance. L’Acheteur reconnaît avoir pu examiner et essayer le véhicule, qu’il achète dans l’état où il se trouve.') +
        p('Le Vendeur reste seul tenu, à l’égard de l’Acheteur, de la conformité du véhicule et de la garantie des vices cachés (articles 1641 et suivants du Code civil). La garantie de 6 mois comprise dans les frais de mise à la route est assurée par un organisme de garantie extérieur, selon ses propres conditions ; elle n’est pas une garantie donnée par l’intermédiaire.')),
      art(10, 'Documents remis à la livraison', p('Le Vendeur remet à l’Acheteur : le certificat d’immatriculation barré, daté et signé ; le certificat de cession (cerfa n° 15776) ; un certificat de situation administrative (non-gage) de moins de 15 jours ; le procès-verbal de contrôle technique de moins de 6 mois. Le cas échéant, s’il les possède, le Vendeur remet également le carnet et les factures d’entretien ainsi que les jeux de clés en sa possession.'))
    ];
    var obs = [euro0(o.prix) + ' correspondent au montant du véhicule, payé au Vendeur'];
    if (o.reservation) obs.push(euro0(o.cg) + ' correspondent au montant de la carte grise', euro0(o.frais) + ' correspondent au frais de mise à la route (démarches de carte grise + compte séquestre + garantie 6 mois)',
      'Montant de réservation du véhicule ' + euro0(o.reservation) + ' (carte grise + frais de mise à la route)');
    if (o.observations) o.observations.split(/\n/).forEach(function (l) { obs.push(l); });
    arts.push(art(11, 'Observations complémentaires', obs.map(function (l) { return p(esc(l) || '&nbsp;'); }).join('')));
    return '<article class="mv"><section class="mv-page cp-page">' +
      '<header class="mv-head cp-head"><div class="mv-title" style="text-align:left"><h1>Compromis de vente</h1><p>Véhicule d’occasion</p></div><div class="cp-date">Établi le<br><b>' + frDate(o.date) + '</b></div></header>' +
      '<div class="mv-parties">' + personHTML('Entre', 'le Vendeur', vend) + personHTML('Et', 'l’Acheteur', ach) + '</div>' +
      '<p class="cp-intro">Il a été convenu ce qui suit :</p>' +
      '<div class="mv-block"><div class="mv-block-head"><p class="mv-label">Véhicule</p><p class="mv-car">' + esc([m.marque, m.modele].filter(Boolean).join(' ')) + ' <span>' + esc(m.version || '') + '</span></p></div>' +
        '<div class="mv-cells">' + cell('Marque', m.marque) + cell('Modèle', m.modele) + cell('Numéro d’immatriculation', m.immatriculation) +
          cell('N° d’identification (E)', m.vin) + cell('Date de mise en circulation (B)', mec) + cell('Carburant', m.energie) + cell('Kilométrage', m.km != null ? fmtNum(m.km) + ' km' : null) + cell('Dernier contrôle technique', m.ct_date ? frDate(m.ct_date) : null) + '</div></div>' +
      '<div class="cp-money"><div><span>Prix du véhicule</span><strong>' + euro0(o.prix) + '</strong></div><div><span>Réservation</span><b>' + (o.reservation ? euro0(o.reservation) : '—') + '</b></div><div><span>Règlement</span><b>' + esc(o.reglement) + '</b></div><div><span>Livraison</span><b>' + frDate(o.livraison) + '</b></div></div>' +
      '<div class="cp-arts">' + arts.join('') + '</div>' +
      '<p class="mv-place">Fait à <strong>' + esc(o.lieu || '………………') + '</strong> — Le <strong>' + frDate(o.date) + '</strong></p>' +
      '<div class="mv-signs cp-signs' + (ach.co ? ' cp-signs-4' : ' cp-signs-3') + '"><div><p class="mv-label">Signature du vendeur :</p><small>' + nv + '</small></div><div><p class="mv-label">Signature de l’acheteur :</p><small>' + esc(cpName(ach)) + '</small></div>' +
        (ach.co ? '<div><p class="mv-label">Signature du co-titulaire :</p><small>' + esc(ach.co) + '</small></div>' : '') +
        '<div><p class="mv-label">L’intermédiaire :</p><small>CANACARS SASU, représentée par ' + esc(SOCIETE.representant || 'Frédéric Canario, gérant') + ', pour acceptation des articles 2, 5 et 8 uniquement</small></div></div>' +
      '</section></article>';
  }
  function compromisDialog(m) {
    var vend = clientById(m.client_id);
    var annonce = annoncesCache.filter(function (v) { return v.id === m.annonce_id; })[0] || {};
    var KEY = 'canacars-compromis-' + m.id, saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    var d = el('dialog', { class: 'sell-dlg cp-dlg', 'aria-labelledby': 'cp-title' });
    var f = el('form', { method: 'dialog', class: 'sell-form' });
    f.appendChild(el('div', { class: 'cp-top' }, [el('span', { class: 'cp-ico', 'aria-hidden': 'true', text: '✎' }), el('div', {}, [el('h2', { id: 'cp-title', text: 'Créer un compromis de vente' }), el('p', { class: 'muted sell-sub', text: 'Formalisez l’accord entre l’acheteur et le vendeur · ' + [m.marque, m.modele, m.immatriculation].filter(Boolean).join(' ') })])]));
    function fld(label, input, req, wide, hint) { return el('label', { class: 'field' + (wide ? ' cp-wide' : '') }, [el('span', {}, [document.createTextNode(label), req ? el('b', { class: 'cp-req', text: ' *' }) : null].filter(Boolean)), input, hint ? el('small', { class: 'muted', text: hint }) : null].filter(Boolean)); }
    var cols = el('div', { class: 'cp-cols' }), left = el('section', { class: 'cp-box' }), right = el('section', { class: 'cp-box' });
    left.appendChild(el('h3', { text: 'Informations principales' }));
    // Acheteur : client existant ou nouveau
    var selA = el('select', { class: 'g-sel', required: 'required' });
    selA.appendChild(el('option', { value: '', text: 'Choisir l’acheteur…' }));
    clients.filter(function (c) { return c.id !== m.client_id; }).forEach(function (c) { selA.appendChild(el('option', { value: c.id, text: clientName(c) + (c.ville ? ' · ' + c.ville : '') })); });
    selA.appendChild(el('option', { value: '__new', text: '+ Nouvel acheteur' }));
    var nw = el('div', { class: 'cp-new', hidden: 'hidden' });
    var nf = {};
    [['prenom', 'Prénom'], ['nom', 'Nom', true], ['adresse', 'Adresse'], ['code_postal', 'Code postal'], ['ville', 'Ville'], ['telephone', 'Téléphone'], ['email', 'E-mail']].forEach(function (x) {
      nf[x[0]] = el('input', { autocomplete: 'off' }); nw.appendChild(fld(x[1], nf[x[0]], x[2], x[0] === 'adresse'));
    });
    selA.addEventListener('change', function () { nw.hidden = selA.value !== '__new'; nf.nom.required = selA.value === '__new'; });
    left.appendChild(fld('Acheteur', selA, true)); left.appendChild(nw);
    // Co-titulaire
    var coWrap = el('div', { class: 'cp-seg' }), coNon = el('button', { type: 'button', class: 'on', text: 'Non' }), coOui = el('button', { type: 'button', text: 'Oui' });
    var coIn = el('input', { autocomplete: 'off', placeholder: 'Prénom et nom du co-titulaire', hidden: 'hidden' });
    function setCo(on) { coOui.classList.toggle('on', on); coNon.classList.toggle('on', !on); coIn.hidden = !on; if (on) coIn.focus(); }
    coNon.addEventListener('click', function () { setCo(false); }); coOui.addEventListener('click', function () { setCo(true); });
    coWrap.appendChild(coNon); coWrap.appendChild(coOui);
    left.appendChild(el('div', { class: 'field' }, [el('span', { text: 'Co-titulaire (acheteur)' }), coWrap, coIn]));
    var iLiv = el('input', { type: 'date', required: 'required' });
    left.appendChild(fld('Date de livraison', iLiv, true));
    var prixAnn = annonce.prix || m.prix_affiche;
    var iPrix = el('input', { inputmode: 'numeric', required: 'required', autocomplete: 'off' }); if (prixAnn) iPrix.value = String(prixAnn);
    left.appendChild(fld('Prix du véhicule (€)', iPrix, true, false, (prixAnn ? 'Prix de l’annonce : ' + fmtNum(prixAnn) + ' € · ' : '') + 'payé au vendeur, sans les frais'));
    function dec(v) { var n = parseFloat(String(v || '').replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 0 : Math.round(n * 100) / 100; }
    var iCg = el('input', { inputmode: 'decimal', autocomplete: 'off', placeholder: '220,76' });
    var iFr = el('input', { inputmode: 'decimal', autocomplete: 'off', value: '389' });
    var resOut = el('small', { class: 'cp-res' });
    function updRes() { var t = dec(iCg.value) + dec(iFr.value); resOut.textContent = 'Droit de réservation encaissé par CANACARS : ' + euro0(t) + ' (carte grise + frais de mise à la route)'; }
    iCg.addEventListener('input', updRes); iFr.addEventListener('input', updRes);
    var resRow = el('div', { class: 'cp-pair' }, [fld('Carte grise (€)', iCg), fld('Frais de mise à la route (€)', iFr)]);
    left.appendChild(resRow); left.appendChild(resOut);
    var iReg = el('select', { class: 'g-sel' }, CP_REGL.map(function (r) { return el('option', { value: r, text: r }); })); iReg.value = 'CashSentinel';
    left.appendChild(fld('Mode de règlement', iReg, false, false, 'Repris sur le compromis, article « Prix et modalités de paiement »'));
    var iLieu = el('input', { autocomplete: 'off', value: lieuSignature(todayIso()) });
    left.appendChild(fld('Fait à', iLieu));
    right.appendChild(el('h3', { text: 'Conditions' }));
    function tog(text) {
      var i = el('input', { type: 'checkbox', class: 'cp-tog-in' });
      right.appendChild(el('label', { class: 'cp-tog' }, [i, el('span', { class: 'cp-switch', 'aria-hidden': 'true' }), el('span', { text: text })]));
      return i;
    }
    var t1 = tog('Sous réserve d’un examen visuel et d’un essai du véhicule');
    var t2 = tog('Sous réserve d’un contrôle technique valide de moins de 6 mois');
    var t3 = tog('Sous réserve d’acceptation du crédit');
    var iCond = el('textarea', { rows: '4', placeholder: 'Décrivez les conditions suspensives complémentaires.' });
    right.appendChild(fld('Conditions suspensives complémentaires', iCond, false, true));
    var iObs = el('textarea', { rows: '4', placeholder: 'Remarques en plus (les montants du véhicule, de la carte grise et des frais s’ajoutent automatiquement)' });
    right.appendChild(fld('Observations', iObs, false, true));
    cols.appendChild(left); cols.appendChild(right); f.appendChild(cols);
    var st = el('p', { class: 'form-status', role: 'status' });
    var bC = el('button', { type: 'button', class: 'btn btn-outline', text: 'Annuler' });
    var bOk = el('button', { type: 'submit', class: 'btn btn-red', text: 'Créer le compromis de vente' });
    f.appendChild(el('div', { class: 'cp-foot' }, [el('span', { class: 'muted', text: '* Champs obligatoires' }), st, el('div', { class: 'sell-actions' }, [bC, bOk])]));
    d.appendChild(f); document.body.appendChild(d);
    // Reprise du dernier brouillon pour ce mandat
    if (saved.acheteur) selA.value = saved.acheteur;
    if (saved.co) { coIn.value = saved.co; setCo(true); }
    if (saved.livraison) iLiv.value = saved.livraison;
    if (saved.prix) iPrix.value = String(saved.prix);
    if (saved.cg != null) iCg.value = String(saved.cg).replace('.', ',');
    if (saved.frais != null) iFr.value = String(saved.frais).replace('.', ',');
    updRes();
    if (saved.reglement) iReg.value = saved.reglement;
    if (saved.lieu) iLieu.value = saved.lieu;
    t1.checked = !!saved.c_essai; t2.checked = !!saved.c_ct; t3.checked = !!saved.c_credit;
    iCond.value = saved.conditions || '';
    // Les montants (véhicule, carte grise, frais, réservation) s'écrivent tout seuls dans les observations ;
    // ce champ ne sert qu'aux remarques en plus. Anciennes saisies pré-remplies ignorées.
    iObs.value = saved.observations && !/correspondent au montant du véhicule/.test(saved.observations) ? saved.observations : '';
    function close() { d.close(); d.remove(); }
    bC.addEventListener('click', close);
    d.addEventListener('cancel', function () { setTimeout(function () { d.remove(); }, 0); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.checkValidity()) { f.reportValidity(); return; }
      if (!vend) { st.className = 'form-status err'; st.textContent = 'Le mandat n’a pas de vendeur : choisissez d’abord le client du mandat.'; return; }
      var o = { date: todayIso(), livraison: iLiv.value, prix: int(iPrix.value), cg: dec(iCg.value), frais: dec(iFr.value), reservation: Math.round((dec(iCg.value) + dec(iFr.value)) * 100) / 100, reglement: iReg.value, lieu: iLieu.value.trim(),
        c_essai: t1.checked, c_ct: t2.checked, c_credit: t3.checked, conditions: iCond.value.trim(), observations: iObs.value.trim() };
      if (!o.prix) { st.className = 'form-status err'; st.textContent = 'Indiquez le prix de vente.'; return; }

      bOk.disabled = true;
      var getAch;
      if (selA.value === '__new') {
        var nc = { type: 'particulier' }; Object.keys(nf).forEach(function (k) { nc[k] = nf[k].value.trim() || null; });
        getAch = api('/rest/v1/clients', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(nc) })
          .then(function (r) { var c = r && r[0]; if (c) clients.push(c); return c; });
      } else getAch = Promise.resolve(clientById(selA.value));
      getAch.then(function (ach) {
        if (!ach) throw new Error('acheteur introuvable');
        var a2 = Object.assign({}, ach, { co: coOui.classList.contains('on') ? coIn.value.trim() : '' });
        try { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, o, { acheteur: ach.id, co: a2.co }))); } catch (e) {}
        close();
        printDoc(compromisHTML(m, vend, a2, o), null, 'Compromis de vente - ' + [m.marque, m.modele, m.immatriculation].filter(Boolean).join(' '));
      }).catch(function (err) { bOk.disabled = false; st.className = 'form-status err'; st.textContent = 'Impossible de créer le compromis : ' + err.message; });
    });
    d.showModal();
  }
  /* ---------- Proposition commerciale (acheteur d'un véhicule en dépôt-vente) ---------- */
  var PC_EXT = { '': { label: 'Aucune', mois: 0 }, bleue: { label: 'Bleue', mois: 0 }, turquoise: { label: 'Turquoise', mois: 47.99 }, orange: { label: 'Orange', mois: 0 } };
  function propositionHTML(m, ach, o) {
    var a = annoncesCache.filter(function (v) { return v.id === m.annonce_id; })[0] || {};
    var photo = a.photos && a.photos[0];
    var mec = m.date_mec ? frDate(m.date_mec) : (a.mise_en_circulation || m.annee || '');
    var puiss = [a.puissance_fiscale ? a.puissance_fiscale + ' CV' : null, a.puissance_ch ? a.puissance_ch + ' ch' : null].filter(Boolean).join(', ');
    var forts = (a.historique && a.historique.options) || [];
    var total = o.prix + o.cg + o.frais;
    var nomA = [ach.civilite, ach.prenom, (ach.nom || '').toUpperCase()].filter(Boolean).join(' ');
    var ext = o.ext && PC_EXT[o.ext] ? PC_EXT[o.ext] : null;
    return '<article class="mv"><section class="mv-page cp-page pc-page">' + docHead('Proposition commerciale', 'Établie le ' + frDate(o.date) + ' · valable jusqu’au ' + frDate(o.validite)) +
      '<div class="mv-parties">' +
        '<div class="mv-panel"><p class="mv-label">Proposition pour</p><p class="mv-name">' + esc(nomA || '—') + '</p><p>' + esc(ach.adresse || '') + (ach.adresse ? '<br>' : '') + esc([ach.code_postal, ach.ville].filter(Boolean).join(' ')) + (ach.adresse || ach.ville ? '<br>' : '') + esc([ach.telephone, ach.email].filter(Boolean).join(' · ')) + '</p></div>' +
        '<div class="mv-panel"><p class="mv-label">Votre interlocuteur</p><p class="mv-name">CANACARS</p><p>' + esc(o.conseiller || '') + (o.conseiller ? '<br>' : '') + esc(SOCIETE.tel) + ' · ' + esc(SOCIETE.email) + '<br>Sur rendez-vous à Athis-Mons (91)</p></div>' +
      '</div>' +
      '<div class="mv-block pc-car">' + (photo ? '<div class="pc-photo" style="background-image:url(&quot;' + esc(photo) + '&quot;)"></div>' : '') +
        '<div class="pc-car-info"><div class="mv-block-head"><p class="mv-label">Le véhicule</p><p class="mv-car">' + esc([m.marque || a.marque, m.modele || a.modele].filter(Boolean).join(' ')) + ' <span>' + esc(m.version || a.version || '') + '</span></p></div>' +
        '<div class="mv-cells">' + [['1re mise en circulation', mec], ['Kilométrage', (m.km != null ? m.km : a.km) != null ? fmtNum(m.km != null ? m.km : a.km) + ' km' : null],
          ['Énergie', m.energie || a.energie], ['Boîte', m.boite || a.boite], ['Puissance', puiss], ['Couleur', m.couleur || a.couleur]]
          .filter(function (x) { return x[1]; }).map(function (x) { return cell(x[0], x[1]); }).join('') + '</div>' +
        (forts.length ? '<div class="pc-forts">' + forts.map(function (x) { return '<span>✓ ' + esc(x) + '</span>'; }).join('') + '</div>' : '') +
      '</div></div>' +
      '<div class="mv-block"><p class="mv-label">Notre proposition</p><table class="fx-table pc-table"><tbody>' +
        '<tr><td><strong>Prix du véhicule</strong><br><span>Véhicule vendu en dépôt-vente par son propriétaire, payé au vendeur par compte séquestre</span></td><td>' + eur2(o.prix) + '</td></tr>' +
        '<tr><td><strong>Carte grise</strong><br><span>Taxe d’immatriculation, selon votre département</span></td><td>' + eur2(o.cg) + '</td></tr>' +
        '<tr><td><strong>Frais de mise à la route</strong><br><span>Démarches de carte grise, compte séquestre et garantie 6 mois</span></td><td>' + eur2(o.frais) + '</td></tr>' +
      '</tbody></table>' +
      '<div class="fx-totals pc-totals"><div class="fx-ttc"><span>Total TTC</span><strong>' + eur2(total) + '</strong></div></div></div>' +
      (ext && o.ext ? '<div class="mv-block pc-ext"><p class="mv-label">En option · extension de garantie ' + esc(ext.label) + '</p><p><strong>' + eur2(o.extMois) + ' par mois</strong>, engagement minimal de 12 mois, extensible jusqu’à 60 mois. Souscription le jour de la livraison du véhicule, sur présentation d’un RIB.</p></div>' : '') +
      '<div class="mv-block"><p class="mv-label">Modalités de paiement</p><div class="mv-rows">' +
          '<div><span>À la signature du compromis : réservation (carte grise + frais de mise à la route)</span><b>' + eur2(o.cg + o.frais) + '</b></div>' +
          '<div><span>Le jour de la vente : prix du véhicule, versé au vendeur par compte séquestre CashSentinel</span><b>' + eur2(o.prix) + '</b></div></div>' +
          '<p class="pc-small pc-inclus">Inclus : garantie 6 mois · démarches de carte grise · paiement sécurisé par compte séquestre</p></div>' +
      (o.observations ? '<div class="mv-block"><p class="mv-label">Observations</p><p>' + esc(o.observations).replace(/\n/g, '<br>') + '</p></div>' : '') +
      '<p class="pc-small">Proposition valable jusqu’au ' + frDate(o.validite) + ', sous réserve de disponibilité du véhicule. Elle ne vaut pas compromis de vente.</p>' +
      '<div class="mv-signs"><div><p class="mv-label">Le client</p><small>Mention « Bon pour accord », date et signature</small></div><div><p class="mv-label">CANACARS</p><small>' + esc(o.conseiller || SOCIETE.representant) + '</small></div></div>' +
      docFoot(1, 1) + '</section></article>';
  }
  function propositionDialog(m) {
    var a = annoncesCache.filter(function (v) { return v.id === m.annonce_id; })[0] || {};
    var KEY = 'canacars-proposition-' + m.id, saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    function dec(v) { var n = parseFloat(String(v || '').replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 0 : Math.round(n * 100) / 100; }
    var d = el('dialog', { class: 'sell-dlg cp-dlg', 'aria-labelledby': 'pc-title' });
    var f = el('form', { method: 'dialog', class: 'sell-form' });
    f.appendChild(el('div', { class: 'cp-top' }, [el('span', { class: 'cp-ico', 'aria-hidden': 'true', text: '€' }), el('div', {}, [el('h2', { id: 'pc-title', text: 'Proposition commerciale' }), el('p', { class: 'muted sell-sub', text: 'Pour un acheteur intéressé · ' + [m.marque, m.modele, m.immatriculation].filter(Boolean).join(' ') })])]));
    function fld(label, input, req, hint) { return el('label', { class: 'field' }, [el('span', {}, [document.createTextNode(label), req ? el('b', { class: 'cp-req', text: ' *' }) : null].filter(Boolean)), input, hint ? el('small', { class: 'muted', text: hint }) : null].filter(Boolean)); }
    var cols = el('div', { class: 'cp-cols' }), left = el('section', { class: 'cp-box' }), right = el('section', { class: 'cp-box' });
    left.appendChild(el('h3', { text: 'Client' }));
    var selA = el('select', { class: 'g-sel', required: 'required' });
    selA.appendChild(el('option', { value: '', text: 'Choisir le client…' }));
    clients.filter(function (c) { return c.id !== m.client_id; }).forEach(function (c) { selA.appendChild(el('option', { value: c.id, text: clientName(c) + (c.ville ? ' · ' + c.ville : '') })); });
    selA.appendChild(el('option', { value: '__new', text: '+ Nouveau client' }));
    var nw = el('div', { class: 'cp-new', hidden: 'hidden' }), nf = {};
    [['prenom', 'Prénom'], ['nom', 'Nom', true], ['telephone', 'Téléphone'], ['email', 'E-mail'], ['code_postal', 'Code postal'], ['ville', 'Ville']].forEach(function (x) { nf[x[0]] = el('input', { autocomplete: 'off' }); nw.appendChild(fld(x[1], nf[x[0]], x[2])); });
    selA.addEventListener('change', function () { nw.hidden = selA.value !== '__new'; nf.nom.required = selA.value === '__new'; });
    left.appendChild(fld('Client', selA, true)); left.appendChild(nw);
    var iCons = el('input', { autocomplete: 'off', value: saved.conseiller || 'André Canario, conseiller commercial' });
    left.appendChild(fld('Votre interlocuteur', iCons));
    var iVal = el('select', { class: 'g-sel' }, [3, 7, 15, 30].map(function (n) { return el('option', { value: String(n), text: n + ' jours' }); })); iVal.value = saved.val || '7';
    left.appendChild(fld('Validité', iVal));
    var iObs = el('textarea', { rows: '3', placeholder: 'Ex. : remise accordée, accessoires inclus, disponibilité…' }); iObs.value = saved.observations || '';
    left.appendChild(fld('Observations', iObs));
    right.appendChild(el('h3', { text: 'Montants' }));
    var prixAnn = a.prix || m.prix_affiche;
    var iPrix = el('input', { inputmode: 'numeric', required: 'required', autocomplete: 'off', value: String(saved.prix || prixAnn || '') });
    right.appendChild(fld('Prix du véhicule (€)', iPrix, true, prixAnn ? 'Prix de l’annonce : ' + fmtNum(prixAnn) + ' €' : null));
    var iCg = el('input', { inputmode: 'decimal', autocomplete: 'off', placeholder: '220,76', value: saved.cg != null ? String(saved.cg).replace('.', ',') : '' });
    var iFr = el('input', { inputmode: 'decimal', autocomplete: 'off', value: saved.frais != null ? String(saved.frais).replace('.', ',') : '389' });
    right.appendChild(el('div', { class: 'cp-pair' }, [fld('Carte grise (€)', iCg), fld('Frais de mise à la route (€)', iFr)]));
    var iExt = el('select', { class: 'g-sel' }, Object.keys(PC_EXT).map(function (k) { return el('option', { value: k, text: PC_EXT[k].label }); }));
    var iExtM = el('input', { inputmode: 'decimal', autocomplete: 'off', placeholder: '47,99' });
    var extRow = el('div', { class: 'cp-pair' }, [fld('Extension de garantie (option)', iExt), fld('Prix par mois (€)', iExtM)]);
    right.appendChild(extRow);
    iExt.addEventListener('change', function () { var x = PC_EXT[iExt.value]; if (x && x.mois && !iExtM.value) iExtM.value = String(x.mois).replace('.', ','); upd(); });
    if (saved.ext) iExt.value = saved.ext; if (saved.extMois) iExtM.value = String(saved.extMois).replace('.', ',');
    var tot = el('p', { class: 'cp-res' });
    function upd() { tot.textContent = 'Total TTC : ' + eur2(dec(iPrix.value) + dec(iCg.value) + dec(iFr.value)) + ' · dont réservation ' + eur2(dec(iCg.value) + dec(iFr.value)); iExtM.parentNode.style.opacity = iExt.value ? '1' : '.4'; }
    [iPrix, iCg, iFr].forEach(function (x) { x.addEventListener('input', upd); });
    right.appendChild(tot); upd();
    if (saved.acheteur) selA.value = saved.acheteur;
    cols.appendChild(left); cols.appendChild(right); f.appendChild(cols);
    var st = el('p', { class: 'form-status', role: 'status' });
    var bC = el('button', { type: 'button', class: 'btn btn-outline', text: 'Annuler' });
    var bOk = el('button', { type: 'submit', class: 'btn btn-red', text: 'Télécharger la proposition' });
    f.appendChild(el('div', { class: 'cp-foot' }, [el('span', { class: 'muted', text: '* Champs obligatoires' }), st, el('div', { class: 'sell-actions' }, [bC, bOk])]));
    d.appendChild(f); document.body.appendChild(d);
    function close() { d.close(); d.remove(); }
    bC.addEventListener('click', close);
    d.addEventListener('cancel', function () { setTimeout(function () { d.remove(); }, 0); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.checkValidity()) { f.reportValidity(); return; }
      var date = todayIso();
      var o = { date: date, validite: addDays(date, +iVal.value), prix: dec(iPrix.value), cg: dec(iCg.value), frais: dec(iFr.value), ext: iExt.value, extMois: dec(iExtM.value), conseiller: iCons.value.trim(), observations: iObs.value.trim() };
      if (o.ext && !o.extMois) { st.className = 'form-status err'; st.textContent = 'Indiquez le prix par mois de l’extension de garantie.'; return; }
      bOk.disabled = true;
      var getA = selA.value === '__new'
        ? api('/rest/v1/clients', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify((function () { var c = { type: 'particulier' }; Object.keys(nf).forEach(function (k) { c[k] = nf[k].value.trim() || null; }); return c; })()) }).then(function (r) { var c = r && r[0]; if (c) clients.push(c); return c; })
        : Promise.resolve(clientById(selA.value));
      getA.then(function (ach) {
        if (!ach) throw new Error('client introuvable');
        try { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, o, { acheteur: ach.id, val: iVal.value }))); } catch (e2) {}
        close();
        printDoc(propositionHTML(m, ach, o), null, 'Proposition commerciale - ' + [m.marque, m.modele].filter(Boolean).join(' ') + ' - ' + clientName(ach));
      }).catch(function (err) { bOk.disabled = false; st.className = 'form-status err'; st.textContent = 'Impossible de créer la proposition : ' + err.message; });
    });
    d.showModal();
  }
  /* Garantie 6 mois : non applicable au-delà de 20 ans (même règle que main.js, côté site) */
  function garantieOk(m, an) {
    var limit = new Date(); limit.setFullYear(limit.getFullYear() - 20);
    var iso = String(m.date_mec || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    var fr = String(an.mise_en_circulation || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    var d = iso ? new Date(+iso[1], iso[2] - 1, +iso[3]) : fr ? new Date(+fr[3], fr[2] - 1, +fr[1]) : null;
    if (d) return d >= limit;
    var y = parseInt(m.annee || an.annee, 10);
    return !y || y >= limit.getFullYear();
  }
  function parebriseHTML(m) {
    var an = annoncesCache.filter(function (v) { return v.id === m.annonce_id; })[0] || {};
    var h = an.historique || {};
    var annee = m.annee || (m.date_mec ? m.date_mec.slice(0, 4) : '');
    var specs = [
      ['Année', annee], ['Kilométrage', m.km != null ? fmtNum(m.km) + ' km' : ''], ['Énergie', m.energie],
      ['Boîte', m.boite], ['Puissance', [an.puissance_ch ? an.puissance_ch + ' ch' : null, an.puissance_fiscale ? an.puissance_fiscale + ' CV' : null].filter(Boolean).join(' · ')],
      ['Couleur', m.couleur]
    ].filter(function (x) { return x[1]; });
    var opts = (h.options || []).slice(0, 6);
    var crit = an.critair || '';
    var critN = /vert|électrique/i.test(crit) ? '0' : (crit.match(/[1-5]/) || [''])[0];
    var perks = ['Garantie 6 mois incluse', 'Reprise de votre véhicule', 'Carte grise faite pour vous', 'Historique et entretien sur demande'];
    if (!garantieOk(m, an)) perks.shift();
    return '<article class="pbx">' +
      '<header class="pbx-head">' + LOGO + '<div class="pbx-tag">Véhicule d’occasion sélectionné</div></header>' +
      '<div class="pbx-main">' +
        '<div class="pbx-left">' +
          '<p class="pbx-brand">' + esc(m.marque || '') + '</p>' +
          '<h1 class="pbx-model">' + esc(m.modele || '') + '</h1>' +
          '<p class="pbx-version">' + esc(m.version || '') + '</p>' +
          '<div class="pbx-specs">' + specs.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><strong>' + esc(x[1]) + '</strong></div>'; }).join('') + '</div>' +
          (opts.length ? '<div class="pbx-opts">' + opts.map(function (o) { return '<span>✓ ' + esc(o) + '</span>'; }).join('') + '</div>' : '') +
        '</div>' +
        '<div class="pbx-right">' +
          '<div class="pbx-pricebox"><span>Prix</span><strong>' + (m.prix_affiche != null ? fmtNum(m.prix_affiche) + ' €' : '—') + '</strong>' +
            (critN ? '<em class="pbx-crit critair-' + critN + '"><b>' + critN + '</b>Crit’Air ' + critN + '</em>' : '') + '</div>' +
          '<ul class="pbx-perks">' + perks.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '</div>' +
      '</div>' +
      '<footer class="pbx-foot"><div><span>Renseignements et essai</span><strong>' + esc(SOCIETE.tel) + '</strong></div><div class="pbx-site">canacars-automobiles.fr</div></footer>' +
    '</article>';
  }
})();
