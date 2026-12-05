-- CANACARS — prix de revient des véhicules (tableau de bord de l'espace pro)
-- À exécuter une fois dans Supabase > SQL Editor.
-- Données privées : AUCUN accès public (anon), uniquement les comptes de l'équipe connectés.

create table if not exists public.couts (
  vehicule_id text primary key references public.vehicules (id) on update cascade on delete cascade,
  prix_achat int,          -- adjudication / prix d'achat
  frais_achat int,         -- frais d'enchères / frais d'achat
  transport int,
  preparation int,         -- remise en état
  garantie int,
  autres int,              -- frais annexes
  prix_vente int,          -- prix de vente réel (vide = prix affiché)
  notes text,
  updated_at timestamptz not null default now()
);

alter table public.couts enable row level security;
revoke all on public.couts from anon;
grant select, insert, update, delete on public.couts to authenticated;

drop policy if exists "Equipe : couts" on public.couts;
create policy "Equipe : couts" on public.couts
  for all to authenticated using (true) with check (true);
alter table public.couts add column if not exists extension text;  -- extension de garantie vendue (bleue / turquoise / orange)
alter table public.couts add column if not exists immatriculation text;  -- plaque (privée), pour la recherche dans l'espace pro
