-- CANACARS — factures émises depuis l'espace pro (frais de diffusion des mandats de dépôt-vente)
-- À exécuter une fois dans Supabase > SQL Editor. Données privées : aucun accès public.
-- Numérotation continue et unique, attribuée par la base : DV2026-0001, DV2026-0002…

create sequence if not exists public.factures_dv_seq;

create table if not exists public.factures (
  id uuid primary key default gen_random_uuid(),
  numero text unique,
  created_at timestamptz not null default now(),
  date_facture date not null default current_date,
  mandat_id uuid references public.mandats (id) on delete restrict,
  client_id uuid references public.clients (id) on delete restrict,
  libelle text not null,
  montant_ttc numeric(10,2) not null,
  taux_tva numeric(4,2) not null default 20
);

create or replace function public.factures_numero() returns trigger language plpgsql as $$
begin
  new.numero := 'DV' || to_char(new.date_facture, 'YYYY') || '-' || lpad(nextval('public.factures_dv_seq')::text, 4, '0');
  return new;
end $$;

drop trigger if exists factures_numero on public.factures;
create trigger factures_numero before insert on public.factures
  for each row execute function public.factures_numero();

alter table public.factures enable row level security;
revoke all on public.factures from anon;
grant select, insert, delete on public.factures to authenticated;
grant usage on sequence public.factures_dv_seq to authenticated;

drop policy if exists "Equipe : factures lecture" on public.factures;
create policy "Equipe : factures lecture" on public.factures for select to authenticated using (true);
drop policy if exists "Equipe : factures creation" on public.factures;
create policy "Equipe : factures creation" on public.factures for insert to authenticated with check (true);

drop policy if exists "Equipe : factures suppression" on public.factures;
create policy "Equipe : factures suppression" on public.factures for delete to authenticated using (true);
