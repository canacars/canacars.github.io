-- CANACARS — photos envoyées par les particuliers avec leur demande de dépôt-vente (page Vendre)
-- Bucket séparé des photos d'annonces. Le public peut seulement DÉPOSER des images
-- (10 Mo max, formats image), sans pouvoir lister, modifier ni supprimer quoi que ce soit.
-- Les liens reçus par mail sont lisibles grâce à des noms de fichiers aléatoires.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('depots', 'depots', true, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public : depot photos vendeur" on storage.objects;
create policy "Public : depot photos vendeur" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'depots');
