/* ==========================================================================
   CANACARS — Formulaires (envoi par Formspree vers canacars.contact@gmail.com)

   Chaque formulaire porte data-form="<clé>". Renseigner ci-dessous l'ID
   Formspree correspondant (formspree.io/f/<ID>). Tant qu'un ID vaut
   "A_CONFIGURER", le formulaire affiche un message invitant à appeler.
   ========================================================================== */
(function () {
  'use strict';

  var FORMSPREE = {
    estimation: 'A_CONFIGURER', // dépôt-vente / reprise (vendre.html + bandeau accueil)
    contact: 'A_CONFIGURER',    // contact.html
    vehicule: 'A_CONFIGURER'    // demande d'essai depuis une fiche véhicule
  };

  document.querySelectorAll('form[data-form]').forEach(function (form) {
    var key = form.getAttribute('data-form');
    var status = form.querySelector('.form-status');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.elements._gotcha && form.elements._gotcha.value) return; // anti-spam
      if (!form.checkValidity()) { form.reportValidity(); return; }

      // Objet du mail : "Nouvelle demande dépôt-vente – Peugeot 308"
      var subject = form.elements._subject;
      if (subject && form.getAttribute('data-subject')) {
        var model = form.elements.modele ? form.elements.modele.value : '';
        var choice = form.querySelector('input[name="solution"]:checked');
        subject.value = form.getAttribute('data-subject') +
          (choice ? ' (' + choice.value + ')' : '') + (model ? ' – ' + model : '');
      }

      var id = FORMSPREE[key];
      if (!id || id === 'A_CONFIGURER') {
        show('err', 'Le formulaire est en cours de mise en service. Appelez-nous ou écrivez à canacars.contact@gmail.com.');
        return;
      }

      var btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Envoi…'; }

      fetch('https://formspree.io/f/' + id, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      }).then(function (r) {
        if (!r.ok) throw new Error();
        form.reset();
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

  // Choix de solution pré-sélectionné depuis l'URL (vendre.html?solution=reprise)
  var sol = new URLSearchParams(window.location.search).get('solution');
  if (sol) {
    var radio = document.querySelector('input[name="solution"][value="' + (sol === 'reprise' ? 'Reprise immédiate' : 'Dépôt-vente') + '"]');
    if (radio) radio.checked = true;
  }
})();
