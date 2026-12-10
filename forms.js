/* ==========================================================================
   CANACARS — Formulaire de demande de dépôt-vente (envoi par Formspree vers canacars.contact@gmail.com)

   Le formulaire porte data-form="estimation". Renseigner ci-dessous l'ID
   Formspree (formspree.io/f/<ID>). Tant qu'il vaut "A_CONFIGURER", le
   formulaire affiche un message invitant à appeler.
   ========================================================================== */
(function () {
  'use strict';

  var FORMSPREE = {
    estimation: 'mppdvgkq', // demande de dépôt-vente (vendre.html + bandeau de l'accueil)
    vehicule: 'xppdvgbq'    // demande d'essai depuis une fiche véhicule
  };

  /* Photos jointes par le vendeur : redimensionnées dans le navigateur, déposées dans
     Supabase (bucket « depots »), puis les liens partent dans le mail Formspree. */
  var CFG = window.CANACARS_CONFIG || {};
  var MAX_PHOTOS = 10, MAX_SIDE = 1600;
  function resize(file) {
    return new Promise(function (ok) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { ok(file); return; }
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { ok(b || file); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ok(file); };
      img.src = url;
    });
  }
  function uploadPhotos(files) {
    if (!files.length) return Promise.resolve([]);
    var dir = new Date().toISOString().slice(0, 10) + '-' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
    return Promise.all(files.map(function (f, i) {
      return resize(f).then(function (blob) {
        var ext = blob.type === 'image/jpeg' ? 'jpg' : (f.name.split('.').pop() || 'jpg').toLowerCase();
        var path = dir + '/photo-' + (i + 1) + '.' + ext;
        return fetch(CFG.SUPABASE_URL + '/storage/v1/object/depots/' + path, {
          method: 'POST', body: blob,
          headers: { apikey: CFG.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + CFG.SUPABASE_ANON_KEY, 'Content-Type': blob.type || f.type || 'image/jpeg', 'x-upsert': 'false' }
        }).then(function (r) { if (!r.ok) throw new Error('photo'); return CFG.SUPABASE_URL + '/storage/v1/object/public/depots/' + path; });
      });
    }));
  }
  function setupDrop(form) {
    var drop = form.querySelector('[data-photo-drop]'); if (!drop) return null;
    var input = drop.querySelector('input[type=file]'), list = form.querySelector('[data-photo-list]'), files = [];
    function render() {
      list.innerHTML = '';
      files.forEach(function (f, i) {
        var item = document.createElement('div'); item.className = 'ap-drop-item';
        var im = document.createElement('img'); im.alt = ''; im.src = URL.createObjectURL(f); im.onload = function () { URL.revokeObjectURL(im.src); };
        var rm = document.createElement('button'); rm.type = 'button'; rm.setAttribute('aria-label', 'Retirer cette photo'); rm.textContent = '×';
        rm.addEventListener('click', function () { files.splice(i, 1); render(); });
        item.appendChild(im); item.appendChild(rm); list.appendChild(item);
      });
      drop.classList.toggle('full', files.length >= MAX_PHOTOS);
    }
    function add(fl) {
      Array.prototype.forEach.call(fl, function (f) { if (/^image\//.test(f.type) && files.length < MAX_PHOTOS) files.push(f); });
      render();
    }
    input.addEventListener('change', function () { add(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { if (e.dataTransfer) add(e.dataTransfer.files); });
    return { files: function () { return files.slice(); }, clear: function () { files = []; render(); } };
  }

  document.querySelectorAll('form[data-form]').forEach(function (form) {
    var key = form.getAttribute('data-form');
    var status = form.querySelector('.form-status');
    var photos = setupDrop(form);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.elements._gotcha && form.elements._gotcha.value) return; // anti-spam
      if (!form.checkValidity()) { form.reportValidity(); return; }

      // Objet du mail : "Nouvelle demande dépôt-vente – Peugeot 308"
      var subject = form.elements._subject;
      if (subject && form.getAttribute('data-subject')) {
        var model = form.elements.modele ? form.elements.modele.value : (form.elements.vehicule ? form.elements.vehicule.value : '');
        if (model && form.elements.finition && form.elements.finition.value.trim()) model += ' ' + form.elements.finition.value.trim();
        subject.value = form.getAttribute('data-subject') + (model ? ' – ' + model : '');
      }

      var id = FORMSPREE[key];
      if (!id || id === 'A_CONFIGURER') {
        show('err', 'Le formulaire est en cours de mise en service. Appelez-nous ou écrivez à canacars.contact@gmail.com.');
        return;
      }

      var btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Envoi…'; }

      var pics = photos ? photos.files() : [];
      if (pics.length && btn) btn.textContent = 'Envoi des photos…';
      uploadPhotos(pics).catch(function () { return null; }).then(function (urls) {
        var data = new FormData(form);
        if (urls && urls.length) data.append('photos', urls.length + ' photo' + (urls.length > 1 ? 's' : '') + ' :\n' + urls.join('\n'));
        else if (urls === null) data.append('photos', 'Le client a joint ' + pics.length + ' photo(s) mais l’envoi a échoué : les lui redemander.');
        if (btn) btn.textContent = 'Envoi…';
        return fetch('https://formspree.io/f/' + id, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      }).then(function (r) {
        if (!r.ok) throw new Error();
        form.reset();
        if (photos) photos.clear();
        show('ok', 'Merci, votre demande a bien été envoyée. Nous vous recontactons rapidement.');
      }).catch(function () {
        show('err', 'L’envoi n’a pas abouti. Réessayez ou appelez-nous.');
      }).then(function () {
        if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
      });
    });

    function show(kind, msg) {
      if (!status) return;
      status.className = 'form-status ' + kind;
      status.textContent = msg;
      status.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    }
  });

})();
