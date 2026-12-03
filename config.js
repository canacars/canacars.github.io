/* Connexion à Supabase (annonces + photos + comptes de l'espace pro).
   La clé « publishable » est publique par conception : la sécurité est assurée
   par les règles RLS côté Supabase (lecture publique des annonces publiées,
   écriture réservée aux comptes de l'équipe). */
window.CANACARS_CONFIG = {
  SUPABASE_URL: 'https://kfmmzhoczifzmoombkrt.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable__Pkss7ivszWZp-BKmN27rA_IkjQhQCS',
  PHOTOS_BUCKET: 'photos'
};
