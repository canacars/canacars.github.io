/* ==========================================================================
   CANACARS — Espace pro, « Veille concurrentielle » : arrivées, ventes
   présumées et baisses de prix chez les concurrents suivis.
   Stockage : tables Supabase public.veille_stock et public.veille_mouvements
   (outils/veille.sql), alimentées chaque jour par les veilles automatiques.
   Données privées : visibles uniquement ici, jamais sur le site public.
   ========================================================================== */
(function () {
  'use strict';
  var A = window.CANACARS_ADMIN;
  if (!A) return;
  var api = A.api, el = A.el, $ = A.$, fmtNum = A.fmtNum;

  var CONCURRENTS = [
    { id: 'car_market_77', nom: 'Le Car Market 77' },
    { id: 'lks_auto', nom: 'LKS Auto' }
  ];
  var concurrent = 'car_market_77';
  var typeFiltre = 'tous';      // tous | entree | sortie | baisse
  var periode = '30';           // 7 | 30 | tout (jours)
  var stock = [], mouvements = [], pret = false;

  function fmtDate(iso) {
    if (!iso) return '—';
    var p = String(iso).slice(0, 10).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }
  function fmtPrix(n) { return n == null ? '—' : fmtNum(n) + ' €'; }
  function fmtKm(n) { return n == null ? '—' : fmtNum(n) + ' km'; }
  function ilYa(dateIso, jours) {
    var d = new Date(String(dateIso).slice(0, 10) + 'T00:00:00');
    var limite = new Date(); limite.setHours(0, 0, 0, 0); limite.setDate(limite.getDate() - (jours - 1));
    return d >= limite;
  }
  function details(m) {
    return [m.annee, m.km != null ? fmtKm(m.km) : null, m.boite, m.energie].filter(Boolean).join(' · ');
  }

  function load() {
    var q = 'concurrent=eq.' + concurrent;
    return Promise.all([
      api('/rest/v1/veille_stock?select=*&' + q + '&order=prix.asc&limit=1000'),
      api('/rest/v1/veille_mouvements?select=*&' + q + '&order=date_mouvement.desc,created_at.desc&limit=500')
    ]).then(function (r) {
      stock = r[0] || []; mouvements = r[1] || []; pret = true;
      $('#veille-setup').hidden = true;
      $('#veille-content').hidden = false;
      render();
    }).catch(function () {
      // Tables pas encore créées : on explique la marche à suivre (une seule fois).
      pret = false;
      $('#veille-setup').hidden = false;
      $('#veille-content').hidden = true;
    });
  }

  function render() { renderStats(); renderMouvements(); renderStock(); }

  function renderStats() {
    var nb = function (t) { return mouvements.filter(function (m) { return m.type === t && ilYa(m.date_mouvement, 7); }).length; };
    $('#v-stat-stock').textContent = stock.length;
    $('#v-stat-entrees').textContent = nb('entree');
    $('#v-stat-sorties').textContent = nb('sortie');
    $('#v-stat-baisses').textContent = nb('baisse');
    var dates = stock.map(function (s) { return s.date_releve; }).filter(Boolean).sort();
    $('#v-releve').textContent = dates.length ? 'Dernier relevé du stock : ' + fmtDate(dates[dates.length - 1]) + ' · source : La Centrale.' : '';
  }

  var BADGES = { entree: ['mv-entree', 'Entrée'], sortie: ['mv-sortie', 'Vendu'], baisse: ['mv-baisse', 'Baisse de prix'] };

  function renderMouvements() {
    var box = $('#v-mouvements'); box.textContent = '';
    var list = mouvements.filter(function (m) {
      if (typeFiltre !== 'tous' && m.type !== typeFiltre) return false;
      if (periode !== 'tout' && !ilYa(m.date_mouvement, parseInt(periode, 10))) return false;
      return true;
    });
    if (!list.length) {
      box.appendChild(el('p', { class: 'muted', text: 'Aucun mouvement sur cette période. Les prochains relevés quotidiens alimenteront cette liste.' }));
      return;
    }
    list.forEach(function (m) {
      var b = BADGES[m.type] || BADGES.entree;
      var row = el('div', { class: 'mv-row' });
      row.appendChild(el('span', { class: 'mv-badge ' + b[0], text: b[1] }));
      var main = el('div', { class: 'mv-main' });
      main.appendChild(el('strong', { text: m.vehicule }));
      var meta = details(m);
      var extra = [];
      if (m.type === 'sortie' && m.jours_en_ligne != null) extra.push('vendu en ' + m.jours_en_ligne + ' j');
      if (m.type === 'entree' && m.jours_en_ligne != null) extra.push('en ligne depuis ' + m.jours_en_ligne + ' j');
      main.appendChild(el('span', { class: 'mv-meta', text: [meta].concat(extra).filter(Boolean).join(' · ') }));
      if (m.note) main.appendChild(el('span', { class: 'mv-meta', text: m.note }));
      row.appendChild(main);
      var prix = el('div', { class: 'mv-price' });
      if (m.type === 'baisse' && m.ancien_prix != null) prix.appendChild(el('span', { class: 'mv-old', text: fmtPrix(m.ancien_prix) }));
      prix.appendChild(document.createTextNode(fmtPrix(m.prix)));
      row.appendChild(prix);
      row.appendChild(el('span', { class: 'mv-meta', text: fmtDate(m.date_mouvement) }));
      if (m.lien) row.appendChild(el('a', { class: 'mv-link', href: m.lien, target: '_blank', rel: 'noopener', text: 'Annonce ↗' }));
      box.appendChild(row);
    });
  }

  function renderStock() {
    var q = ($('#v-search').value || '').toLowerCase();
    var rows = $('#v-rows'); rows.textContent = '';
    var list = stock.filter(function (s) { return !q || s.vehicule.toLowerCase().indexOf(q) !== -1; });
    $('#v-stock-count').textContent = list.length + ' véhicule' + (list.length > 1 ? 's' : '') + ' en stock';
    if (!list.length) {
      var tr = el('tr'); var td = el('td', { class: 'muted', text: 'Aucun véhicule.' });
      td.setAttribute('colspan', '8'); tr.appendChild(td); rows.appendChild(tr); return;
    }
    list.forEach(function (s) {
      var tr = el('tr');
      tr.appendChild(el('td', { text: s.vehicule }));
      tr.appendChild(el('td', { text: s.annee != null ? String(s.annee) : '—' }));
      tr.appendChild(el('td', { text: s.km != null ? fmtNum(s.km) : '—' }));
      tr.appendChild(el('td', { text: s.boite || '—' }));
      tr.appendChild(el('td', { text: s.energie || '—' }));
      tr.appendChild(el('td', { text: fmtPrix(s.prix) }));
      tr.appendChild(el('td', { text: s.jours_en_ligne != null ? s.jours_en_ligne + ' j' : '—' }));
      var td = el('td');
      if (s.lien) td.appendChild(el('a', { href: s.lien, target: '_blank', rel: 'noopener', text: 'Voir ↗' }));
      tr.appendChild(td);
      rows.appendChild(tr);
    });
  }

  /* ----- Barre d'outils : concurrent, type, période ----- */
  function seg(id, attr, val, cb) {
    var box = $(id);
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) {
      var on = b.getAttribute(attr) === String(val);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.addEventListener('click', function () { cb(b.getAttribute(attr)); });
    });
  }
  function syncSegs() {
    [['#v-concurrent', 'data-c'], ['#v-type', 'data-f'], ['#v-periode', 'data-p']].forEach(function (pair) {
      var box = $(pair[0]); if (!box) return;
      Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) {
        var v = b.getAttribute(pair[1]);
        var cur = pair[1] === 'data-c' ? concurrent : pair[1] === 'data-f' ? typeFiltre : periode;
        b.classList.toggle('on', v === String(cur));
      });
    });
  }
  seg('#v-concurrent', 'data-c', concurrent, function (v) { concurrent = v; syncSegs(); load(); });
  seg('#v-type', 'data-f', typeFiltre, function (v) { typeFiltre = v; syncSegs(); if (pret) renderMouvements(); });
  seg('#v-periode', 'data-p', periode, function (v) { periode = v; syncSegs(); if (pret) renderMouvements(); });
  $('#v-search').addEventListener('input', function () { if (pret) renderStock(); });

  window.CANACARS_VEILLE = {
    show: function () { $('#view-veille').hidden = false; load(); },
    hide: function () { $('#view-veille').hidden = true; }
  };
})();
