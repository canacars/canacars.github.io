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
    $('#gm-rows').innerHTML = '<tr><td colspan="6" class="muted">Chargement…</td></tr>';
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
    if (!list.length) { tb.appendChild(el('tr', {}, [el('td', { colspan: '6', class: 'muted', text: mandats.length ? 'Aucun mandat ne correspond.' : 'Aucun mandat pour le moment. Cliquez sur « Nouveau mandat ».' })])); return; }
    list.forEach(function (m) {
      var fin = addMonths(m.date_debut, m.duree_mois), late = m.statut === 'en_cours' && fin < today();
      var st = STATUTS[m.statut] || STATUTS.en_cours;
      var tr = el('tr', { class: 'g-row' + (m.statut === 'en_cours' ? '' : ' is-sold') }, [
        el('td', { text: 'n° ' + m.numero }),
        el('td', {}, [el('strong', { text: [m.marque, m.modele].filter(Boolean).join(' ') }), el('span', { class: 'g-sub', text: [m.immatriculation, m.km != null ? fmtNum(m.km) + ' km' : null].filter(Boolean).join(' · ') })]),
        el('td', { text: clientName(clientById(m.client_id)) }),
        el('td', { text: eur(m.prix_affiche) }),
        el('td', { class: late ? 'g-late' : '', text: frDate(fin) + (late ? ' · dépassé' : '') }),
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
      $('#gmf-title').textContent = m ? 'Mandat n° ' + m.numero + ' · ' + [m.marque, m.modele].filter(Boolean).join(' ') : 'Nouveau mandat';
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
    api('/rest/v1/vehicules?select=id,marque,modele,version,annee,km,energie,boite,couleur,prix,mise_en_circulation,publie,historique&order=date_ajout.desc').then(function (rows) {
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
    ['#ga-mandat', '#ga-parebrise', '#ga-publier'].forEach(function (s) { $(s).disabled = !m; });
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
        $('#gmf-title').textContent = 'Mandat n° ' + fresh.numero + ' · ' + [fresh.marque, fresh.modele].filter(Boolean).join(' ');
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
  $('#ga-mandat').addEventListener('click', function () { var m = currentM(); if (m) printDoc(mandatHTML(m, clientById(m.client_id))); });
  $('#ga-parebrise').addEventListener('click', function () { var m = currentM(); if (m) printDoc(parebriseHTML(m), 'landscape'); });

  /* ---------- clients ---------- */
  var cFilter = 'tous';
  segment('#gc-filter', function (f) { cFilter = f; renderClients(); });
  $('#gc-search').addEventListener('input', renderClients);
  function loadClients() {
    $('#gc-rows').innerHTML = '<tr><td colspan="6" class="muted">Chargement…</td></tr>';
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
    if (!list.length) { tb.appendChild(el('tr', {}, [el('td', { colspan: '6', class: 'muted', text: clients.length ? 'Aucun client ne correspond.' : 'Aucun client pour le moment.' })])); return; }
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
  function printDoc(html, orientation) {
    var area = $('#print-area');
    area.innerHTML = html;
    area.className = orientation === 'landscape' ? 'landscape' : '';
    document.body.classList.add('printing');
    var done = function () { document.body.classList.remove('printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(function () { window.print(); setTimeout(done, 1000); }, 50);
  }
  function line(label, val) { return '<tr><th>' + esc(label) + '</th><td>' + (val == null || val === '' ? '<span class="blank"></span>' : esc(val)) + '</td></tr>'; }
  function mandatHTML(m, c) {
    c = c || {};
    var fin = addMonths(m.date_debut, m.duree_mois);
    return '<article class="doc">' +
      '<header class="doc-head"><div><strong class="doc-brand">' + SOCIETE.nom + '</strong><br>' + esc(SOCIETE.forme + ' · SIREN ' + SOCIETE.siren) + '<br>' + esc(SOCIETE.adresse) + '<br>' + esc(SOCIETE.tel + ' · ' + SOCIETE.email) + '</div>' +
      '<div class="doc-ref">Mandat de vente n° ' + m.numero + '<br>Établi le ' + frDate(m.date_debut) + '</div></header>' +
      '<h1>Mandat de vente sans exclusivité — dépôt-vente</h1>' +
      '<h2>Entre les soussignés</h2>' +
      '<p><strong>Le mandant (vendeur) :</strong> ' + esc([c.civilite, c.prenom, (c.nom || '')].filter(Boolean).join(' ')) + (c.societe ? ', ' + esc(c.societe) + (c.siret ? ' (SIRET ' + esc(c.siret) + ')' : '') : '') +
      ', demeurant ' + esc([c.adresse, c.code_postal, c.ville].filter(Boolean).join(' ') || '……………………………………………') + ', tél. ' + esc(c.telephone || '…………………') + ', e-mail ' + esc(c.email || '…………………') + '.</p>' +
      '<p><strong>Le mandataire :</strong> ' + esc(SOCIETE.nom + ', ' + SOCIETE.forme + ', SIREN ' + SOCIETE.siren + ', ' + SOCIETE.adresse + ', représentée par ' + SOCIETE.representant) + '.</p>' +
      '<h2>1. Véhicule confié</h2><table class="doc-table">' +
      line('Marque et modèle', [m.marque, m.modele].filter(Boolean).join(' ')) + line('Version', m.version) + line('Immatriculation', m.immatriculation) + line('N° de série (VIN)', m.vin) +
      line('1re mise en circulation', m.date_mec ? frDate(m.date_mec) : null) + line('Kilométrage déclaré', m.km != null ? fmtNum(m.km) + ' km' : null) +
      line('Énergie / boîte', [m.energie, m.boite].filter(Boolean).join(' / ')) + line('Couleur', m.couleur) + line('Contrôle technique', m.ct_date ? 'du ' + frDate(m.ct_date) + (m.ct_ok ? ', favorable' : '') : null) + '</table>' +
      '<h2>2. Prix et rémunération</h2><table class="doc-table">' +
      line('Prix de vente affiché', eur(m.prix_affiche) + ' TTC') + line('Net vendeur', eur(m.net_vendeur)) +
      line('Commission du mandataire', eur(m.commission) + ' TTC, due uniquement en cas de vente') + '</table>' +
      '<p>Toute baisse de prix fera l’objet d’un accord écrit du mandant. La vente est conclue directement entre le mandant et l’acheteur ; le mandant est payé par virement le jour de la vente.</p>' +
      '<h2>3. Durée</h2><p>Le présent mandat est consenti pour ' + m.duree_mois + ' mois, du ' + frDate(m.date_debut) + ' au ' + frDate(fin) + ', renouvelable d’un commun accord.</p>' +
      '<h2>4. Retrait du véhicule</h2><p>Le mandant peut reprendre son véhicule à tout moment. Il règle alors uniquement les frais de diffusion de l’annonce, soit ' + eur(m.frais_diffusion) + ' TTC.</p>' +
      '<h2>5. Assurance et engagements du mandant</h2><p>Le mandant conserve l’assurance de son véhicule pendant toute la durée du dépôt. Il certifie être propriétaire du véhicule, que celui-ci est libre de tout gage ou opposition, et que les informations ci-dessus sont exactes. Il remet la carte grise, le double des clés et les justificatifs d’entretien.</p>' +
      '<p class="doc-small">Données personnelles : les informations recueillies servent uniquement à l’exécution du mandat et sont conservées pendant la durée légale. Vous disposez d’un droit d’accès, de rectification et d’effacement auprès de ' + esc(SOCIETE.email) + '.</p>' +
      '<div class="doc-sign"><div>Le mandant<br><small>« Lu et approuvé », date et signature</small></div><div>Pour ' + SOCIETE.nom + '<br><small>' + esc(SOCIETE.representant) + '</small></div></div>' +
      '<p class="doc-foot">Fait en deux exemplaires, à Paris, le ' + frDate(m.date_debut) + '.</p></article>';
  }
  function parebriseHTML(m) {
    var km = m.km != null ? fmtNum(m.km) + ' km' : '';
    return '<article class="doc pb">' +
      '<div class="pb-brand">' + SOCIETE.nom + '</div>' +
      '<div class="pb-title">' + esc([m.marque, m.modele].filter(Boolean).join(' ')) + '</div>' +
      '<div class="pb-version">' + esc(m.version || '') + '</div>' +
      '<div class="pb-specs"><span>' + esc(m.annee || (m.date_mec ? m.date_mec.slice(0, 4) : '')) + '</span><span>' + esc(km) + '</span><span>' + esc(m.energie || '') + '</span><span>' + esc(m.boite || '') + '</span></div>' +
      '<div class="pb-price">' + eur(m.prix_affiche) + '</div>' +
      '<div class="pb-perks">Garantie 6 mois · Reprise possible · Carte grise et démarches incluses</div>' +
      '<div class="pb-foot">' + esc(SOCIETE.tel) + ' · ' + esc(SOCIETE.site) + '</div></article>';
  }
})();
