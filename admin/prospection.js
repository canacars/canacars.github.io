/* ==========================================================================
   CANACARS — Espace pro, « Prospection » : recherches Leboncoin enregistrées
   Un clic ouvre Leboncoin avec les critères déjà réglés (marque, prix, km, secteur…).
   Stockage : table Supabase public.recherches (outils/prospection.sql) → identique sur tous les ordinateurs.
   Si la table n'existe pas encore, les recherches sont gardées dans ce navigateur (localStorage).
   ========================================================================== */
(function () {
  'use strict';
  var A = window.CANACARS_ADMIN;
  if (!A) return;
  var api = A.api, el = A.el, $ = A.$, status = A.status;
  var LS = 'canacars_prospection';
  var JSON_H = { 'Content-Type': 'application/json', Prefer: 'return=minimal' };
  var DEFAUTS = [
    { nom: 'Voitures de particuliers · Paris, 94 et 91 (les plus récentes)', url: 'https://www.leboncoin.fr/recherche?category=2&owner_type=private&locations=d_75,d_94,d_91&sort=time&order=desc', notes: 'Recherche de départ, à remplacer par vos propres recherches.' }
  ];
  var list = [], mode = 'cloud', editing = null;

  function local() { try { return JSON.parse(localStorage.getItem(LS)) || null; } catch (e) { return null; } }
  function saveLocal() { try { localStorage.setItem(LS, JSON.stringify(list)); } catch (e) {} }
  function okUrl(u) { return /^https:\/\/(www\.)?leboncoin\.fr\//i.test(u || ''); }

  function load() {
    status($('#pr-status'), '', '');
    return api('/rest/v1/recherches?select=*&order=ordre.asc,created_at.asc').then(function (r) {
      mode = 'cloud'; list = r || [];
      // Reprise des recherches gardées dans ce navigateur avant la création de la table
      var old = local();
      if (!list.length && old && old.length) {
        return Promise.all(old.map(function (x, i) { return api('/rest/v1/recherches', { method: 'POST', headers: JSON_H, body: JSON.stringify({ nom: x.nom, url: x.url, notes: x.notes || null, ordre: i }) }); }))
          .then(function () { try { localStorage.removeItem(LS); } catch (e) {} return load(); });
      }
    }).catch(function () {
      mode = 'local'; list = local() || DEFAUTS.slice();
    }).then(render);
  }

  function render() {
    $('#pr-local').hidden = mode !== 'local';
    var box = $('#pr-list'); box.textContent = '';
    if (!list.length) { box.appendChild(el('p', { class: 'muted', text: 'Aucune recherche. Ajoutez-en une ci-dessous.' })); return; }
    list.forEach(function (r, i) {
      var row = el('div', { class: 'pr-row' });
      var info = el('div', { class: 'pr-info' });
      info.appendChild(el('strong', { text: r.nom }));
      if (r.notes) info.appendChild(el('span', { class: 'muted', text: r.notes }));
      var acts = el('div', { class: 'pr-acts' });
      acts.appendChild(el('a', { class: 'btn btn-red', href: r.url, target: '_blank', rel: 'noopener noreferrer', text: 'Ouvrir sur Leboncoin ↗' }));
      var ed = el('button', { type: 'button', class: 'btn btn-outline', text: 'Modifier' });
      ed.addEventListener('click', function () { edit(i); });
      var del = el('button', { type: 'button', class: 'btn btn-outline', text: 'Supprimer' });
      del.addEventListener('click', function () { remove(i); });
      acts.appendChild(ed); acts.appendChild(del);
      row.appendChild(info); row.appendChild(acts);
      box.appendChild(row);
    });
  }

  function edit(i) {
    var f = $('#pr-form'); editing = i;
    var r = i == null ? { nom: '', url: '', notes: '' } : list[i];
    f.nom.value = r.nom || ''; f.url.value = r.url || ''; f.notes.value = r.notes || '';
    $('#pr-form-title').textContent = i == null ? 'Ajouter une recherche' : 'Modifier la recherche';
    $('#pr-cancel').hidden = i == null;
    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
    f.nom.focus();
  }

  function remove(i) {
    var r = list[i];
    if (!window.confirm('Supprimer la recherche « ' + r.nom + ' » ?')) return;
    if (mode === 'local') { list.splice(i, 1); saveLocal(); render(); return; }
    api('/rest/v1/recherches?id=eq.' + r.id, { method: 'DELETE' }).then(load)
      .catch(function (e) { status($('#pr-status'), 'err', 'Suppression impossible : ' + e.message); });
  }

  var form = $('#pr-form');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var st = $('#pr-status');
    var data = { nom: form.nom.value.trim(), url: form.url.value.trim(), notes: form.notes.value.trim() || null };
    if (!data.nom) { status(st, 'err', 'Donnez un nom à la recherche.'); return; }
    if (!okUrl(data.url)) { status(st, 'err', 'Collez une adresse Leboncoin (elle commence par https://www.leboncoin.fr/).'); return; }
    var done = function () { form.reset(); editing = null; $('#pr-form-title').textContent = 'Ajouter une recherche'; $('#pr-cancel').hidden = true; status(st, 'ok', 'Recherche enregistrée.'); };
    if (mode === 'local') {
      if (editing == null) list.push(data); else list[editing] = data;
      saveLocal(); render(); done(); return;
    }
    var p = editing == null
      ? api('/rest/v1/recherches', { method: 'POST', headers: JSON_H, body: JSON.stringify(Object.assign({ ordre: list.length }, data)) })
      : api('/rest/v1/recherches?id=eq.' + list[editing].id, { method: 'PATCH', headers: JSON_H, body: JSON.stringify(data) });
    p.then(load).then(done).catch(function (err) { status(st, 'err', 'Enregistrement impossible : ' + err.message); });
  });
  $('#pr-cancel').addEventListener('click', function () { form.reset(); edit(null); });

  window.CANACARS_PROSPECTION = { show: function () { $('#view-prospection').hidden = false; load(); }, hide: function () { $('#view-prospection').hidden = true; } };
})();
