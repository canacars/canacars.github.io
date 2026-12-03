-- Schéma Supabase du site CANACARS (à exécuter une fois dans SQL Editor)

create table if not exists public.vehicules (
  id text primary key,
  publie boolean not null default true,
  type text not null default 'stock' check (type in ('stock', 'depot-vente')),
  nouveaute boolean not null default false,
  date_ajout date not null default current_date,
  marque text not null,
  modele text not null,
  version text,
  annee int,
  mise_en_circulation text,
  km int,
  energie text,
  boite text,
  puissance_ch int,
  puissance_fiscale int,
  couleur text,
  carrosserie text,
  portes int,
  places int,
  critair text,
  prix int,
  photos text[] not null default '{}',
  description text,
  historique jsonb not null default '{}'::jsonb,
  equipements text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.vehicules enable row level security;

grant select on public.vehicules to anon, authenticated;
grant insert, update, delete on public.vehicules to authenticated;

drop policy if exists "Annonces publiées visibles par tous" on public.vehicules;
create policy "Annonces publiées visibles par tous" on public.vehicules
  for select to anon using (publie);

drop policy if exists "Équipe : lecture" on public.vehicules;
create policy "Équipe : lecture" on public.vehicules
  for select to authenticated using (true);

drop policy if exists "Équipe : ajout" on public.vehicules;
create policy "Équipe : ajout" on public.vehicules
  for insert to authenticated with check (true);

drop policy if exists "Équipe : modification" on public.vehicules;
create policy "Équipe : modification" on public.vehicules
  for update to authenticated using (true) with check (true);

drop policy if exists "Équipe : suppression" on public.vehicules;
create policy "Équipe : suppression" on public.vehicules
  for delete to authenticated using (true);

-- Photos : dossier public en lecture, écriture réservée à l'équipe
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

drop policy if exists "Équipe : envoi photos" on storage.objects;
create policy "Équipe : envoi photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos');

drop policy if exists "Équipe : maj photos" on storage.objects;
create policy "Équipe : maj photos" on storage.objects
  for update to authenticated using (bucket_id = 'photos');

drop policy if exists "Équipe : suppression photos" on storage.objects;
create policy "Équipe : suppression photos" on storage.objects
  for delete to authenticated using (bucket_id = 'photos');

-- Première annonce
insert into public.vehicules (id, publie, type, nouveaute, date_ajout, marque, modele, annee, km, energie, boite, couleur, carrosserie, portes, places, critair, description, historique)
values ('volkswagen-id3-2021-gris', true, 'stock', true, '2026-12-03', 'Volkswagen', 'ID.3', 2021, 46000, 'Électrique', 'Automatique', 'Gris', 'Compacte', 5, 5, 'Vert (électrique)',
        'Volkswagen ID.3 de 2021, 46 000 km, coloris gris. 100 % électrique, boîte automatique.',
        '{"histovec": "Disponible sur demande"}'::jsonb)
on conflict (id) do nothing;

-- Correctif : l'équipe doit pouvoir relire les photos qu'elle envoie
drop policy if exists "Equipe : lecture photos" on storage.objects;
create policy "Equipe : lecture photos" on storage.objects
  for select to authenticated using (bucket_id = 'photos');

-- Version / motorisation (ex. « 1.2 PureTech 82 ch »)
alter table public.vehicules add column if not exists motorisation text;
