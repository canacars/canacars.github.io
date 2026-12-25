/* ==========================================================================
   CANACARS — Espace pro (gestion des annonces)
   Supabase via ses API REST, sans bibliothèque :
   - Auth : /auth/v1/token (connexion par e-mail + mot de passe)
   - Annonces : /rest/v1/vehicules (règles RLS : écriture réservée à l'équipe)
   - Photos : /storage/v1/object/photos/<id>/<fichier>
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.CANACARS_CONFIG || {};
  var URL_ = CFG.SUPABASE_URL;
  var KEY = CFG.SUPABASE_ANON_KEY;
  var BUCKET = CFG.PHOTOS_BUCKET || 'photos';
  var SESSION_KEY = 'canacars-admin-session';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  if (!URL_ || URL_ === 'A_CONFIGURER') { $('#view-config').hidden = false; return; }

  /* ---------------- Session ---------------- */
  var session = null;
  function loadSession() { try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { session = null; } }
  function saveSession(s) {
    session = s;
    try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }
  function authCall(grant, body) {
    return fetch(URL_ + '/auth/v1/token?grant_type=' + grant, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j.error_description || j.msg || 'Connexion impossible');
        return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in - 60) * 1000, email: j.user && j.user.email };
      });
    });
  }
  function token() {
    if (!session) return Promise.reject(new Error('non connecté'));
    if (Date.now() < session.expires_at) return Promise.resolve(session.access_token);
    return authCall('refresh_token', { refresh_token: session.refresh_token })
      .then(function (s) { saveSession(s); return s.access_token; })
      .catch(function (e) { saveSession(null); showLogin(); throw e; });
  }
  function api(path, opts) {
    opts = opts || {};
    return token().then(function (t) {
      var h = Object.assign({ apikey: KEY, Authorization: 'Bearer ' + t }, opts.headers || {});
      return fetch(URL_ + path, Object.assign({}, opts, { headers: h }));
    }).then(function (r) {
      if (r.status === 401) { saveSession(null); showLogin(); throw new Error('Session expirée, reconnectez-vous.'); }
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || ('Erreur ' + r.status)); });
      return r.status === 204 ? null : r.text().then(function (t) { return t ? JSON.parse(t) : null; });
    });
  }

  /* ---------------- Vues ---------------- */
  function showLogin() { $('#view-app').hidden = true; $('#view-login').hidden = false; }
  function showApp() { $('#view-login').hidden = true; $('#view-app').hidden = false; }
  var G_VIEWS = ['mandats', 'mandat', 'clients', 'client'];
  function go(view, id) {
    var isG = G_VIEWS.indexOf(view) !== -1;
    $('#view-list').hidden = view !== 'list';
    $('#view-edit').hidden = view === 'list' || isG || view === 'prospection' || view === 'dashboard';
    if (window.CANACARS_GESTION) window.CANACARS_GESTION.hideAll();
    if (window.CANACARS_DASH) window.CANACARS_DASH.hide();
    if (window.CANACARS_PROSPECTION) window.CANACARS_PROSPECTION.hide();
    var navKey = view === 'mandat' ? 'mandats' : view === 'client' ? 'clients' : view;
    $$('.admin-link[data-go]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-go') === navKey); });
    if (view === 'list') loadList();
    else if (view === 'prospection') { if (window.CANACARS_PROSPECTION) window.CANACARS_PROSPECTION.show(); }
    else if (view === 'dashboard') {
      if (window.CANACARS_DASH) window.CANACARS_DASH.show();
      else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { go('dashboard'); }, { once: true });
      else go('list');
    }
    else if (isG) { if (window.CANACARS_GESTION) window.CANACARS_GESTION.show(view, id); }
    else if (id && !all.some(function (x) { return x.id === id; })) { loadList().then(function () { openEditor(id); if (window.CANACARS_DASH) window.CANACARS_DASH.editorOpened(id); }); }
    else { openEditor(id); if (window.CANACARS_DASH) window.CANACARS_DASH.editorOpened(id); }
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]');
    if (!g) return;
    e.preventDefault();
    if ((dirty || pending) && !$('#view-edit').hidden && !window.confirm('Cette annonce n\u2019est pas enregistrée. Quitter quand même ? (Un ajout reste gardé en brouillon.)')) return;
    go(g.getAttribute('data-go'));
  });

  /* ---------------- Connexion ---------------- */
  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, st = $('#login-status');
    st.className = 'form-status'; st.textContent = '';
    authCall('password', { email: f.email.value.trim(), password: f.password.value })
      .then(function (s) { saveSession(s); f.password.value = ''; showApp(); go('dashboard'); })
      .catch(function () { st.className = 'form-status err'; st.textContent = 'E-mail ou mot de passe incorrect.'; });
  });
  $('#logout').addEventListener('click', function () {
    token().then(function (t) {
      return fetch(URL_ + '/auth/v1/logout', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t } });
    }).catch(function () {}).then(function () { saveSession(null); showLogin(); });
  });

  /* ---------------- Utilitaires ---------------- */
  function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function int(v) { var n = parseInt(String(v || '').replace(/[^\d]/g, ''), 10); return isNaN(n) ? null : n; }
  function txt(v) { v = (v || '').trim(); return v || null; }
  function slug(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function status(node, kind, msg) { node.className = 'form-status ' + kind; node.textContent = msg; }

  /* ---------------- Liste ---------------- */
  var all = [];
  function loadList() {
    if (session && session.email) $('#hello').textContent = 'Connecté : ' + session.email + '. Les changements sont en ligne aussitôt.';
    return api('/rest/v1/vehicules?select=*&order=date_ajout.desc,updated_at.desc').then(function (list) {
      all = list || [];
      renderList();
      // Plaques (privées) : mandats et infos privées des annonces
      Promise.all([
        api('/rest/v1/mandats?select=annonce_id,immatriculation&annonce_id=not.is.null').catch(function () { return []; }),
        api('/rest/v1/couts?select=vehicule_id,immatriculation').catch(function () { return []; })
      ]).then(function (r) {
        plates = {};
        (r[0] || []).forEach(function (m) { if (m.immatriculation) plates[m.annonce_id] = (plates[m.annonce_id] || '') + ' ' + m.immatriculation; });
        (r[1] || []).forEach(function (c) { if (c.immatriculation) plates[c.vehicule_id] = (plates[c.vehicule_id] || '') + ' ' + c.immatriculation; });
        if (searchQ) renderList();
      });
    }).catch(function (e) {
      $('#rows').innerHTML = '';
      $('#rows').appendChild(el('tr', {}, [el('td', { colspan: '5', text: 'Impossible de charger les annonces : ' + e.message })]));
    });
  }
  /* Ancienneté des annonces : pastilles et baisse de prix suggérée */
  var AGE_WATCH = 15, AGE_OLD = 31, ageFilter = null;
  /* Recherche : marque, modèle, version, année, plaque */
  var plates = {}, searchQ = '';
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function matches(v) {
    if (!searchQ) return true;
    var hay = norm([v.marque, v.modele, v.version, v.annee, v.energie, v.couleur, v.km, v.prix, plates[v.id]].join(' '));
    var compactHay = hay.replace(/[\s-]/g, ''), q = norm(searchQ), compactQ = q.replace(/[\s-]/g, '');
    if (compactQ.length >= 4 && compactHay.indexOf(compactQ) >= 0) return true;
    return q.split(/\s+/).filter(Boolean).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function ageDays(d) { if (!d) return null; return Math.max(0, Math.floor((Date.now() - new Date(d + 'T12:00:00')) / 864e5)); }
  function ageLevel(days) { return days == null ? null : days >= AGE_OLD ? 'old' : days >= AGE_WATCH ? 'watch' : 'new'; }
  var AGE_TXT = { 'new': 'Récente', watch: 'À surveiller', old: 'À baisser' };
  /* L'ancienneté repart de la dernière baisse de prix */
  function lastDrop(v) { var b = v.historique && v.historique.baisses; return b && b.length ? b[b.length - 1] : null; }
  function refDate(v) { var d = lastDrop(v); return d && d.date > (v.date_ajout || '') ? d.date : v.date_ajout; }
  function refDays(v) { return ageDays(refDate(v)); }
  function suggestedPrice(p) { if (!p) return null; var s = Math.floor(p * 0.97 / 100) * 100 - 10; return s > 0 && s < p ? s : null; }
  window.CANACARS_AGE = { days: ageDays, level: ageLevel, label: AGE_TXT, suggest: suggestedPrice };
  $('#stat-old-btn').addEventListener('click', function () { ageFilter = ageFilter === 'old' ? null : 'old'; renderList(); });
  $('#list-search').addEventListener('input', function (e) { searchQ = e.target.value.trim(); renderList(); });
  $('#age-filter-off').addEventListener('click', function () { ageFilter = null; renderList(); });
  $$('[data-age]').forEach(function (b) { b.addEventListener('click', function () { var a = b.getAttribute('data-age'); ageFilter = ageFilter === a ? null : a; renderList(); }); });
  var AGE_FILTER_TXT = { 'new': 'Annonces récentes', watch: 'Annonces à surveiller', old: 'Annonces anciennes, à baisser' };
  function renderList() {
    var tb = $('#rows'); tb.innerHTML = '';
    function isSold(v) { return !!(v.historique && v.historique.vendu); }
    function isLive(v) { return v.publie && !isSold(v); }
    var olds = all.filter(function (v) { return isLive(v) && ageLevel(refDays(v)) === 'old'; });
    $('#stat-old').textContent = olds.length;
    $('#stat-old-btn').classList.toggle('has', olds.length > 0);
    var byAge = { 'new': [], watch: [], old: olds };
    all.forEach(function (v) { var l = isLive(v) ? ageLevel(refDays(v)) : null; if (l === 'new' || l === 'watch') byAge[l].push(v); });
    $$('[data-age]').forEach(function (b) { var a = b.getAttribute('data-age'); b.setAttribute('aria-pressed', ageFilter === a ? 'true' : 'false'); b.classList.toggle('dim', !!ageFilter && ageFilter !== a); });
    $$('[data-age-count]').forEach(function (c) { c.textContent = byAge[c.getAttribute('data-age-count')].length; });
    $('#stat-old-btn').setAttribute('aria-pressed', ageFilter === 'old' ? 'true' : 'false');
    $('#age-filter').hidden = !ageFilter;
    $('#age-filter-txt').textContent = ageFilter ? AGE_FILTER_TXT[ageFilter] + ' (' + byAge[ageFilter].length + ')' : '';
    $('#stat-online').textContent = all.filter(function (v) { return v.publie && !isSold(v); }).length;
    $('#stat-sold').textContent = all.filter(function (v) { return isSold(v) || !v.publie; }).length;
    $('#stat-depot').textContent = all.filter(function (v) { return v.publie && !isSold(v) && v.type === 'depot-vente'; }).length;
    if (!all.length) {
      tb.appendChild(el('tr', {}, [el('td', { colspan: '5', text: 'Aucune annonce pour le moment. Cliquez sur « Ajouter un véhicule ».' })]));
      return;
    }
    var shown = (ageFilter ? byAge[ageFilter] : all).filter(matches);
    $('#list-search-count').textContent = searchQ ? shown.length + ' résultat' + (shown.length > 1 ? 's' : '') : '';
    if (!shown.length) tb.appendChild(el('tr', {}, [el('td', { colspan: '5', class: 'muted', text: 'Aucun véhicule ne correspond à « ' + searchQ + ' ».' })]));
    shown.forEach(function (v) {
      var thumb = v.photos && v.photos[0] ? el('img', { class: 'veh-thumb', src: v.photos[0], alt: '' }) : el('span', { class: 'veh-thumb' });
      function patch(body, btn) {
        btn.disabled = true;
        body.updated_at = new Date().toISOString();
        return api('/rest/v1/vehicules?id=eq.' + encodeURIComponent(v.id), {
          method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(body)
        }).then(loadList).catch(function (e) { alertRow(e); btn.disabled = false; });
      }
      function withVendu(val, date) {
        var h = Object.assign({}, v.historique || {});
        if (val) h.vendu = date || new Date().toISOString().slice(0, 10); else delete h.vendu;
        return h;
      }
      var sold = isSold(v), actions = [];
      if (v.publie && !sold) {
        var bSold = el('button', { type: 'button', class: 'btn btn-outline btn-sm', text: 'Marquer vendu' });
        bSold.addEventListener('click', function () {
          if (v.type !== 'depot-vente' && window.CANACARS_DASH && window.CANACARS_DASH.sellDialog) {
            window.CANACARS_DASH.sellDialog(v, function (date) { patch({ historique: withVendu(true, date) }, bSold); });
          } else patch({ historique: withVendu(true) }, bSold);
        });
        actions.push(bSold);
      }
      if (v.publie && sold) {
        var bBack = el('button', { type: 'button', class: 'btn btn-outline btn-sm', text: 'Remettre en vente' });
        bBack.addEventListener('click', function () { patch({ historique: withVendu(false) }, bBack); });
        actions.push(bBack);
      }
      if (v.publie) {
        var bOff = el('button', { type: 'button', class: 'btn btn-outline btn-sm', text: 'Retirer du site' });
        bOff.addEventListener('click', function () { patch({ publie: false }, bOff); });
        actions.push(bOff);
      } else {
        var bOn = el('button', { type: 'button', class: 'btn btn-outline btn-sm', text: 'Remettre en ligne' });
        bOn.addEventListener('click', function () { patch({ publie: true, historique: withVendu(false) }, bOn); });
        actions.push(bOn);
      }
      var drop = lastDrop(v), dropped = drop && refDate(v) === drop.date;
      var days = refDays(v), lvl = sold || !v.publie ? null : ageLevel(days), ageBadge = null, priceHelp = null;
      if (lvl) ageBadge = el('em', { class: 'age age-' + lvl,
        title: dropped ? 'Prix baissé de ' + fmtNum(drop.de) + ' € à ' + fmtNum(drop.a) + ' € le ' + drop.date.split('-').reverse().join('/') + ' · en ligne depuis ' + ageDays(v.date_ajout) + ' jours' : 'En ligne depuis ' + days + ' jour' + (days > 1 ? 's' : ''),
        text: dropped && lvl !== 'old' ? 'Prix baissé · il y a ' + days + ' j' : AGE_TXT[lvl] + ' · ' + days + ' j' + (dropped ? ' depuis la baisse' : '') });
      if (lvl === 'old' && v.prix) {
        var sp = suggestedPrice(v.prix);
        if (v.type === 'depot-vente') priceHelp = el('span', { class: 'price-hint', text: 'Baisse à proposer au vendeur' + (sp ? ' (' + fmtNum(sp) + ' €)' : '') });
        else if (sp) {
          var bDown = el('button', { type: 'button', class: 'btn-drop', text: '↓ Baisser à ' + fmtNum(sp) + ' €' });
          bDown.addEventListener('click', function () {
            if (!window.confirm('Passer le prix de ' + v.marque + ' ' + v.modele + ' de ' + fmtNum(v.prix) + ' € à ' + fmtNum(sp) + ' € sur le site ?')) return;
            var h = Object.assign({}, v.historique || {});
            h.baisses = (h.baisses || []).concat([{ date: new Date().toISOString().slice(0, 10), de: v.prix, a: sp }]);
            patch({ prix: sp, historique: h }, bDown);
          });
          priceHelp = bDown;
        }
      }
      if (v.type === 'depot-vente' && !sold && v.publie) {
        var bMail = el('button', { type: 'button', class: 'btn btn-outline btn-sm btn-mail', text: '✉ Écrire au vendeur' });
        bMail.addEventListener('click', function () { if (window.CANACARS_GESTION) window.CANACARS_GESTION.mailMenuForAnnonce(bMail, v); });
        actions.unshift(bMail);
      }
      var statut = !v.publie ? ['pill-off', 'Retiré du site'] : sold ? ['pill-sold', 'Vendu (visible)'] : ['pill-on', 'En ligne'];
      var row = el('tr', { class: 'row-click' + (v.publie && !sold ? '' : ' is-sold'), title: 'Cliquer pour modifier l\u2019annonce' }, [
        el('td', {}, [el('div', { class: 'veh-cell' }, [thumb, el('div', {}, [
          el('strong', { text: v.marque + ' ' + v.modele }),
          el('span', { text: [v.annee, v.km != null ? fmtNum(v.km) + ' km' : null, v.energie].filter(Boolean).join(' · ') }),
          ageBadge
        ])])]),
        el('td', {}, [el('div', { class: 'nowrap', text: v.prix ? fmtNum(v.prix) + ' €' : 'Sur demande' }), priceHelp]),
        el('td', { class: 'nowrap', text: v.type === 'depot-vente' ? 'Dépôt-vente' : 'Stock' }),
        el('td', {}, [el('span', { class: 'pill ' + statut[0], text: statut[1] })]),
        el('td', { class: 'right' }, [el('span', { class: 'row-actions' }, actions)])
      ]);
      row.addEventListener('click', function (e) { if (e.target.closest('button, a')) return; go('edit', v.id); });
      tb.appendChild(row);
    });
  }
  function alertRow(e) { $('#hello').textContent = 'Erreur : ' + e.message; }

  /* ---------------- Éditeur ---------------- */
  var form = $('#vehicle-form');
  var editing = null;   // id de l'annonce modifiée, ou null pour un ajout
  var photos = [];      // URLs publiques, dans l'ordre (0 = principale)
  var draftId = null;   // dossier photos pour un nouvel ajout
  var dirty = false;    // modifications non enregistrées
  var DRAFT_KEY = 'canacars-admin-brouillon';
  function setDirty(v) {
    dirty = v;
    $('#unsaved').hidden = !v;
    if (v && !editing) saveDraft();
  }
  function saveDraft() {
    try {
      var d = collect(); d._draftId = draftId; d._form = {};
      Array.prototype.forEach.call(form.elements, function (f) {
        if (!f.name || f.type === 'file') return;
        if (f.type === 'radio') { if (f.checked) d._form[f.name] = f.value; }
        else if (f.type === 'checkbox') d._form[f.name] = f.checked;
        else d._form[f.name] = f.value;
      });
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch (e) {}
  }
  function loadDraft() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch (e) { return null; } }
  function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} }
  window.addEventListener('beforeunload', function (e) { if (dirty || pending) { e.preventDefault(); e.returnValue = ''; } });

  // Texte type pré-rempli pour chaque nouvelle annonce
  var DESCRIPTION_TYPE = "Le véhicule est visible sur rendez-vous dans notre parc de Villejuif. Nous restons à votre disposition pour toute question ou demande d'informations complémentaires (historique, factures d'entretien, photos supplémentaires).\n\nNos services :\n\n– Garantie 6 mois incluse\n– Extension de garantie possible jusqu'à 5 ans (en option, selon éligibilité du véhicule)\n– Contrôle technique de moins de 6 mois fourni\n– Reprise de votre véhicule possible\n– Démarches de carte grise prises en charge\n– Livraison possible, nous consulter\n\nHors frais de mise à la route";

  function openEditor(id) {
    form.reset(); lastAutoEquip = ''; lastAutoCV = ''; lastAutoCrit = ''; if ($('#critair-hint')) $('#critair-hint').textContent = ''; if ($('#cv-hint')) $('#cv-hint').textContent = ''; if ($('#equip-hint')) $('#equip-hint').textContent = '';
    status($('#save-status'), '', '');
    status($('#photo-status'), '', '');
    var v = id ? all.filter(function (x) { return x.id === id; })[0] : null;
    editing = v ? v.id : null;
    draftId = v ? v.id : 'brouillon-' + Date.now();
    photos = v && v.photos ? v.photos.slice() : [];
    defauts = v && v.historique && v.historique.defauts ? v.historique.defauts.map(function (d) { return { url: d.url, legende: d.legende || '' }; }) : [];
    $('#edit-title').textContent = v ? 'Modifier : ' + v.marque + ' ' + v.modele : 'Ajouter un véhicule';
    $('#save-btn').textContent = v ? 'Enregistrer' : 'Publier l’annonce';
    if (v) {
      ['marque', 'modele', 'version', 'motorisation', 'annee', 'km', 'prix', 'energie', 'boite', 'carrosserie', 'couleur', 'puissance_ch',
        'puissance_fiscale', 'mise_en_circulation', 'portes', 'places', 'critair', 'description'].forEach(function (k) {
        var fe = form.elements[k];
        if (!fe || v[k] == null) return;
        if (fe.tagName === 'SELECT' && v[k] !== '' && !Array.prototype.some.call(fe.options, function (o) { return o.value === String(v[k]); })) fe.appendChild(new Option(String(v[k]), String(v[k])));
        fe.value = v[k];
      });
      form.elements.type.value = v.type || 'stock';
      form.elements.nouveaute.checked = !!v.nouveaute;
      form.elements.equipements.value = (v.equipements || []).join('\n');
      var h = v.historique || {};
      ['entretien', 'proprietaires', 'histovec'].forEach(function (k) {
        var input = form.elements['h_' + k], val = h[k] || (k === 'histovec' ? 'Disponible sur demande' : '');
        if (input.tagName === 'SELECT' && val && !Array.prototype.some.call(input.options, function (o) { return o.value === val; })) {
          input.appendChild(new Option(val, val));
        }
        input.value = val;
      });
      var known = h.options || [];
      optionBoxes().forEach(function (c) { c.checked = known.indexOf(c.value) !== -1; });
      if (known.length) $('#opt-box').open = true;
    }
    if (!v) {
      form.elements.description.value = DESCRIPTION_TYPE;
      var dr = loadDraft();
      if (dr && (dr.marque || dr.photos.length)) {
        draftId = dr._draftId || draftId;
        photos = dr.photos || [];
        defauts = (dr.historique && dr.historique.defauts) || [];
        Object.keys(dr._form || {}).forEach(function (k) {
          var f = form.elements[k]; if (!f) return;
          if (f.length && f[0] && f[0].type === 'radio') { var r = form.querySelector('input[name="' + k + '"][value="' + dr._form[k] + '"]'); if (r) r.checked = true; }
          else if (f.type === 'checkbox') f.checked = !!dr._form[k];
          else f.value = dr._form[k];
        });
        status($('#save-status'), 'ok', 'Brouillon récupéré : vérifiez puis cliquez sur « Publier l\u2019annonce ».');
      }
    }
    syncBrandSelect(); fillModels(); fillYears(); fillVersions(); updateOptCount();
    renderPhotos(); renderDefauts(); refresh();
    dirty = false; $('#unsaved').hidden = true;
  }

  function collect() {
    var f = form.elements;
    var data = {
      marque: txt(f.marque.value), modele: txt(f.modele.value), version: txt(f.version.value),
      annee: int(f.annee.value), km: int(f.km.value), prix: int(f.prix.value),
      energie: txt(f.energie.value), boite: txt(f.boite.value), carrosserie: txt(f.carrosserie.value),
      couleur: txt(f.couleur.value), puissance_ch: int(f.puissance_ch.value), puissance_fiscale: int(f.puissance_fiscale.value),
      mise_en_circulation: txt(f.mise_en_circulation.value), motorisation: txt(f.motorisation.value), portes: int(f.portes.value), places: int(f.places.value),
      critair: txt(f.critair.value), description: txt(f.description.value),
      type: form.elements.type.value || 'stock',
      nouveaute: f.nouveaute.checked,
      equipements: f.equipements.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
      historique: {}, photos: photos.slice(), updated_at: new Date().toISOString()
    };
    ['entretien', 'proprietaires', 'histovec'].forEach(function (k) {
      var val = txt(f['h_' + k].value); if (val) data.historique[k] = val;
    });
    var opts = optionBoxes().filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
    if (opts.length) data.historique.options = opts;
    var defs = defauts.filter(function (d) { return d.url; }).map(function (d) { return { url: d.url, legende: (d.legende || '').trim() }; });
    if (defs.length) data.historique.defauts = defs;
    var orig = editing ? all.filter(function (x) { return x.id === editing; })[0] : null;
    if (orig && orig.historique && orig.historique.vendu) data.historique.vendu = orig.historique.vendu;
    // Historique des baisses : conservé, et une baisse faite dans la fiche est enregistrée
    var baisses = (orig && orig.historique && orig.historique.baisses) ? orig.historique.baisses.slice() : [];
    if (orig && orig.prix && data.prix && data.prix < orig.prix) baisses.push({ date: new Date().toISOString().slice(0, 10), de: orig.prix, a: data.prix });
    if (baisses.length) data.historique.baisses = baisses;
    return data;
  }
  function optionBoxes() { return Array.prototype.slice.call(form.querySelectorAll('input[name^="opt_"]')); }
  function updateOptCount() {
    var n = optionBoxes().filter(function (c) { return c.checked; }).length;
    var c = $('#opt-count'); if (c) c.textContent = n ? n + ' cochée' + (n > 1 ? 's' : '') : '';
  }

  function refresh() {
    var d = collect();
    // Aperçu
    var p = $('#preview'); p.innerHTML = '';
    var ph = el('span', { class: 'car-photo' }, [
      photos[0] ? el('img', { src: photos[0], alt: '' }) : el('img', { src: '../images/placeholder-voiture.svg', alt: '', class: 'placeholder-car' }),
      el('span', { class: 'badge' + (d.type === 'depot-vente' || d.nouveaute ? ' badge-red' : ''), text: d.type === 'depot-vente' ? 'Dépôt-vente' : (d.nouveaute ? 'Nouveauté' : 'Garantie 6 mois') })
    ]);
    p.appendChild(ph);
    p.appendChild(el('span', { class: 'car-info' }, [
      el('span', {}, [
        el('span', { class: 'car-name', text: ((d.marque || 'Marque') + ' ' + (d.modele || 'Modèle')) }),
        el('span', { class: 'car-meta', text: [d.annee, d.km != null ? fmtNum(d.km) + ' km' : null, d.energie, d.boite === 'Automatique' ? 'Auto' : d.boite].filter(Boolean).join(' · ') })
      ]),
      el('span', { class: 'car-price', text: d.prix ? fmtNum(d.prix) + ' €' : 'Prix sur demande' })
    ]));
    // À compléter
    var todo = $('#todo'); todo.innerHTML = '';
    [['Marque et modèle', d.marque && d.modele], ['Prix de vente', d.prix], ['Kilométrage et année', d.km != null && d.annee],
      ['Énergie, boîte, carrosserie', d.energie && d.boite && d.carrosserie], ['Photos (6 conseillées)', photos.length >= 6],
      ['Description', d.description]].forEach(function (t) {
      todo.appendChild(el('li', { class: t[1] ? 'done' : '', text: t[0] + (t[0].indexOf('Photos') === 0 ? ' : ' + photos.length : '') }));
    });
  }
  /* Marques et modèles proposés */
  var MODELES = window.CANACARS_MODELES || {};
  var brandSelect = $('#marque-select');
  (function () {
    brandSelect.appendChild(el('option', { value: '', text: '— Choisir une marque —' }));
    Object.keys(MODELES).sort(function (a, b) { return a.localeCompare(b, 'fr'); })
      .forEach(function (m) { brandSelect.appendChild(el('option', { value: m, text: m })); });
    brandSelect.appendChild(el('option', { value: '__autre', text: 'Autre marque (saisir)…' }));
  })();
  function syncBrandSelect() {
    var inp = form.elements.marque, key = brandKey(inp.value);
    if (key) { brandSelect.value = key; inp.hidden = true; }
    else if (inp.value.trim()) { brandSelect.value = '__autre'; inp.hidden = false; }
    else { brandSelect.value = ''; inp.hidden = true; }
  }
  brandSelect.addEventListener('change', function () {
    var inp = form.elements.marque;
    if (brandSelect.value === '__autre') { inp.hidden = false; inp.value = ''; inp.focus(); }
    else { inp.hidden = true; inp.value = brandSelect.value; }
    form.elements.modele.value = ''; form.elements.version.value = ''; form.elements.motorisation.value = '';
    fillModels(); fillYears(); fillVersions(); refresh(); setDirty(true);
    if (!modelSelect.hidden) modelSelect.focus();
  });
  function brandKey(v) {
    var n = (v || '').trim().toLowerCase();
    return Object.keys(MODELES).filter(function (k) { return k.toLowerCase() === n; })[0];
  }
  var modelSelect = $('#modele-select');
  function fillModels() {
    var key = brandKey(form.elements.marque.value), inp = form.elements.modele;
    modelSelect.innerHTML = '';
    if (!key) { modelSelect.hidden = true; inp.hidden = false; inp.placeholder = 'Choisissez d\u2019abord la marque'; return; }
    if (form.elements.marque.value !== key) form.elements.marque.value = key; // casse normalisée
    var list = MODELES[key], cur = inp.value.trim();
    modelSelect.appendChild(el('option', { value: '', text: '— Choisir un modèle ' + key + ' —' }));
    list.forEach(function (m) { modelSelect.appendChild(el('option', { value: m, text: m })); });
    modelSelect.appendChild(el('option', { value: '__autre', text: 'Autre modèle (saisir)…' }));
    modelSelect.hidden = false;
    if (!cur) { modelSelect.value = ''; inp.hidden = true; }
    else if (list.indexOf(cur) !== -1) { modelSelect.value = cur; inp.hidden = true; }
    else { modelSelect.value = '__autre'; inp.hidden = false; }
  }
  modelSelect.addEventListener('change', function () {
    var inp = form.elements.modele;
    if (modelSelect.value === '__autre') { inp.hidden = false; inp.value = ''; inp.placeholder = 'Tapez le modèle'; inp.focus(); }
    else { inp.hidden = true; inp.value = modelSelect.value; }
    form.elements.motorisation.value = ''; form.elements.version.value = ''; fillYears(); fillVersions(); refresh(); setDirty(true);
  });
  /* Version (comme Tech3h) : motorisation + puissance + finition sur une seule ligne.
     Le choix remplit énergie, puissance et boîte. */
  var FINITIONS = window.CANACARS_FINITIONS || {};
  var MOTEURS = window.CANACARS_MOTORISATIONS || {};
  var versionSelect = $('#version-full'), versionFree = $('#version-free');
  var versionList = [];
  // Version complète pour le titre : motorisation + finition, sans énergie ni « ch » (« 1.0 VTi 72 Allure »)
  function fullVersion(v) { return ((v.engine ? shortEngine(v.engine) : '') + ' ' + (v.trim || '')).trim(); }
  function shortEngine(e) { return e[0].replace(/ ch\b/, ''); } // « 1.5 BlueHDi 130 ch EAT8 » -> « 1.5 BlueHDi 130 EAT8 »
  var GAMMES = window.CANACARS_GAMMES || {};
  function fillVersions() {
    var f = form.elements, brand = brandKey(f.marque.value), model = f.modele.value.trim();
    var year = int(f.annee.value);
    var key = brand + '|' + model;
    // sources par génération (années) si disponibles, sinon listes simples
    var gens = GAMMES[key];
    if (!gens) {
      var tr = (brand && (FINITIONS[key] || FINITIONS[brand])) || [];
      var en = (brand && MOTEURS[key]) || [];
      gens = (tr.length || en.length) ? [{ de: null, a: null, f: tr, m: en }] : [];
    }
    var shown = gens.filter(function (g) { return !year || g.de == null || (year >= g.de && year <= g.a); });
    var energy = f.energie.value, gearbox = f.boite.value;
    var hint = $('#year-hint');
    if (hint) {
      if (!brand || !model) hint.textContent = '';
      else if (GAMMES[key] && !year) hint.textContent = 'Saisissez l\u2019année : la liste ne montrera que les versions de cette génération.';
      else if (GAMMES[key] && year && !shown.length) hint.textContent = 'Aucune génération connue pour ' + year + ' : vérifiez l\u2019année ou utilisez « Autre version ».';
      else if (GAMMES[key] && year) hint.textContent = 'Versions de la génération ' + shown.map(function (g) { return g.de + '–' + (g.a >= 2026 ? 'aujourd\u2019hui' : g.a); }).join(' / ') + '.';
      else hint.textContent = '';
    }
    versionSelect.innerHTML = ''; versionList = [];
    versionSelect.appendChild(el('option', { value: '', text: brand && model ? '— Choisir la version —' : '— Choisissez d\u2019abord la marque et le modèle —' }));
    var multi = shown.length > 1;
    shown.forEach(function (g) {
      var period = g.de != null && multi ? ' (' + g.de + '–' + (g.a >= 2026 ? 'auj.' : g.a) + ')' : '';
      if (g.m && g.m.length) {
        g.m.filter(function (e) { return (!energy || e[2] === energy) && (!gearbox || e[3] === gearbox); }).forEach(function (e) {
          var og = el('optgroup', { label: e[0] + ' \u00b7 ' + e[2] + ' \u00b7 ' + e[3] + (e[4] ? ' (' + e[4] + ')' : '') + period });
          (g.f && g.f.length ? g.f : ['']).forEach(function (t) {
            versionList.push({ engine: e, trim: t, gen: g.de });
            og.appendChild(el('option', { value: String(versionList.length - 1), text: (shortEngine(e) + ' ' + t).trim() + ' \u00b7 ' + e[1] + ' ch \u00b7 ' + e[2] }));
          });
          versionSelect.appendChild(og);
        });
      } else {
        (g.f || []).forEach(function (t) {
          versionList.push({ engine: null, trim: t, gen: g.de });
          versionSelect.appendChild(el('option', { value: String(versionList.length - 1), text: t }));
        });
      }
    });
    versionSelect.appendChild(el('option', { value: '__autre', text: 'Autre version (saisir)…' }));
    // resélectionner la version enregistrée
    var curE = f.motorisation.value.trim(), curT = f.version.value.trim(), found = -1;
    versionList.forEach(function (v, i) {
      if (found !== -1) return;
      if (curT && fullVersion(v) === curT) found = i; // version complète (« 1.0 VTi 72 Allure »)
      else if ((v.engine ? v.engine[0] : '') === curE && v.trim === curT) found = i; // anciennes annonces
    });
    versionFree.hidden = true;
    if (!curE && !curT) { versionSelect.value = ''; }
    else if (found !== -1) { versionSelect.value = String(found); }
    else {
      // version enregistrée hors liste : on l'affiche telle quelle en tête du menu
      var label = curT && curE && curT.indexOf(shortEngine([curE])) === 0 ? curT : [curE, curT].filter(Boolean).join(' ');
      versionSelect.insertBefore(el('option', { value: '__actuelle', text: label + ' (enregistrée)' }), versionSelect.children[1] || null);
      versionSelect.value = '__actuelle';
    }
  }
  versionSelect.addEventListener('change', function () {
    var f = form.elements;
    versionFree.hidden = true;
    if (versionSelect.value === '__actuelle') return;
    if (versionSelect.value === '__autre') { versionFree.hidden = false; versionFree.value = ''; versionFree.focus(); f.motorisation.value = ''; f.version.value = ''; }
    else if (versionSelect.value === '') { f.motorisation.value = ''; f.version.value = ''; }
    else {
      var v = versionList[+versionSelect.value];
      f.version.value = fullVersion(v);
      f.motorisation.value = v.engine ? v.engine[0] : '';
      if (v.engine) {
        f.puissance_ch.value = v.engine[1]; f.energie.value = v.engine[2]; f.boite.value = v.engine[3];
        [f.puissance_ch, f.energie, f.boite].forEach(function (x) { x.classList.add('autofilled'); setTimeout(function () { x.classList.remove('autofilled'); }, 1500); });
      }
      fillEquipements(v);
      fillCV();
      fillCritair();
    }
    refresh(); setDirty(true);
  });
  /* Vignette Crit'Air : déduite de l'énergie et de l'année (norme Euro selon la date de 1re immatriculation) */
  var lastAutoCrit = '';
  function computeCritair(energie, annee) {
    if (!energie || !annee) return '';
    if (energie === 'Électrique') return 'Crit\'Air 0 (électrique)';
    if (energie === 'Hybride') return 'Crit\'Air 1';
    if (energie === 'Essence') return annee >= 2011 ? 'Crit\'Air 1' : annee >= 2006 ? 'Crit\'Air 2' : annee >= 1997 ? 'Crit\'Air 3' : 'Non classé';
    if (energie === 'Diesel') return annee >= 2011 ? 'Crit\'Air 2' : annee >= 2006 ? 'Crit\'Air 3' : annee >= 2001 ? 'Crit\'Air 4' : annee >= 1997 ? 'Crit\'Air 5' : 'Non classé';
    return '';
  }
  function fillCritair() {
    var f = form.elements, val = computeCritair(f.energie.value, int(f.annee.value)), hint = $('#critair-hint');
    if (!val) return;
    var cur = f.critair.value;
    if (cur && cur !== lastAutoCrit) return; // choisie à la main : on n'y touche pas
    if (cur === val) return;
    f.critair.value = val; lastAutoCrit = val;
    f.critair.classList.add('autofilled'); setTimeout(function () { f.critair.classList.remove('autofilled'); }, 1500);
    if (hint) hint.textContent = (f.annee.value === '2010' || f.annee.value === '2011' || f.annee.value === '2005' || f.annee.value === '2006') ? 'Année charnière : vérifiez la norme Euro (case V.9 de la carte grise).' : 'Calculée selon l\u2019énergie et l\u2019année.';
  }
  form.elements.energie.addEventListener('change', fillCritair);
  form.elements.annee.addEventListener('change', fillCritair);

  /* Puissance fiscale (CV) estimée — formule française : CV = CO2/45 + (P kW / 40)^1,6,
     avec un CO2 moyen estimé selon l'énergie, la puissance, l'année et la boîte.
     À vérifier sur la carte grise (case P.6). */
  var lastAutoCV = '';
  function estimateCV(ch, energie, annee, boite) {
    if (!ch) return null;
    var kw = ch * 0.7355, co2;
    if (energie === 'Électrique') co2 = 0;
    else if (energie === 'Hybride') co2 = 35 + 0.12 * ch;
    else if (energie === 'Diesel') co2 = 80 + 0.22 * ch;
    else co2 = 80 + 0.3 * ch;
    if (co2 && annee && annee < 2010) co2 *= 1.15;
    if (co2 && boite === 'Automatique') co2 *= 1.05;
    return Math.max(1, Math.round(co2 / 45 + Math.pow(kw / 40, 1.6)));
  }
  function fillCV(force) {
    var f = form.elements, hint = $('#cv-hint');
    var cv = estimateCV(int(f.puissance_ch.value), f.energie.value, int(f.annee.value), f.boite.value);
    if (!cv) return;
    var cur = f.puissance_fiscale.value.trim();
    if (cur && cur !== lastAutoCV && !force) return; // valeur saisie à la main : on n'y touche pas
    f.puissance_fiscale.value = String(cv); lastAutoCV = String(cv);
    f.puissance_fiscale.classList.add('autofilled'); setTimeout(function () { f.puissance_fiscale.classList.remove('autofilled'); }, 1500);
    if (hint) hint.textContent = 'Estimée : vérifiez la case P.6 de la carte grise.';
  }
  form.elements.puissance_ch.addEventListener('change', function () { fillCV(); });

  /* Équipements de série de la finition choisie (sans écraser une liste saisie à la main) */
  var lastAutoEquip = '';
  function fillEquipements(v) {
    var f = form.elements, hint = $('#equip-hint');
    if (!window.CANACARS_EQUIPEMENTS || !v.trim) return;
    var list = window.CANACARS_EQUIPEMENTS(brandKey(f.marque.value), f.modele.value.trim(), v.gen, v.trim);
    if (!list.length) return;
    var cur = f.equipements.value.trim();
    if (cur && cur !== lastAutoEquip) {
      if (hint) hint.textContent = 'Liste déjà saisie : non remplacée. Videz le champ puis rechoisissez la version pour la pré-remplir.';
      return;
    }
    f.equipements.value = list.join('\n');
    lastAutoEquip = f.equipements.value;
    f.equipements.classList.add('autofilled'); setTimeout(function () { f.equipements.classList.remove('autofilled'); }, 1500);
    if (hint) hint.textContent = 'Équipements de série de la finition ' + v.trim + ' pré-remplis : vérifiez-les et ajoutez les options du véhicule.';
  }
  versionFree.addEventListener('input', function () { form.elements.version.value = versionFree.value.trim(); form.elements.motorisation.value = ''; });
  form.elements.modele.addEventListener('change', fillVersions);
  /* Années : menu déroulant, limité aux années de production du modèle quand on les connaît */
  function fillYears() {
    var sel = form.elements.annee, cur = sel.value, now = new Date().getFullYear();
    var brand = brandKey(form.elements.marque.value), gens = GAMMES[brand + '|' + form.elements.modele.value.trim()];
    var from = 1995, to = now;
    if (gens && gens.length) {
      from = Math.min.apply(null, gens.map(function (g) { return g.de; }));
      to = Math.min(now, Math.max.apply(null, gens.map(function (g) { return g.a; })));
    }
    sel.innerHTML = '';
    sel.appendChild(el('option', { value: '', text: '— Choisir l\u2019année —' }));
    for (var y = to; y >= from; y--) sel.appendChild(el('option', { value: String(y), text: String(y) }));
    if (cur && (+cur < from || +cur > to)) sel.appendChild(el('option', { value: cur, text: cur + ' (hors production connue)' }));
    sel.value = cur;
  }
  form.elements.annee.addEventListener('change', fillVersions);
  function refilterIfMismatch() {
    var cur = versionList[+versionSelect.value], f = form.elements;
    if (!versionSelect.value || isNaN(+versionSelect.value) || !cur || !cur.engine || cur.engine[2] !== f.energie.value || cur.engine[3] !== f.boite.value) fillVersions();
  }
  form.elements.energie.addEventListener('change', refilterIfMismatch);
  form.elements.boite.addEventListener('change', refilterIfMismatch);
  form.elements.modele.addEventListener('change', fillYears);


  form.elements.marque.addEventListener('input', fillModels);
  form.elements.marque.addEventListener('change', function () {
    fillModels();
    if (!modelSelect.hidden && !form.elements.modele.value) modelSelect.focus();
  });

  form.addEventListener('input', function () { refresh(); setDirty(true); });
  form.addEventListener('change', function () { updateOptCount(); refresh(); setDirty(true); });

  // En modification, les photos sont enregistrées tout de suite sur l'annonce
  function photosChanged() {
    renderPhotos(); refresh();
    if (editing) {
      api('/rest/v1/vehicules?id=eq.' + encodeURIComponent(editing), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ photos: photos.slice(), updated_at: new Date().toISOString() })
      }).then(function () { status($('#photo-status'), 'ok', 'Photos enregistrées sur l\u2019annonce.'); })
        .catch(function (e) { status($('#photo-status'), 'err', 'Photos non enregistrées : ' + e.message); });
    } else {
      setDirty(true);
    }
  }

  $('#suggest').addEventListener('click', function () {
    var d = collect();
    if (!d.marque || !d.modele) { status($('#save-status'), 'err', 'Renseignez d’abord la marque et le modèle.'); return; }
    var parts = [d.marque + ' ' + d.modele + (d.version ? ' ' + d.version : '') + (d.annee ? ' de ' + d.annee : '') + (d.km != null ? ', ' + fmtNum(d.km) + ' km' : '') + (d.couleur ? ', coloris ' + d.couleur.toLowerCase() : '') + '.'];
    var tech = [d.energie ? (d.energie === 'Électrique' ? '100 % électrique' : 'motorisation ' + d.energie.toLowerCase()) : null,
      d.puissance_ch ? d.puissance_ch + ' ch' : null, d.boite ? 'boîte ' + d.boite.toLowerCase() : null].filter(Boolean);
    if (tech.length) parts.push(tech.join(', ').replace(/^./, function (c) { return c.toUpperCase(); }) + '.');
    var h = d.historique;
    if (h.proprietaires === '1re main') parts.push('Première main.');
    if (h.entretien === 'Oui') parts.push('Carnet d’entretien à jour.');
    if (h.options && h.options.length) parts.push('Points forts : ' + h.options.join(', ') + '.');
    if (d.equipements.length) parts.push('Équipements : ' + d.equipements.slice(0, 6).join(', ').toLowerCase() + '.');
    var cur = form.elements.description.value.trim();
    var base = cur && cur.indexOf(DESCRIPTION_TYPE.slice(0, 40)) !== -1 ? cur.slice(cur.indexOf(DESCRIPTION_TYPE.slice(0, 40))) : DESCRIPTION_TYPE;
    form.elements.description.value = parts.join(' ') + '\n\n' + base;
    refresh();
  });

  /* ---------------- Photos ---------------- */
  var dz = $('#dropzone'), input = $('#photo-input');
  input.addEventListener('change', function () { addFiles(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('over'); }); });
  dz.addEventListener('drop', function (e) { addFiles(e.dataTransfer.files); });

  function resize(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1800, w = img.naturalWidth, h = img.naturalHeight, r = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * r); c.height = Math.round(h * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('conversion')); }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(u); reject(new Error('Image illisible : ' + file.name)); };
      img.src = u;
    });
  }
  var pending = 0;
  function addFiles(list) {
    var files = Array.prototype.filter.call(list, function (f) { return /^image\//.test(f.type); });
    if (!files.length) return;
    pending += files.length; renderPhotos();
    status($('#photo-status'), 'ok', 'Envoi de ' + files.length + ' photo(s)…');
    files.reduce(function (chain, f, i) {
      return chain.then(function () {
        return resize(f).then(function (blob) {
          var path = draftId + '/' + Date.now() + '-' + i + '.jpg';
          return api('/storage/v1/object/' + BUCKET + '/' + path, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob })
            .then(function () { photos.push(URL_ + '/storage/v1/object/public/' + BUCKET + '/' + path); });
        }).catch(function (e) { status($('#photo-status'), 'err', 'Une photo n’a pas pu être envoyée : ' + e.message); })
          .then(function () { pending--; renderPhotos(); refresh(); });
      });
    }, Promise.resolve()).then(function () {
      var ok = $('#photo-status').className.indexOf('err') === -1;
      if (editing) { photosChanged(); return; }
      setDirty(true);
      if (ok) status($('#photo-status'), 'ok', 'Photos envoyées. L\u2019annonce n\u2019est pas encore en ligne : cliquez sur « Publier l\u2019annonce » en bas de l\u2019écran.');
    });
  }
  function renderPhotos() {
    var g = $('#photo-grid'); g.innerHTML = '';
    photos.forEach(function (src, i) {
      var main = el('button', { type: 'button', text: 'Principale' });
      main.addEventListener('click', function () { photos.unshift(photos.splice(i, 1)[0]); photosChanged(); });
      var left = el('button', { type: 'button', 'aria-label': 'Déplacer à gauche', text: '←' });
      left.addEventListener('click', function () { if (i > 0) { var t = photos[i - 1]; photos[i - 1] = photos[i]; photos[i] = t; photosChanged(); } });
      var del = el('button', { type: 'button', 'aria-label': 'Retirer la photo', text: '✕' });
      del.addEventListener('click', function () { photos.splice(i, 1); photosChanged(); });
      g.appendChild(el('div', { class: 'photo-item' + (i === 0 ? ' main' : '') }, [
        el('img', { src: src, alt: 'Photo ' + (i + 1) }),
        i === 0 ? el('span', { class: 'tag', text: 'Principale' }) : null,
        el('span', { class: 'tools' }, [i > 0 ? main : null, i > 0 ? left : null, del])
      ]));
    });
    for (var k = 0; k < pending; k++) g.appendChild(el('div', { class: 'photo-item uploading', text: 'Envoi…' }));
  }

  /* ---------------- Photos des défauts ---------------- */
  var defauts = [], defPending = 0;
  var ddz = $('#def-dropzone'), dinput = $('#def-input');
  dinput.addEventListener('change', function () { addDefauts(dinput.files); dinput.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { ddz.addEventListener(ev, function (e) { e.preventDefault(); ddz.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { ddz.addEventListener(ev, function (e) { e.preventDefault(); ddz.classList.remove('over'); }); });
  ddz.addEventListener('drop', function (e) { addDefauts(e.dataTransfer.files); });
  function addDefauts(list) {
    var files = Array.prototype.filter.call(list, function (f) { return /^image\//.test(f.type); });
    if (!files.length) return;
    defPending += files.length; renderDefauts();
    status($('#def-status'), 'ok', 'Envoi de ' + files.length + ' photo(s)…');
    files.reduce(function (chain, f, i) {
      return chain.then(function () {
        return resize(f).then(function (blob) {
          var path = draftId + '/defauts/' + Date.now() + '-' + i + '.jpg';
          return api('/storage/v1/object/' + BUCKET + '/' + path, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob })
            .then(function () { defauts.push({ url: URL_ + '/storage/v1/object/public/' + BUCKET + '/' + path, legende: '' }); });
        }).catch(function (e) { status($('#def-status'), 'err', 'Une photo n’a pas pu être envoyée : ' + e.message); })
          .then(function () { defPending--; renderDefauts(); });
      });
    }, Promise.resolve()).then(function () {
      setDirty(true);
      if ($('#def-status').className.indexOf('err') === -1) status($('#def-status'), 'ok', 'Photos ajoutées : écrivez une légende sous chacune, puis enregistrez l’annonce.');
    });
  }
  function renderDefauts() {
    var g = $('#def-grid'); g.innerHTML = '';
    defauts.forEach(function (d, i) {
      var cap = el('input', { type: 'text', placeholder: 'Ex. rayure pare-chocs arrière', 'aria-label': 'Légende du défaut ' + (i + 1) });
      cap.value = d.legende || '';
      cap.addEventListener('input', function (e) { e.stopPropagation(); d.legende = cap.value; setDirty(true); });
      var del = el('button', { type: 'button', class: 'del', text: 'Retirer' });
      del.addEventListener('click', function () { defauts.splice(i, 1); renderDefauts(); setDirty(true); });
      g.appendChild(el('div', { class: 'def-item' }, [el('img', { src: d.url, alt: 'Défaut ' + (i + 1) }), cap, del]));
    });
    for (var k = 0; k < defPending; k++) g.appendChild(el('div', { class: 'def-item uploading', text: 'Envoi…' }));
  }

  /* ---------------- Enregistrement ---------------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var st = $('#save-status');
    if (pending) { status(st, 'err', 'Attendez la fin de l’envoi des photos.'); return; }
    var d = collect();
    if (!d.marque || !d.modele) { status(st, 'err', 'La marque et le modèle sont obligatoires.'); (d.marque ? (modelSelect.hidden ? form.elements.modele : modelSelect) : brandSelect).focus(); return; }
    var btn = $('#save-btn'); btn.disabled = true;
    var req;
    function uniqueId(base, current) {
      var id = base, n = 2;
      while (all.some(function (x) { return x.id === id && x.id !== current; })) id = base + '-' + (n++);
      return id;
    }
    if (editing) {
      // L'adresse de l'annonce suit la marque, le modèle, l'année et la couleur
      var newId = uniqueId(slug([d.marque, d.modele, d.annee, d.couleur].filter(Boolean).join(' ')), editing);
      if (newId && newId !== editing) d.id = newId;
      req = api('/rest/v1/vehicules?id=eq.' + encodeURIComponent(editing), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(d)
      });
    } else {
      d.id = uniqueId(slug([d.marque, d.modele, d.annee, d.couleur].filter(Boolean).join(' ')), null); d.publie = true; d.date_ajout = new Date().toISOString().slice(0, 10);
      req = api('/rest/v1/vehicules', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(d)
      });
    }
    req = req.catch(function (err) {
      // Si la colonne « motorisation » n'existe pas encore dans Supabase, on enregistre sans elle
      if (/motorisation/.test(err.message) && 'motorisation' in d) {
        delete d.motorisation;
        return editing
          ? api('/rest/v1/vehicules?id=eq.' + encodeURIComponent(editing), { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(d) })
          : api('/rest/v1/vehicules', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(d) });
      }
      throw err;
    });
    req.then(function () {
      if (!editing && fromMandat) {
        var mid = fromMandat; fromMandat = null;
        return api('/rest/v1/mandats?id=eq.' + encodeURIComponent(mid), { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ annonce_id: d.id }) }).catch(function () {});
      }
    }).then(function () {
      if (window.CANACARS_DASH) return window.CANACARS_DASH.saveCouts(d.id || editing);
    }).then(function () {
      dirty = false; $('#unsaved').hidden = true; if (!editing) clearDraft();
      status(st, 'ok', editing ? 'Modifications enregistrées.' : 'Annonce publiée sur le site.');
      setTimeout(function () { go('list'); }, 900);
    }).catch(function (e2) { status(st, 'err', 'Enregistrement impossible : ' + e2.message); })
      .then(function () { btn.disabled = false; });
  });

  /* ---------------- Pont avec la partie Gestion (gestion.js) ---------------- */
  var fromMandat = null;
  function annonceFromMandat(m) {
    clearDraft();
    go('new');
    fromMandat = m.id;
    var f = form.elements;
    var set = { marque: m.marque, modele: m.modele, annee: m.annee || (m.date_mec ? +m.date_mec.slice(0, 4) : null), km: m.km, prix: m.prix_affiche, energie: m.energie, boite: m.boite, version: m.version,
      mise_en_circulation: m.date_mec ? m.date_mec.split('-').reverse().join('/') : null };
    Object.keys(set).forEach(function (k) {
      var fe = f[k]; if (!fe || set[k] == null || set[k] === '') return;
      if (fe.tagName === 'SELECT' && !Array.prototype.some.call(fe.options, function (o) { return o.value === String(set[k]); })) fe.appendChild(new Option(String(set[k]), String(set[k])));
      fe.value = set[k];
    });
    if (m.couleur) { var c = f.couleur; if (!Array.prototype.some.call(c.options, function (o) { return o.value === m.couleur; })) c.appendChild(new Option(m.couleur, m.couleur)); c.value = m.couleur; }
    f.type.value = 'depot-vente';
    syncBrandSelect(); fillModels(); fillYears(); fillVersions(); refresh();
    setDirty(true);
    status($('#save-status'), 'ok', 'Annonce pré-remplie depuis le mandat ' + [m.marque, m.modele].filter(Boolean).join(' ') + ' : ajoutez les photos et la description, puis publiez.');
  }
  window.CANACARS_ADMIN = { api: api, el: el, $: $, $$: $$, fmtNum: fmtNum, int: int, txt: txt, status: status, go: go,
    annonceFromMandat: annonceFromMandat, annonces: function () { return all; }, loadAnnonces: loadList };

  /* ---------------- Réinitialisation du mot de passe ---------------- */
   /* Supabase Auth émet l'événement PASSWORD_RECOVERY quand le lien de réinitialisation reçu par e-mail ouvre l'espace pro. Ce site utilise l'API REST de Supabase (sans client supabase-js) : l'équivalent est donc le jeton de récupération présent dans l'URL (#access_token=...&type=recovery, ?token_hash=...&type=recovery ou ?code=...). */
   var recoveryToken = null;
   var recoveryPending = false;
   function recoveryFromUrl() {
        var h = new URLSearchParams(location.hash.slice(1));
        if (h.get('type') === 'recovery' && h.get('access_token')) return { access_token: h.get('access_token'), refresh_token: h.get('refresh_token') || '' };
             var q = new URLSearchParams(location.search);
        if (q.get('type') === 'recovery' && q.get('token_hash')) return { token_hash: q.get('token_hash') };
             if (q.get('code')) return { code: q.get('code') };
                  return null;
   }
   function exchangeRecovery(r) {
        if (r.access_token) return Promise.resolve(r);
             var path = r.token_hash ? '/auth/v1/verify' : '/auth/v1/token?grant_type=pkce';
        var body = r.token_hash ? { token_hash: r.token_hash, type: 'recovery' } : { auth_code: r.code };
        return fetch(URL_ + path, { method: 'POST', headers: { 'apikey': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (res) { return res.json().then(function (d) { if (!res.ok) throw new Error(d.error_description || d.msg || d.message || ('HTTP ' + res.status)); return d; }); });
   }
   function buildResetView() {
        var old = document.getElementById('view-reset');
        if (old) return old;
             var s = document.createElement('section');
        s.id = 'view-reset';
        s.className = 'login';
        s.hidden = true;
        s.innerHTML = '<div class="login-side"><span class="logo">CANACARS</span><div class="login-pitch"><h1>Choisissez un nouveau mot de passe.</h1><p>Ce lien de réinitialisation est valable une seule fois.</p></div><p class="muted-dark">Accès réservé à l’équipe CANACARS.</p></div><main class="login-main"><form id="reset-form" class="form-card login-card" aria-label="Nouveau mot de passe"><div><h2>Nouveau mot de passe</h2><p class="muted" style="font-size:14px;margin-top:4px">Saisissez votre nouveau mot de passe, puis confirmez-le.</p></div><label class="field">Nouveau mot de passe<input type="password" id="reset-password" name="password" required minlength="6" autocomplete="new-password"></label><label class="field">Confirmer le mot de passe<input type="password" id="reset-password-confirm" name="password_confirm" required minlength="6" autocomplete="new-password"></label><button class="btn btn-red btn-block" type="submit">Enregistrer le nouveau mot de passe</button><p class="form-status" id="reset-status"></p><a href="../index.html" style="font-size:13px;text-align:center">Retour au site</a></form></main>';
        document.getElementById('view-login').after(s);
        return s;
   }
   function showResetView() {
        var v = buildResetView();
        ['view-login', 'view-app', 'view-config'].forEach(function (id) { var e = document.getElementById(id); if (e) e.hidden = true; });
        v.hidden = false;
        var pw = document.getElementById('reset-password');
        if (pw) pw.focus();
   }
   function updatePassword(pw) {
        var tok = recoveryToken || (session && session.access_token);
        if (!tok) return Promise.reject(new Error('Session de réinitialisation expirée.'));
             return fetch(URL_ + '/auth/v1/user', { method: 'PUT', headers: { 'apikey': KEY, 'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) }).then(function (res) { return res.json().then(function (d) { if (!res.ok) throw new Error(d.error_description || d.msg || d.message || ('HTTP ' + res.status)); return d; }); });
   }
   function initResetForm() {
        var f = document.getElementById('reset-form');
        if (!f || f.dataset.bound) return;
             f.dataset.bound = '1';
        f.addEventListener('submit', function (e) {
               e.preventDefault();
               var pw = document.getElementById('reset-password').value;
               var pw2 = document.getElementById('reset-password-confirm').value;
               var st = document.getElementById('reset-status');
               if (pw.length < 6) return status(st, 'err', 'Le mot de passe doit contenir au moins 6 caractères.');
                      if (pw !== pw2) return status(st, 'err', 'Les deux mots de passe ne correspondent pas.');
                             var btn = f.querySelector('button[type="submit"]');
               btn.disabled = true;
               updatePassword(pw).then(function () {
                        status(st, 'ok', 'Mot de passe mis à jour. Connexion à votre espace pro...');
                        setTimeout(function () { location.replace(location.pathname); }, 1200);
               }).catch(function (err) {
                        status(st, 'err', err.message || 'Impossible de mettre à jour le mot de passe.');
                        btn.disabled = false;
               });
        });
   }
   function handlePasswordRecovery() {
        var r = recoveryFromUrl();
        if (!r) return;
             recoveryPending = true;
        var _showApp = showApp;
        var _showLogin = showLogin;
        showApp = function () { if (recoveryPending) { showResetView(); return; } _showApp(); };
        showLogin = function () { if (recoveryPending) { showResetView(); return; } _showLogin(); };
        buildResetView();
        initResetForm();
        showResetView();
        exchangeRecovery(r).then(function (d) {
               if (!d || !d.access_token) throw new Error('Lien invalide ou expiré.');
                      if (d.expires_in && !d.expires_at) d.expires_at = Date.now() + d.expires_in * 1000;
                             session = d;
               saveSession(d);
               recoveryToken = d.access_token;
               history.replaceState(null, '', location.pathname);
        }).catch(function () {
               recoveryPending = false;
               history.replaceState(null, '', location.pathname);
               showLogin();
               status($('#login-status'), 'err', 'Lien de réinitialisation invalide ou expiré. Demandez un nouveau lien de réinitialisation.');
        });
   }
   handlePasswordRecovery();
   /* ---------------- Démarrage ---------------- */
  loadSession();
  if (session) {
    token().then(function () { showApp(); go('dashboard'); }).catch(showLogin);
  } else {
    showLogin();
  }

  /* Titres « 1. Vendeur » : numéro en pastille */
  Array.prototype.forEach.call(document.querySelectorAll('.panel h2'), function (h) {
    var n = h.firstChild;
    if (!n || n.nodeType !== 3) return;
    var m = n.nodeValue.match(/^\s*(\d+)\.\s*/);
    if (!m) return;
    n.nodeValue = n.nodeValue.slice(m[0].length);
    var b = document.createElement('span'); b.className = 'h-num'; b.textContent = m[1]; b.setAttribute('aria-hidden', 'true');
    h.insertBefore(b, n);
  });
})();
