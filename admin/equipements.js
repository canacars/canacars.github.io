/* CANACARS — équipements de série par finition (pré-remplissage de l'espace pro).
   Sources : brochures / tarifs Peugeot, L'argus, Caradisiac, Forum-Peugeot.
   Les listes sont indicatives (équipements de série de la finition) : les options
   du véhicule sont à ajouter à la main. */
(function () {
  'use strict';

  // Construit des niveaux cumulatifs : chaque finition reprend la précédente (parent) + ajouts
  function gamme(def) {
    var out = {};
    function resolve(name) {
      if (out[name]) return out[name];
      var d = def[name]; if (!d) return [];
      var list = (d[0] ? resolve(d[0]) : []).concat(d[1]);
      out[name] = list.filter(function (x, i) { return list.indexOf(x) === i; });
      return out[name];
    }
    Object.keys(def).forEach(resolve);
    return out;
  }

  var SECU = 'Airbags frontaux, latéraux et rideaux';

  /* ---------- Générations détaillées ---------- */
  var G = {};

  G['Peugeot|108|2014'] = gamme({
    'Access': [null, [SECU, 'ESP', 'Aide au démarrage en côte', 'Feux de jour à LED', 'Ordinateur de bord', 'Direction assistée']],
    'Like': ['Access', ['Verrouillage centralisé à distance', 'Vitres avant électriques']],
    'Active': ['Like', ['Climatisation manuelle', 'Radio Bluetooth et USB', 'Commandes au volant', 'Banquette arrière rabattable 50/50']],
    'Style': ['Active', ['Projecteurs antibrouillard', 'Seuils de porte et décors spécifiques']],
    'Allure': ['Active', ['Écran tactile 7"', 'Mirror Screen', 'Caméra de recul', 'Rétroviseurs électriques et dégivrants', 'Volant cuir', 'Jantes alliage 15"']],
    'Style+': ['Style', ['Écran tactile 7"', 'Mirror Screen']],
    'Collection': ['Allure', ['Entourage de vitres chromé', 'Coques de rétroviseurs chromées']],
    'GT Line': ['Allure', ['Jantes alliage 15" spécifiques', 'Vitres arrière surteintées', 'Becquet et diffuseur arrière']],
    'Envy': ['Allure', ['Décors intérieurs spécifiques']],
    'Féline': ['Allure', ['Climatisation automatique', 'Accès et démarrage mains libres']],
    'Roland Garros': ['Allure', ['Climatisation automatique', 'Navigation GPS', 'Accès et démarrage mains libres', 'Freinage automatique d’urgence (Active City Brake)', 'Alerte de franchissement de ligne']]
  });

  G['Peugeot|208|2012'] = gamme({
    'Access': [null, [SECU, 'ESP', 'Feux de jour à LED', 'Régulateur et limiteur de vitesse', 'Radio Bluetooth et USB', 'Vitres avant électriques', 'Verrouillage centralisé à distance']],
    'Like': ['Access', ['Climatisation manuelle']],
    'Active': ['Like', ['Écran tactile 7"', 'Commandes au volant', 'Volant cuir', 'Rétroviseurs électriques et dégivrants', 'Ordinateur de bord']],
    'Style': ['Active', ['Jantes alliage 15"', 'Vitres arrière surteintées']],
    'Allure': ['Active', ['Climatisation automatique', 'Jantes alliage 16"', 'Aide au stationnement arrière', 'Allumage automatique des feux et des essuie-glaces', 'Rétroviseurs rabattables électriquement', 'Vitres arrière surteintées', 'Projecteurs antibrouillard']],
    'Signature': ['Allure', ['Navigation GPS']],
    'Tech Edition': ['Allure', ['Navigation GPS', 'Caméra de recul']],
    'Féline': ['Allure', ['Navigation GPS', 'Sellerie mi-cuir', 'Toit panoramique']],
    'Urban Soul': ['Allure', ['Décors spécifiques']],
    'Roland Garros': ['Allure', ['Navigation GPS', 'Toit panoramique', 'Sellerie spécifique']],
    'XY': ['Allure', ['Navigation GPS', 'Toit panoramique', 'Sellerie mi-cuir']],
    'GT Line': ['Allure', ['Jantes alliage 17"', 'Sièges sport', 'Navigation GPS', 'Caméra de recul', 'Pédalier aluminium', 'Ciel de pavillon noir']],
    'GTi': ['GT Line', ['Projecteurs Full LED', 'Freins sport']],
    'GTi by Peugeot Sport': ['GTi', ['Sièges baquets Peugeot Sport', 'Différentiel à glissement limité Torsen', 'Jantes alliage 18"']],
    'Business': ['Active', ['Navigation GPS']]
  });

  G['Peugeot|208|2019'] = gamme({
    'Like': [null, [SECU, 'ESP', 'Climatisation manuelle', 'Régulateur et limiteur de vitesse', 'Bluetooth', 'Écran tactile 5"', 'i-Cockpit', 'Freinage automatique d’urgence', 'Alerte de franchissement de ligne', 'Lecture des panneaux de vitesse', 'Vitres avant électriques']],
    'Active': ['Like', ['Feux à LED', 'Écran tactile 7"', 'Mirror Screen (Apple CarPlay / Android Auto)', 'Volant cuir avec commandes', 'Rétroviseurs électriques et dégivrants', 'Jantes 16"', 'Prise USB']],
    'Active Pack': ['Active', ['Navigation connectée', 'Aide au stationnement arrière']],
    'Style': ['Active Pack', ['Jantes alliage 16"', 'Vitres arrière surteintées']],
    'Allure': ['Active', ['Climatisation automatique', 'i-Cockpit 3D', 'Jantes alliage 16"', 'Accès et démarrage mains libres', 'Frein de stationnement électrique', 'Aide au stationnement arrière', 'Allumage automatique des essuie-glaces', 'Rétroviseurs rabattables électriquement', 'Vitres arrière électriques']],
    'Allure Pack': ['Allure', ['Écran tactile 10"', 'Navigation connectée 3D', 'Caméra de recul', 'Aide au stationnement avant']],
    'Roadtrip': ['Allure Pack', ['Jantes alliage spécifiques']],
    'GT': ['Allure Pack', ['Projecteurs Full LED', 'Feux de route automatiques', 'Jantes alliage 17"', 'Vitres arrière surteintées', 'Éclairage d’ambiance', 'Pédalier aluminium', 'Sièges sport']],
    'GT Pack': ['GT', ['Surveillance d’angle mort', 'Régulateur adaptatif Stop & Go', 'Sièges avant chauffants', 'Sellerie Alcantara / TEP']],
    'E-Style': ['Style', []]
  });
  G['Peugeot|e-208|2019'] = G['Peugeot|208|2019'];

  G['Peugeot|2008|2013'] = gamme({
    'Access': [null, [SECU, 'ESP', 'Climatisation manuelle', 'Régulateur et limiteur de vitesse', 'Radio Bluetooth et USB', 'Feux de jour à LED', 'Vitres avant électriques', 'Barres de toit']],
    'Active': ['Access', ['Écran tactile 7"', 'Commandes au volant', 'Volant cuir', 'Rétroviseurs électriques et dégivrants', 'Jantes alliage 16"', 'Aide au stationnement arrière']],
    'Allure': ['Active', ['Climatisation automatique', 'Allumage automatique des feux et des essuie-glaces', 'Rétroviseurs rabattables électriquement', 'Vitres arrière surteintées', 'Jantes alliage 17"', 'Projecteurs antibrouillard', 'Toit panoramique']],
    'Style': ['Active', ['Navigation GPS', 'Vitres arrière surteintées']],
    'Signature': ['Allure', ['Navigation GPS']],
    'Crossway': ['Allure', ['Navigation GPS', 'Grip Control', 'Caméra de recul']],
    'Féline': ['Allure', ['Navigation GPS', 'Sellerie mi-cuir']],
    'Urban Cross': ['Allure', ['Grip Control', 'Décors spécifiques']],
    'GT Line': ['Allure', ['Navigation GPS', 'Caméra de recul', 'Grip Control', 'Projecteurs Full LED', 'Jantes alliage 17" noires', 'Pédalier aluminium']],
    'GT': ['GT Line', ['Sellerie mi-cuir']]
  });

  G['Peugeot|2008|2019'] = gamme({
    'Active': [null, [SECU, 'ESP', 'Climatisation manuelle', 'Régulateur et limiteur de vitesse', 'Feux à LED', 'i-Cockpit', 'Écran tactile 7"', 'Mirror Screen (Apple CarPlay / Android Auto)', 'Freinage automatique d’urgence', 'Alerte de franchissement de ligne', 'Aide au stationnement arrière', 'Jantes 16"']],
    'Active Pack': ['Active', ['Climatisation automatique', 'Navigation connectée', 'Jantes alliage 16"']],
    'Style': ['Active Pack', ['Jantes alliage 17"', 'Vitres arrière surteintées']],
    'Allure': ['Active', ['Climatisation automatique', 'i-Cockpit 3D', 'Jantes alliage 17"', 'Caméra de recul', 'Aide au stationnement avant', 'Vitres arrière surteintées', 'Rétroviseurs rabattables électriquement', 'Frein de stationnement électrique']],
    'Allure Pack': ['Allure', ['Écran tactile 10"', 'Navigation connectée 3D', 'Accès et démarrage mains libres']],
    'Roadtrip': ['Allure Pack', ['Grip Control']],
    'GT': ['Allure Pack', ['Projecteurs Full LED', 'Jantes alliage 18"', 'Sièges sport', 'Sellerie TEP / Alcantara', 'Pédalier aluminium', 'Éclairage d’ambiance', 'Toit Black Diamond']],
    'GT Pack': ['GT', ['Surveillance d’angle mort', 'Régulateur adaptatif Stop & Go', 'Audio Focal', 'Sièges avant chauffants']]
  });
  G['Peugeot|e-2008|2019'] = G['Peugeot|2008|2019'];

  G['Peugeot|308|2013'] = gamme({
    'Access': [null, [SECU, 'ESP', 'Climatisation manuelle', 'Régulateur et limiteur de vitesse', 'Bluetooth', 'Commandes au volant', 'Feux de jour à LED', 'Ordinateur de bord', 'Vitres avant électriques', 'Rétroviseurs électriques et dégivrants', 'Banquette rabattable 60/40']],
    'Active': ['Access', ['Climatisation automatique bizone', 'Écran tactile 9,7"', 'Allumage automatique des feux et des essuie-glaces', 'Aide au stationnement arrière', 'Aide au démarrage en côte', 'Volant cuir', 'Vitres arrière électriques', 'Jantes alliage 16"']],
    'Allure': ['Active', ['Navigation GPS', 'Aide au stationnement avant', 'Frein de stationnement électrique', 'Projecteurs Full LED', 'Projecteurs antibrouillard', 'Sièges avant sport', 'Rétroviseurs rabattables électriquement', 'Jantes alliage 17"']],
    'Style': ['Active', ['Navigation GPS', 'Jantes alliage 16" spécifiques']],
    'Sensation': ['Active', ['Navigation GPS', 'Caméra de recul']],
    'Tech Edition': ['Active', ['Navigation GPS', 'Caméra de recul', 'Mirror Screen']],
    'Féline': ['Allure', ['Sellerie Alcantara / TEP', 'Régulateur adaptatif', 'Freinage automatique d’urgence', 'Accès et démarrage mains libres', 'Toit panoramique', 'Vitres arrière surteintées']],
    'GT Line': ['Allure', ['Jantes alliage 18"', 'Caméra de recul', 'Vitres arrière surteintées', 'Éclairage d’ambiance', 'Pédalier aluminium', 'Sellerie TEP / tissu']],
    'GT': ['GT Line', ['Accès et démarrage mains libres', 'Driver Sport Pack', 'Sellerie Alcantara / TEP']],
    'GTi': ['GT', ['Sièges baquets', 'Freins sport', 'Différentiel à glissement limité Torsen']],
    'Business': ['Active', ['Navigation GPS']]
  });

  G['Peugeot|308|2021'] = gamme({
    'Active Pack': [null, [SECU, 'ESP', 'Climatisation automatique bizone', 'Régulateur et limiteur de vitesse', 'Feux à LED', 'i-Cockpit numérique 10"', 'Écran tactile 10" i-Connect', 'Navigation connectée', 'Mirror Screen sans fil', 'Aide au stationnement arrière', 'Freinage automatique d’urgence', 'Alerte de franchissement de ligne', 'Jantes alliage 16"']],
    'Allure': ['Active Pack', ['Jantes alliage 17"', 'Caméra de recul', 'Aide au stationnement avant', 'Rétroviseurs rabattables électriquement', 'Vitres arrière surteintées', 'Accès et démarrage mains libres']],
    'Allure Pack': ['Allure', ['i-Toggles', 'Chargeur à induction', 'Surveillance d’angle mort', 'Régulateur adaptatif Stop & Go']],
    'Style': ['Allure', []],
    'GT': ['Allure Pack', ['Projecteurs Full LED Matrix', 'Jantes alliage 18"', 'i-Cockpit 3D', 'Éclairage d’ambiance', 'Sièges sport', 'Pédalier aluminium']],
    'GT Pack': ['GT', ['Audio Focal', 'Sièges avant chauffants à réglages électriques', 'Caméra 360°', 'Hayon mains libres']],
    'First Edition': ['GT Pack', []]
  });

  var SUV16 = {
    'Access': [null, [SECU, 'ESP', 'Climatisation manuelle', 'Régulateur et limiteur de vitesse', 'Bluetooth', 'i-Cockpit numérique', 'Feux de jour à LED', 'Freinage automatique d’urgence', 'Alerte de franchissement de ligne', 'Frein de stationnement électrique']],
    'Active': ['Access', ['Climatisation automatique bizone', 'Écran tactile 8"', 'Mirror Screen (Apple CarPlay / Android Auto)', 'Aide au stationnement arrière', 'Allumage automatique des feux et des essuie-glaces', 'Jantes alliage 17"']],
    'Active Pack': ['Active', ['Navigation connectée 3D', 'Caméra de recul']],
    'Allure': ['Active', ['Navigation connectée 3D', 'Caméra de recul 180°', 'Aide au stationnement avant', 'Rétroviseurs rabattables électriquement', 'Vitres arrière surteintées', 'Jantes alliage 18"', 'Éclairage d’ambiance']],
    'Allure Pack': ['Allure', ['Accès et démarrage mains libres', 'Chargeur à induction', 'Surveillance d’angle mort']],
    'Style': ['Active Pack', ['Jantes alliage 18"']],
    'Crossway': ['Allure', ['Grip Control', 'Décors spécifiques']],
    'Roadtrip': ['Allure Pack', ['Grip Control']],
    'GT Line': ['Allure', ['Projecteurs Full LED', 'Jantes alliage 18" spécifiques', 'Sellerie TEP / tissu', 'Pédalier aluminium', 'Ciel de pavillon noir']],
    'GT': ['GT Line', ['Accès et démarrage mains libres', 'Jantes alliage 19"', 'Sièges sport', 'Sellerie TEP / Alcantara']],
    'GT Pack': ['GT', ['Audio Focal', 'Sièges avant chauffants à réglages électriques', 'Régulateur adaptatif Stop & Go', 'Hayon mains libres']]
  };
  G['Peugeot|3008|2016'] = gamme(SUV16);
  G['Peugeot|5008|2017'] = gamme(SUV16);

  G['Peugeot|508|2018'] = gamme({
    'Active': [null, [SECU, 'ESP', 'Climatisation automatique bizone', 'Régulateur et limiteur de vitesse', 'Freinage automatique d’urgence', 'Alerte de franchissement de ligne', 'Lecture des panneaux de vitesse', 'Allumage automatique des feux et des essuie-glaces', 'Aide au stationnement arrière', 'Démarrage sans clé', 'i-Cockpit numérique', 'Écran tactile 8"', 'Bluetooth', 'Frein de stationnement électrique', 'Rétroviseurs rabattables électriquement', 'Volant cuir', 'Jantes alliage 16"']],
    'Allure': ['Active', ['Écran tactile 10"', 'Navigation connectée', 'Mirror Screen', 'Caméra de recul', 'Surveillance d’angle mort', 'Feux de route automatiques', 'Accès et démarrage mains libres', 'Vitres arrière surteintées', 'Jantes alliage 17"']],
    'Allure Pack': ['Allure', ['Régulateur adaptatif Stop & Go', 'Chargeur à induction']],
    'GT Line': ['Allure', ['Projecteurs Full LED', 'Jantes alliage 18"', 'Éclairage d’ambiance', 'Pédalier aluminium', 'Seuils de porte inox']],
    'GT': ['GT Line', ['Suspension pilotée', 'Régulateur adaptatif Stop & Go', 'Sièges avant chauffants, électriques et massants', 'Sellerie cuir / Alcantara', 'Hayon mains libres', 'Audio Focal']],
    'GT Pack': ['GT', ['Vision de nuit', 'Toit ouvrant']],
    'Peugeot Sport Engineered': ['GT', ['Transmission intégrale hybride', 'Freins sport', 'Jantes alliage 20"']]
  });

  /* ---------- Repli : niveaux génériques par époque ---------- */
  var GEN_OLD = gamme({
    'base': [null, ['Airbags frontaux et latéraux', 'ABS', 'Direction assistée', 'Vitres avant électriques', 'Verrouillage centralisé à distance', 'Radio CD']],
    'mid': ['base', ['Climatisation manuelle', 'Rétroviseurs électriques et dégivrants', 'Régulateur et limiteur de vitesse', 'Commandes au volant', 'Ordinateur de bord']],
    'high': ['mid', ['Climatisation automatique', 'Bluetooth', 'Jantes alliage', 'Projecteurs antibrouillard', 'Allumage automatique des feux et des essuie-glaces', 'Aide au stationnement arrière']],
    'top': ['high', ['Navigation GPS', 'Sièges sport', 'Vitres arrière surteintées']]
  });
  var GEN_MID = gamme({
    'base': [null, [SECU, 'ESP', 'Climatisation manuelle', 'Régulateur et limiteur de vitesse', 'Bluetooth', 'Prise USB', 'Feux de jour à LED', 'Vitres avant électriques']],
    'mid': ['base', ['Écran tactile', 'Commandes au volant', 'Volant cuir', 'Rétroviseurs électriques et dégivrants', 'Aide au stationnement arrière']],
    'high': ['mid', ['Climatisation automatique', 'Jantes alliage', 'Allumage automatique des feux et des essuie-glaces', 'Rétroviseurs rabattables électriquement', 'Vitres arrière surteintées']],
    'top': ['high', ['Navigation GPS', 'Caméra de recul', 'Sièges sport', 'Pédalier aluminium']]
  });
  var GEN_NEW = gamme({
    'base': [null, [SECU, 'ESP', 'Climatisation', 'Régulateur et limiteur de vitesse', 'Bluetooth', 'Feux à LED', 'Freinage automatique d’urgence', 'Alerte de franchissement de ligne']],
    'mid': ['base', ['Écran tactile', 'Mirror Screen (Apple CarPlay / Android Auto)', 'Aide au stationnement arrière', 'Volant cuir']],
    'high': ['mid', ['Climatisation automatique', 'Navigation connectée', 'Caméra de recul', 'Jantes alliage', 'Vitres arrière surteintées']],
    'top': ['high', ['Projecteurs Full LED', 'Sièges sport', 'Éclairage d’ambiance', 'Surveillance d’angle mort']]
  });
  function level(trim) {
    var t = trim.toLowerCase();
    if (/^(access|like|xr|urban|pro|rcz)$/.test(t)) return 'base';
    if (/(amg|fascination|motorsport|gt|gti|rc|féline|sport|d-sign|black|r$|red carbon|peugeot sport|premium pack|business vip|roland|envy|signature|xy|crossway|asphalt|magnetic|brownstone)/.test(t)) return 'top';
    if (/(progressive|sensation|inspiration|elegance|avantgarde|allure|premium|executive|style|xs|quiksilver|business pack|roadtrip|outdoor|generation|pop art)/.test(t)) return 'high';
    return 'mid';
  }

  /* trouve la liste pour une génération donnée (clé « Marque|Modèle », année de début) */
  window.CANACARS_EQUIPEMENTS = function (brand, model, genStart, trim) {
    if (!trim) return [];
    var m = model.replace(/ SW$/, '');
    var g = G[brand + '|' + m + '|' + genStart];
    var t = trim.replace(/ Top!$/, '').replace(/^Top! /, '');
    var top = /Top!/.test(trim) ? ['Toit toile ouvrant électrique'] : [];
    if (g) {
      if (g[t]) return g[t].concat(top);
      var b = t.replace(/ Business$/, '');
      if (b !== t && g[b]) return g[b].concat(['Navigation GPS']);
      if (/^Business Pack$/.test(t) && g['Allure']) return g['Allure'];
      if (/^Business$/.test(t) && g['Active']) return g['Active'].concat(['Navigation GPS']);
    }
    var y = genStart || 2015;
    var gen = y >= 2019 ? GEN_NEW : y >= 2012 ? GEN_MID : GEN_OLD;
    return gen[level(t)].concat(top);
  };
})();
