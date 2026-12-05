/* CANACARS — Tableau de bord (ventes, chiffre d'affaires, marge) + prix de revient privé des annonces.
   Les coûts sont dans la table privée « couts » (jamais lisible depuis le site public). */
(function () {
  'use strict';
  var A = window.CANACARS_ADMIN;
  if (!A) return;
  var $ = A.$, el = A.el, api = A.api;
  var TVA = 0.2;
  var period = 'month';
  var data = { vehicules: [], mandats: [], couts: {} }, ready = false, noTable = false;

  function eur(n) { return n == null || isNaN(n) ? '–' : Math.round(n).toLocaleString('fr-FR') + ' €'; }
  function num(v) { var n = parseInt(String(v == null ? '' : v).replace(/[^\d-]/g, ''), 10); return isNaN(n) ? null : n; }

  /* ---------- Calcul d'une vente ---------- */
  function coutTotal(c) {
    if (!c) return null;
    var keys = ['prix_achat', 'frais_achat', 'transport', 'preparation', 'garantie', 'autres'];
    if (c.prix_achat == null) return null;
    return keys.reduce(function (s, k) { return s + (c[k] || 0); }, 0);
  }
  /* TVA sur marge : base = prix de vente − prix d'achat (frais d'enchères compris), TVA = base × 20/120 */
  function margeStock(vente, c) {
    var total = coutTotal(c);
    if (total == null || !vente) return null;
    var base = vente - (c.prix_achat || 0) - (c.frais_achat || 0);
    var tva = base > 0 ? base * TVA / (1 + TVA) : 0;
    var ext = EXT[c.extension] ? EXT[c.extension].marge : 0;
    return { brute: vente - total, tva: tva, ext: ext, nette: vente - total - tva + ext, cout: total };
  }
  /* Extensions de garantie vendues : marge ajoutée, sans TVA */
  var EXT = { bleue: { label: 'Bleue', marge: 517 }, turquoise: { label: 'Turquoise', marge: 480 }, orange: { label: 'Orange', marge: 480 } };
  function extSelect(name) {
    var sel = el('select', { name: name });
    sel.appendChild(el('option', { value: '', text: 'Aucune' }));
    Object.keys(EXT).forEach(function (k) { sel.appendChild(el('option', { value: k, text: EXT[k].label + ' (+' + EXT[k].marge + ' €)' })); });
    return sel;
  }

  function ventes() {
    var mandatsByAnnonce = {}, list = [];
    data.mandats.forEach(function (m) { if (m.annonce_id) mandatsByAnnonce[m.annonce_id] = m; });
    data.vehicules.forEach(function (v) {
      var d = v.historique && v.historique.vendu;
      if (!d) return;
      var m = mandatsByAnnonce[v.id];
      var nom = [v.marque, v.modele, v.version].filter(Boolean).join(' ');
      if (v.type === 'depot-vente' || m) {
        var ca = m ? (m.commission || 0) + (m.frais_diffusion || 0) : null;
        list.push({ date: (m && m.date_vente) || d, nom: nom, annee: v.annee, type: 'depot', prix: (m && m.prix_affiche) || v.prix, ca: ca,
          marge: ca == null ? null : { nette: ca / (1 + TVA), cout: null }, id: v.id, manque: ca == null ? 'Mandat à lier' : '' });
      } else {
        var c = data.couts[v.id], vente = (c && c.prix_vente) || v.prix;
        var mg = margeStock(vente, c);
        list.push({ date: d, nom: nom, annee: v.annee, type: 'stock', prix: vente, ca: vente, marge: mg, id: v.id, manque: mg ? '' : 'Coût à saisir' });
      }
    });
    // Mandats vendus sans annonce sur le site
    data.mandats.forEach(function (m) {
      if (m.statut !== 'vendu' || (m.annonce_id && data.vehicules.some(function (v) { return v.id === m.annonce_id; }))) return;
      var ca = (m.commission || 0) + (m.frais_diffusion || 0);
      list.push({ date: m.date_vente || (m.created_at || '').slice(0, 10), nom: [m.marque, m.modele, m.version].filter(Boolean).join(' '), annee: m.annee, type: 'depot',
        prix: m.prix_affiche, ca: ca, marge: { nette: ca / (1 + TVA) }, mandat: m.id, manque: '' });
    });
    return list.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }

  function bounds(p) {
    var now = new Date(), y = now.getFullYear(), m = now.getMonth();
    if (p === 'month') return [new Date(y, m, 1), new Date(y, m + 1, 1), 'Ce mois-ci'];
    if (p === 'last') return [new Date(y, m - 1, 1), new Date(y, m, 1), 'Le mois dernier'];
    if (p === 'year') return [new Date(y, 0, 1), new Date(y + 1, 0, 1), 'Depuis le 1er janvier'];
    return [new Date(y, m - 11, 1), new Date(y, m + 1, 1), 'Sur 12 mois'];
  }
  function loc(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function inRange(d, b) { var s = d.slice(0, 10); return s >= loc(b[0]) && s < loc(b[1]); }

  /* ---------- Affichage ---------- */
  /* ---------- Notifications dépôt-vente ---------- */
  var NOTIF_KEY = 'canacars-notifs-masquees';
  function hidden() { try { return JSON.parse(localStorage.getItem(NOTIF_KEY) || '{}'); } catch (e) { return {}; } }
  function hideNotif(id, days) { var h = hidden(); h[id] = Date.now() + days * 864e5; try { localStorage.setItem(NOTIF_KEY, JSON.stringify(h)); } catch (e) {} }
  function daysSince(d) { if (!d) return null; var t = new Date(String(d).slice(0, 10) + 'T12:00:00'); return Math.floor((Date.now() - t) / 864e5); }
  function notifList(G) {
    var hid = hidden(), now = Date.now(), out = [];
    G.mandats.filter(function (m) { return m.statut === 'en_cours'; }).forEach(function (m) {
      var v = data.vehicules.filter(function (x) { return x.id === m.annonce_id; })[0];
      if (v && v.historique && v.historique.vendu) return;
      if (hid[m.id] && hid[m.id] > now) return;
      var start = (v && v.date_ajout) || m.date_debut, days = daysSince(start);
      var prix = (v && v.prix) || m.prix_affiche;
      var baisses = (v && v.historique && v.historique.baisses) || [];
      var lastDrop = baisses.length ? daysSince(baisses[baisses.length - 1].date) : null;
      var fin = G.addMonths(m.date_debut, m.duree_mois || 2), finDays = -daysSince(fin);
      var acts = [];
      if (days >= 30) acts.push({ k: 'rachat', t: 'Proposer une offre de rachat', d: 'En ligne depuis ' + days + ' jours' });
      if (days >= 15 && (lastDrop == null || lastDrop >= 15)) acts.push({ k: 'baisse', t: 'Demander une baisse de prix', d: lastDrop == null ? 'Aucune baisse depuis la mise en ligne' : 'Dernière baisse il y a ' + lastDrop + ' jours' });
      if (finDays <= 15) acts.push({ k: 'fin', t: finDays < 0 ? 'Mandat expiré : renouveler ou clôturer' : 'Mandat bientôt terminé', d: (finDays < 0 ? 'Terminé le ' : 'Se termine le ') + fin.split('-').reverse().join('/') });
      if (!acts.length) return;
      var c = G.clients.filter(function (x) { return x.id === m.client_id; })[0];
      out.push({ m: m, v: v, c: c, days: days, prix: prix, acts: acts, urgent: acts.some(function (a) { return a.k === 'rachat' || (a.k === 'fin' && finDays < 0); }) });
    });
    return out.sort(function (a, b) { return (b.urgent - a.urgent) || (b.days - a.days); });
  }
  function navBadge(n) {
    var nav = document.querySelector('[data-go="dashboard"]'); if (!nav) return;
    var b = nav.querySelector('.nav-badge');
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = el('span', { class: 'nav-badge' }); nav.appendChild(b); }
    b.textContent = String(n);
  }
  function renderNotifs() {
    var G = window.CANACARS_GESTION, box = $('#dash-notifs');
    if (!G || !G.data || !box) return;
    G.data(data.vehicules).then(function (Gd) {
      Gd.addMonths = G.addMonths;
      var list = notifList(Gd);
      navBadge(list.length);
      box.innerHTML = '';
      if (!list.length) { box.hidden = true; return; }
      box.hidden = false;
      var head = el('div', { class: 'panel-head' }, [el('h2', {}, [document.createTextNode('À faire · dépôt-vente '), el('span', { class: 'notif-count', text: String(list.length) })]),
        el('span', { class: 'muted', style: 'font-size:13px', text: 'Baisse de prix à 15 jours, offre de rachat à 30 jours, fin de mandat à 15 jours' })]);
      box.appendChild(head);
      var ul = el('div', { class: 'notif-list' });
      list.forEach(function (n) {
        var m = n.m, v = n.v || {};
        var photo = v.photos && v.photos[0];
        var title = [m.marque || v.marque, m.modele || v.modele].filter(Boolean).join(' ');
        var item = el('div', { class: 'notif' + (n.urgent ? ' urgent' : '') });
        var thumb = el('div', { class: 'notif-thumb' }); if (photo) thumb.style.backgroundImage = 'url("' + photo.replace(/"/g, '') + '")';
        var body = el('div', { class: 'notif-body' }, [
          el('p', { class: 'notif-title' }, [el('strong', { text: title }), el('span', { class: 'muted', text: ' · ' + (n.prix ? Math.round(n.prix).toLocaleString('fr-FR') + ' €' : '') + (n.c ? ' · ' + G.clientName(n.c) : '') })]),
          el('ul', { class: 'notif-acts' }, n.acts.map(function (a) { return el('li', { class: 'na-' + a.k }, [el('b', { text: a.t }), el('span', { text: ' — ' + a.d })]); }))
        ]);
        var btns = el('div', { class: 'notif-btns' });
        if (n.acts.some(function (a) { return a.k === 'rachat'; })) {
          var bR = el('button', { type: 'button', class: 'btn btn-sm btn-red', text: 'Offre de rachat' });
          bR.addEventListener('click', function () { G.openRachat(m, n.prix); });
          btns.appendChild(bR);
        }
        if (n.acts.some(function (a) { return a.k === 'baisse' || a.k === 'fin'; })) {
          var bM = el('button', { type: 'button', class: 'btn btn-sm btn-outline btn-mail', text: '✉ Écrire au vendeur' });
          bM.addEventListener('click', function (e) { e.stopPropagation(); G.openMail(bM, m, n.prix); });
          btns.appendChild(bM);
        }
        var bO = el('button', { type: 'button', class: 'btn btn-sm btn-outline', text: 'Ouvrir' });
        bO.addEventListener('click', function () { A.go('mandat', m.id); });
        var bH = el('button', { type: 'button', class: 'notif-hide', title: 'Masquer 7 jours', 'aria-label': 'Masquer 7 jours', text: 'Fait · masquer 7 j' });
        bH.addEventListener('click', function () { hideNotif(m.id, 7); renderNotifs(); });
        btns.appendChild(bO); btns.appendChild(bH);
        item.appendChild(thumb); item.appendChild(body); item.appendChild(btns);
        ul.appendChild(item);
      });
      box.appendChild(ul);
    }).catch(function () { box.hidden = true; });
  }

  function render() {
    var root = $('#dash-body');
    root.innerHTML = '';
    if (noTable) $('#dash-setup').hidden = false;
    var all = ventes(), b = bounds(period);
    var sel = all.filter(function (x) { return x.date && inRange(x.date, b); });
    var nStock = sel.filter(function (x) { return x.type === 'stock'; }).length, nDepot = sel.length - nStock;
    var ca = sel.reduce(function (s, x) { return s + (x.ca || 0); }, 0);
    var known = sel.filter(function (x) { return x.marge; });
    var marge = known.reduce(function (s, x) { return s + x.marge.nette; }, 0);
    var knownStock = known.filter(function (x) { return x.type === 'stock'; });
    var moy = knownStock.length ? knownStock.reduce(function (s, x) { return s + x.marge.nette; }, 0) / knownStock.length : null;
    var missing = sel.filter(function (x) { return x.manque; }).length;

    function kpi(label, value, sub, cls) {
      return el('div', { class: 'stat dash-kpi' + (cls ? ' ' + cls : '') }, [el('span', { text: label }), el('strong', { text: value }), el('small', { text: sub || '' })]);
    }
    var moyCls = moy == null ? '' : moy >= 1500 ? 'ok' : 'warn';
    root.appendChild(el('div', { class: 'stats dash-kpis' }, [
      kpi('Véhicules vendus', String(sel.length), nStock + ' en stock · ' + nDepot + ' en dépôt-vente'),
      kpi('Chiffre d’affaires', eur(ca), 'Ventes stock + commissions dépôt-vente, TTC'),
      kpi('Marge nette', known.length ? eur(marge) : '–', missing ? 'Hors ' + missing + ' vente' + (missing > 1 ? 's' : '') + ' sans coût saisi' : 'Après TVA sur marge'),
      kpi('Marge moyenne / véhicule', eur(moy), 'Objectif 1 500 – 2 500 € (stock)', moyCls)
    ]));

    // Graphique : 12 derniers mois
    var now = new Date(), months = [];
    for (var i = 11; i >= 0; i--) {
      var s = new Date(now.getFullYear(), now.getMonth() - i, 1), e = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      var ms = all.filter(function (x) { return x.date && inRange(x.date, [s, e]); });
      months.push({ label: s.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''), n: ms.length,
        ca: ms.reduce(function (t, x) { return t + (x.ca || 0); }, 0), marge: ms.reduce(function (t, x) { return t + (x.marge ? x.marge.nette : 0); }, 0) });
    }
    var max = Math.max.apply(null, months.map(function (m) { return m.n; }).concat([1]));
    var chart = el('div', { class: 'dash-chart', role: 'img', 'aria-label': 'Véhicules vendus par mois sur 12 mois' });
    months.forEach(function (m, idx) {
      var bar = el('div', { class: 'dash-bar' + (idx === 11 ? ' now' : ''), title: m.n + ' vendu(s) · CA ' + eur(m.ca) + ' · marge ' + eur(m.marge) }, [
        el('span', { class: 'dash-n', text: m.n ? String(m.n) : '' }),
        el('i', { style: 'height:' + Math.round(m.n / max * 100) + '%' }),
        el('span', { class: 'dash-m', text: m.label })
      ]);
      chart.appendChild(bar);
    });
    root.appendChild(el('section', { class: 'panel' }, [el('div', { class: 'panel-head' }, [el('h2', { text: 'Ventes par mois' }), el('span', { class: 'muted', style: 'font-size:13px', text: 'Survolez une barre pour le CA et la marge' })]), chart]));

    // Tableau des ventes de la période
    var tb = el('tbody');
    if (!sel.length) tb.appendChild(el('tr', {}, [el('td', { colspan: '6', class: 'muted', text: 'Aucune vente sur cette période. Les ventes comptent dès que vous cliquez « Marquer vendu » sur une annonce.' })]));
    sel.forEach(function (x) {
      var tr = el('tr', { class: x.id || x.mandat ? 'row-click' : '' }, [
        el('td', { class: 'nowrap', text: x.date.split('-').reverse().join('/') }),
        el('td', {}, [el('strong', { text: x.nom }), x.annee ? el('span', { class: 'muted', text: ' · ' + x.annee }) : null].filter(Boolean)),
        el('td', {}, [el('span', { class: 'pill ' + (x.type === 'stock' ? 'pill-on' : 'pill-dv'), text: x.type === 'stock' ? 'Stock' : 'Dépôt-vente' })]),
        el('td', { class: 'right nowrap', text: eur(x.prix) }),
        el('td', { class: 'right nowrap muted', text: x.marge && x.marge.cout != null ? eur(x.marge.cout) : x.type === 'depot' ? '—' : '–' }),
        el('td', { class: 'right nowrap' }, [x.marge ? el('strong', { class: x.marge.nette < 0 ? 'neg' : '', text: eur(x.marge.nette) }) : el('span', { class: 'dash-miss', text: x.manque })])
      ]);
      if (x.id) tr.addEventListener('click', function () { A.go('edit', x.id); });
      else if (x.mandat) tr.addEventListener('click', function () { A.go('mandat', x.mandat); });
      tb.appendChild(tr);
    });
    root.appendChild(el('section', { class: 'table-card' }, [el('table', { class: 'admin-table' }, [
      el('thead', {}, [el('tr', {}, [el('th', { text: 'Vendu le' }), el('th', { text: 'Véhicule' }), el('th', { text: 'Type' }), el('th', { class: 'right', text: 'Prix de vente' }), el('th', { class: 'right', text: 'Coût de revient' }), el('th', { class: 'right', text: 'Marge nette' })])]),
      tb])]));
    root.appendChild(el('p', { class: 'muted', style: 'font-size:12px', text: 'Marge nette = prix de vente − coût de revient − TVA sur marge (20/120 de la différence entre prix de vente et prix d’achat frais d’enchères compris). Dépôt-vente : commission + frais, hors TVA. Estimation de gestion, à rapprocher de votre comptabilité.' }));
    $('#dash-period-label').textContent = b[2];
  }

  function load() {
    $('#dash-body').innerHTML = '<p class="muted">Chargement…</p>';
    var pv = api('/rest/v1/vehicules?select=id,marque,modele,version,annee,prix,type,historique,date_ajout,photos,km,publie,energie,boite,couleur,mise_en_circulation,puissance_ch,puissance_fiscale,critair');
    var pm = api('/rest/v1/mandats?select=id,annonce_id,statut,date_vente,commission,frais_diffusion,prix_affiche,marque,modele,version,annee,created_at').catch(function () { return []; });
    var pc = api('/rest/v1/couts?select=*').then(function (r) { noTable = false; return r; }).catch(function () { noTable = true; return []; });
    return Promise.all([pv, pm, pc]).then(function (r) {
      data.vehicules = r[0] || []; data.mandats = r[1] || []; data.couts = {};
      (r[2] || []).forEach(function (c) { data.couts[c.vehicule_id] = c; });
      ready = true; render(); renderNotifs();
    }).catch(function (e) { $('#dash-body').innerHTML = ''; $('#dash-body').appendChild(el('p', { class: 'form-status err', text: 'Chargement impossible : ' + e.message })); });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-period]');
    if (!b) return;
    period = b.getAttribute('data-period');
    Array.prototype.forEach.call(document.querySelectorAll('[data-period]'), function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    if (ready) render();
  });

  /* ---------- Prix de revient dans l'annonce (bloc privé) ---------- */
  var CF = ['prix_achat', 'transport', 'preparation', 'garantie', 'prix_vente'];
  var form = document.getElementById('vehicle-form');
  function fe(k) { return form.elements['c_' + k]; }
  function updateCostSummary() {
    var c = {}; CF.forEach(function (k) { c[k] = num(fe(k).value); });
    c.notes = fe('notes').value; c.extension = fe('extension').value || null;
    var vente = c.prix_vente || num(form.elements.prix.value);
    var mg = margeStock(vente, c), out = $('#cost-summary');
    if (!mg) { out.textContent = 'Renseignez au moins le prix d’achat pour voir la marge.'; out.className = 'cost-summary muted'; return; }
    out.className = 'cost-summary' + (mg.nette >= 1500 ? ' ok' : mg.nette < 0 ? ' neg' : ' warn');
    out.textContent = 'Coût de revient ' + eur(mg.cout) + ' · TVA sur marge ' + eur(mg.tva) + (mg.ext ? ' · Extension de garantie +' + eur(mg.ext) : '') + ' · Marge nette ' + eur(mg.nette) + (c.prix_vente ? '' : ' (au prix affiché)');
  }
  if (form) {
    var ph = form.querySelector('[data-ext-slot]');
    if (ph) { var es = extSelect('c_extension'); ph.appendChild(es); }
    form.addEventListener('input', function (e) { if (/^c_|^prix$/.test(e.target.name || '')) updateCostSummary(); });
    form.addEventListener('change', function (e) { if (e.target.name === 'c_extension') updateCostSummary(); });
  }
  var costLoaded = null;
  function editorOpened(id) {
    if (!form) return;
    CF.concat(['notes', 'extension', 'immatriculation']).forEach(function (k) { fe(k).value = ''; });
    costLoaded = id || null;
    $('#cost-box').open = false;
    updateCostSummary();
    if (!id) return;
    api('/rest/v1/couts?vehicule_id=eq.' + encodeURIComponent(id) + '&select=*').then(function (r) {
      var c = r && r[0];
      if (!c || costLoaded !== id) return;
      CF.forEach(function (k) { if (c[k] != null) fe(k).value = String(c[k]); });
      fe('notes').value = c.notes || '';
      fe('immatriculation').value = c.immatriculation || '';
      fe('extension').value = c.extension || '';
      $('#cost-box').open = true;
      updateCostSummary();
    }).catch(function () {});
  }
  function saveCouts(id) {
    if (!form || !id) return Promise.resolve();
    var c = { vehicule_id: id, notes: fe('notes').value.trim() || null, extension: fe('extension').value || null, immatriculation: fe('immatriculation').value.trim().toUpperCase() || null, updated_at: new Date().toISOString() }, any = !!(c.notes || c.extension || c.immatriculation);
    CF.forEach(function (k) { c[k] = num(fe(k).value); if (c[k] != null) any = true; });
    if (!any && !costLoaded) return Promise.resolve();
    return api('/rest/v1/couts?on_conflict=vehicule_id', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(c) })
      .catch(function (e) { window.alert('Annonce enregistrée, mais le prix de revient n’a pas pu l’être : ' + e.message); });
  }


  /* ---------- Fenêtre « Marquer vendu » : prix de revient + marge ---------- */
  function today() { return loc(new Date()); }
  function sellDialog(v, done) {
    var F = [['prix_achat', 'Prix d’achat / adjudication'], ['transport', 'Transport'],
      ['preparation', 'Préparation / remise en état'], ['garantie', 'Garantie']];
    var d = el('dialog', { class: 'sell-dlg', 'aria-labelledby': 'sell-title' });
    var f = el('form', { method: 'dialog', class: 'sell-form' });
    var nom = [v.marque, v.modele, v.version].filter(Boolean).join(' ');
    f.appendChild(el('h2', { id: 'sell-title', text: 'Marquer vendu' }));
    f.appendChild(el('p', { class: 'muted sell-sub', text: nom + (v.annee ? ' · ' + v.annee : '') }));
    var grid = el('div', { class: 'sell-grid' });
    function field(name, label, val, attrs) {
      var at = Object.assign({ name: name, inputmode: 'numeric', autocomplete: 'off' }, attrs || {});
      Object.keys(at).forEach(function (k) { if (at[k] == null) delete at[k]; });
      var i = el('input', at);
      if (val != null && val !== '') i.value = String(val);
      grid.appendChild(el('label', { class: 'field' }, [document.createTextNode(label), i]));
      return i;
    }
    var inp = {};
    inp.prix_vente = field('prix_vente', 'Prix de vente réel (€)', v.prix, { required: 'required' });
    inp.date = field('date', 'Date de vente', today(), { type: 'date', inputmode: null, required: 'required' });
    F.forEach(function (x) { inp[x[0]] = field(x[0], x[1] + ' (€)', '', x[0] === 'prix_achat' ? { required: 'required' } : null); });
    inp.extension = extSelect('extension');
    grid.appendChild(el('label', { class: 'field' }, [document.createTextNode('Extension de garantie'), inp.extension]));
    f.appendChild(grid);
    var res = el('div', { class: 'sell-res muted', text: 'Saisissez le prix d’achat pour calculer la marge.' });
    f.appendChild(res);
    var st = el('p', { class: 'form-status', role: 'status' });
    var bCancel = el('button', { type: 'button', class: 'btn btn-outline', text: 'Annuler' });
    var bOk = el('button', { type: 'submit', class: 'btn btn-red', text: 'Valider la vente' });
    f.appendChild(st);
    f.appendChild(el('div', { class: 'sell-actions' }, [bCancel, bOk]));
    d.appendChild(f); document.body.appendChild(d);

    function vals() { var c = {}; F.forEach(function (x) { c[x[0]] = num(inp[x[0]].value); }); c.prix_vente = num(inp.prix_vente.value); c.extension = inp.extension.value || null; return c; }
    function calc() {
      var c = vals(), mg = margeStock(c.prix_vente, c);
      if (!mg) { res.className = 'sell-res muted'; res.textContent = 'Saisissez le prix d’achat pour calculer la marge.'; return; }
      res.className = 'sell-res ' + (mg.nette >= 1500 ? 'ok' : mg.nette < 0 ? 'neg' : 'warn');
      res.innerHTML = '';
      var rows = [['Coût de revient', eur(mg.cout)], ['Marge brute', eur(mg.brute)], ['TVA sur marge', '− ' + eur(mg.tva)]];
      if (mg.ext) rows.push(['Extension garantie', '+ ' + eur(mg.ext)]);
      rows.push(['Marge nette', eur(mg.nette)]);
      res.style.gridTemplateColumns = 'repeat(' + rows.length + ', 1fr)';
      rows.forEach(function (r, k) {
        res.appendChild(el('div', { class: k === rows.length - 1 ? 'big' : '' }, [el('span', { text: r[0] }), el('strong', { text: r[1] })]));
      });
    }
    f.addEventListener('input', calc);
    f.addEventListener('change', calc);
    // Pré-remplissage avec les coûts déjà saisis dans l'annonce
    api('/rest/v1/couts?vehicule_id=eq.' + encodeURIComponent(v.id) + '&select=*').then(function (r) {
      var c = r && r[0]; if (!c) return;
      F.forEach(function (x) { if (c[x[0]] != null && !inp[x[0]].value) inp[x[0]].value = String(c[x[0]]); });
      if (c.prix_vente) inp.prix_vente.value = String(c.prix_vente);
      if (c.extension && !inp.extension.value) inp.extension.value = c.extension;
      calc();
    }).catch(function () {});
    function close() { d.close(); d.remove(); }
    bCancel.addEventListener('click', close);
    d.addEventListener('cancel', function () { setTimeout(function () { d.remove(); }, 0); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var c = vals();
      if (!c.prix_vente || c.prix_achat == null || !inp.date.value) { st.className = 'form-status err'; st.textContent = 'Le prix de vente, la date et le prix d’achat sont obligatoires.'; return; }
      bOk.disabled = true; st.className = 'form-status'; st.textContent = 'Enregistrement…';
      c.vehicule_id = v.id; c.updated_at = new Date().toISOString();
      api('/rest/v1/couts?on_conflict=vehicule_id', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(c) })
        .then(function () { return true; }, function () { return false; })
        .then(function (ok) {
          close();
          done(inp.date.value);
          if (!ok) window.alert('Véhicule marqué vendu, mais la marge n’a pas pu être enregistrée : la table privée « couts » n’est pas encore créée dans Supabase.');
        });
    });
    d.showModal();
    inp.prix_achat.focus();
  }

  window.CANACARS_DASH = {
    show: function () { $('#view-dashboard').hidden = false; load(); },
    hide: function () { $('#view-dashboard').hidden = true; },
    editorOpened: editorOpened,
    saveCouts: saveCouts,
    sellDialog: sellDialog
  };

  /* Prospection : copier le message type */
  var prCopy = document.getElementById('pr-msg-copy');
  if (prCopy) prCopy.addEventListener('click', function () {
    var ta = document.getElementById('pr-msg-text'), t = ta.value;
    var done = function () { prCopy.textContent = 'Copié ✓'; prCopy.classList.add('copied'); setTimeout(function () { prCopy.textContent = 'Copier le message'; prCopy.classList.remove('copied'); }, 2500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { ta.select(); document.execCommand('copy'); done(); });
    else { ta.select(); document.execCommand('copy'); done(); }
  });
})();
