/* Connexion à Supabase (annonces + photos + comptes de l'espace pro).
   La clé « publishable » est publique par conception : la sécurité est assurée
   par les règles RLS côté Supabase (lecture publique des annonces publiées,
   écriture réservée aux comptes de l'équipe). */
window.CANACARS_CONFIG = {
  SUPABASE_URL: 'https://kfmmzhoczifzmoombkrt.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable__Pkss7ivszWZp-BKmN27rA_IkjQhQCS',
  PHOTOS_BUCKET: 'photos',
  /* Financement CA Auto Bank – barème « VAC VO > 5 000 € jusqu'à 12 ans »
     (simulation n° 1533182 du 05/12/2026). Mettre à jour si le barème change. */
  FINANCEMENT: {
    tauxDebiteur: 6.685,      // % fixe annuel
    fraisDossier: 164,        // € financés dans le crédit
    assuranceDI: 0.099,       // % du capital emprunté, par mois (assurance facultative)
    durees: [24, 36, 48, 60],
    dureeDefaut: 48,
    prixMin: 5000,            // € : en dessous, pas de simulation
    ageMax: 12,               // ans : véhicules plus anciens exclus
    montantMin: 3000,         // € de crédit minimum
    preteur: "CA Auto Bank – Succursale en France, 1 rue Victor Basch, 91300 Massy, RCS Évry 897 801 106",
    orias: ''                 // n° ORIAS de CANACARS (intermédiaire), à compléter
  }
};
