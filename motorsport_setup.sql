-- MOTORSPORT setup / migration
-- Ejecutar en Supabase > SQL Editor. Usa el proyecto existente.
-- No pegues aquí service_role keys ni contraseñas.

create extension if not exists pgcrypto;

-- Perfil y billetera al crear cada cuenta nueva.
create or replace function public.motorsport_handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(user_id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), 'pilot')
  on conflict (user_id) do nothing;

  insert into public.wallets(user_id, balance)
  values (new.id, 0)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_motorsport on auth.users;
create trigger on_auth_user_created_motorsport
after insert on auth.users
for each row execute procedure public.motorsport_handle_new_user();

-- Solicitudes de compra separadas para no romper las tablas anteriores.
create table if not exists public.motorsport_purchase_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  catalog_name text not null,
  item_type text not null,
  category text,
  price_rp integer,
  status text not null default 'pending' check (status in ('pending','approved','rejected','completed')),
  created_at timestamptz not null default now()
);

-- Resultados Head to Head.
create table if not exists public.head_to_head_matches (
  id uuid primary key default gen_random_uuid(),
  pilot_one uuid not null references public.profiles(user_id),
  pilot_two uuid not null references public.profiles(user_id),
  winner_id uuid not null references public.profiles(user_id),
  note text,
  season_code text not null default 'SEASON 001',
  created_at timestamptz not null default now(),
  constraint h2h_distinct_pilots check (pilot_one <> pilot_two),
  constraint h2h_winner_is_player check (winner_id = pilot_one or winner_id = pilot_two)
);

-- Seguridad base.
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.customization_requests enable row level security;
alter table public.motorsport_purchase_requests enable row level security;
alter table public.head_to_head_matches enable row level security;

-- Perfiles: todos pueden leer nombres para ranking; cada usuario edita su propio perfil.
drop policy if exists "motorsport_profiles_read" on public.profiles;
create policy "motorsport_profiles_read" on public.profiles for select to authenticated using (true);
drop policy if exists "motorsport_profiles_update_own" on public.profiles;
-- Los pilotos no reciben permiso de UPDATE directo sobre profiles:
-- así no pueden cambiar su propio role. El cambio de nombre lo hace administración.
drop policy if exists "motorsport_profiles_admin_update" on public.profiles;
create policy "motorsport_profiles_admin_update" on public.profiles for update to authenticated
using (public.is_motorsport_admin()) with check (public.is_motorsport_admin());

-- Billeteras: lectura propia o administrador. No permitir actualizaciones directas desde navegador.
drop policy if exists "motorsport_wallet_read" on public.wallets;
create policy "motorsport_wallet_read" on public.wallets for select to authenticated
using (user_id = auth.uid() or public.is_motorsport_admin());

-- Compras: piloto crea y consulta sus solicitudes; admin consulta y actualiza.
drop policy if exists "motorsport_purchase_own_select" on public.motorsport_purchase_requests;
create policy "motorsport_purchase_own_select" on public.motorsport_purchase_requests for select to authenticated using (user_id = auth.uid() or public.is_motorsport_admin());
drop policy if exists "motorsport_purchase_own_insert" on public.motorsport_purchase_requests;
create policy "motorsport_purchase_own_insert" on public.motorsport_purchase_requests for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "motorsport_purchase_admin_update" on public.motorsport_purchase_requests;
create policy "motorsport_purchase_admin_update" on public.motorsport_purchase_requests for update to authenticated using (public.is_motorsport_admin()) with check (public.is_motorsport_admin());

-- Personalizaciones: piloto solo crea y consulta las propias; administración gestiona precios/estado.
drop policy if exists "motorsport_custom_read" on public.customization_requests;
create policy "motorsport_custom_read" on public.customization_requests for select to authenticated using (user_id = auth.uid() or public.is_motorsport_admin());
drop policy if exists "motorsport_custom_insert" on public.customization_requests;
create policy "motorsport_custom_insert" on public.customization_requests for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "motorsport_custom_admin_update" on public.customization_requests;
create policy "motorsport_custom_admin_update" on public.customization_requests for update to authenticated using (public.is_motorsport_admin()) with check (public.is_motorsport_admin());
drop policy if exists "motorsport_custom_pilot_accept" on public.customization_requests;
-- El piloto acepta el precio únicamente mediante la función segura
-- pilot_accept_customization_price(p_request_id), no con UPDATE directo.

-- Resultados: usuarios autenticados pueden leer; solo admin publica.
drop policy if exists "motorsport_h2h_read" on public.head_to_head_matches;
create policy "motorsport_h2h_read" on public.head_to_head_matches for select to authenticated using (true);
drop policy if exists "motorsport_h2h_admin_insert" on public.head_to_head_matches;
create policy "motorsport_h2h_admin_insert" on public.head_to_head_matches for insert to authenticated with check (public.is_motorsport_admin());

-- Garantizar billeteras para perfiles existentes.
insert into public.wallets(user_id,balance)
select p.user_id,0 from public.profiles p
on conflict (user_id) do nothing;

-- Nota: las funciones is_motorsport_admin, admin_adjust_rp,
-- admin_start_customization y pilot_accept_customization_price ya creadas
-- deben permanecer en el proyecto. Si alguna falta, no continúes hasta revisarla.
