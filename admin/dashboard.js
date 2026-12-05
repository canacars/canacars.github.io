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
    return { brute: vente - total, tva: tva, nette: vente - total - tva, cout: total };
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
    var pv = api('/rest/v1/vehicules?select=id,marque,modele,version,annee,prix,type,historique,date_ajout');
    var pm = api('/rest/v1/mandats?select=id,annonce_id,statut,date_vente,commission,frais_diffusion,prix_affiche,marque,modele,version,annee,created_at').catch(function () { return []; });
    var pc = api('/rest/v1/couts?select=*').then(function (r) { noTable = false; return r; }).catch(function () { noTable = true; return []; });
    return Promise.all([pv, pm, pc]).then(function (r) {
      data.vehicules = r[0] || []; data.mandats = r[1] || []; data.couts = {};
      (r[2] || []).forEach(function (c) { data.couts[c.vehicule_id] = c; });
      ready = true; render();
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
  var CF = ['prix_achat', 'frais_achat', 'transport', 'preparation', 'garantie', 'autres', 'prix_vente'];
  var form = document.getElementById('vehicle-form');
  function fe(k) { return form.elements['c_' + k]; }
  function updateCostSummary() {
    var c = {}; CF.forEach(function (k) { c[k] = num(fe(k).value); });
    c.notes = fe('notes').value;
    var vente = c.prix_vente || num(form.elements.prix.value);
    var mg = margeStock(vente, c), out = $('#cost-summary');
    if (!mg) { out.textContent = 'Renseignez au moins le prix d’achat pour voir la marge.'; out.className = 'cost-summary muted'; return; }
    out.className = 'cost-summary' + (mg.nette >= 1500 ? ' ok' : mg.nette < 0 ? ' neg' : ' warn');
    out.textContent = 'Coût de revient ' + eur(mg.cout) + ' · TVA sur marge ' + eur(mg.tva) + ' · Marge nette ' + eur(mg.nette) + (c.prix_vente ? '' : ' (au prix affiché)');
  }
  if (form) {
    form.addEventListener('input', function (e) { if (/^c_|^prix$/.test(e.target.name || '')) updateCostSummary(); });
  }
  var costLoaded = null;
  function editorOpened(id) {
    if (!form) return;
    CF.concat(['notes']).forEach(function (k) { fe(k).value = ''; });
    costLoaded = id || null;
    $('#cost-box').open = false;
    updateCostSummary();
    if (!id) return;
    api('/rest/v1/couts?vehicule_id=eq.' + encodeURIComponent(id) + '&select=*').then(function (r) {
      var c = r && r[0];
      if (!c || costLoaded !== id) return;
      CF.forEach(function (k) { if (c[k] != null) fe(k).value = String(c[k]); });
      fe('notes').value = c.notes || '';
      $('#cost-box').open = true;
      updateCostSummary();
    }).catch(function () {});
  }
  function saveCouts(id) {
    if (!form || !id) return Promise.resolve();
    var c = { vehicule_id: id, notes: fe('notes').value.trim() || null, updated_at: new Date().toISOString() }, any = !!c.notes;
    CF.forEach(function (k) { c[k] = num(fe(k).value); if (c[k] != null) any = true; });
    if (!any && !costLoaded) return Promise.resolve();
    return api('/rest/v1/couts?on_conflict=vehicule_id', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(c) })
      .catch(function (e) { window.alert('Annonce enregistrée, mais le prix de revient n’a pas pu l’être : ' + e.message); });
  }

  window.CANACARS_DASH = {
    show: function () { $('#view-dashboard').hidden = false; load(); },
    hide: function () { $('#view-dashboard').hidden = true; },
    editorOpened: editorOpened,
    saveCouts: saveCouts
  };
})();
