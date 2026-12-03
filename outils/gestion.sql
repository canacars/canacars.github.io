-- CANACARS — partie « Gestion » de l'espace pro (clients et mandats de dépôt-vente)
-- À exécuter une fois dans Supabase > SQL Editor.
-- Données privées : AUCUN accès public (anon), uniquement les comptes de l'équipe connectés.

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  type text not null default 'particulier' check (type in ('particulier', 'professionnel')),
  civilite text,
  nom text not null,
  prenom text,
  societe text,
  siret text,
  adresse text,
  code_postal text,
  ville text,
  telephone text,
  email text,
  notes text
);

create table if not exists public.mandats (
  id uuid primary key default gen_random_uuid(),
  numero bigserial,
  created_at timestamptz not null default now(),
  client_id uuid references public.clients (id) on delete restrict,
  statut text not null default 'en_cours' check (statut in ('en_cours', 'vendu', 'retire', 'expire')),
  date_debut date not null default current_date,
  duree_mois int not null default 2,
  marque text,
  modele text,
  version text,
  annee int,
  immatriculation text,
  vin text,
  date_mec date,
  km int,
  energie text,
  boite text,
  couleur text,
  ct_date date,
  ct_ok boolean,
  net_vendeur int,
  prix_affiche int,
  commission int,
  frais_diffusion int not null default 49,
  annonce_id text,
  date_vente date,
  notes text
);

alter table public.clients enable row level security;
alter table public.mandats enable row level security;

revoke all on public.clients, public.mandats from anon;
grant select, insert, update, delete on public.clients, public.mandats to authenticated;
grant usage, select on sequence public.mandats_numero_seq to authenticated;

drop policy if exists "Equipe : clients" on public.clients;
create policy "Equipe : clients" on public.clients
  for all to authenticated using (true) with check (true);

drop policy if exists "Equipe : mandats" on public.mandats;
create policy "Equipe : mandats" on public.mandats
  for all to authenticated using (true) with check (true);

-- Rattrapage : colonne « motorisation » des annonces (si pas encore faite)
alter table public.vehicules add column if not exists motorisation text;
