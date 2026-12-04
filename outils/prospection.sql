-- CANACARS — espace pro, « Prospection » : recherches Leboncoin enregistrées
-- À exécuter une fois dans Supabase > SQL Editor.
-- Données privées : aucun accès public (anon), uniquement les comptes de l'équipe connectés.

create table if not exists public.recherches (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nom text not null,
  url text not null check (url like 'https://www.leboncoin.fr/%' or url like 'https://leboncoin.fr/%'),
  notes text,
  ordre int not null default 0
);

alter table public.recherches enable row level security;
revoke all on public.recherches from anon;
grant select, insert, update, delete on public.recherches to authenticated;

drop policy if exists "Equipe : recherches" on public.recherches;
create policy "Equipe : recherches" on public.recherches
  for all to authenticated using (true) with check (true);
