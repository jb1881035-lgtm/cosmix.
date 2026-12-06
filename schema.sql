-- COSMIX · pega todo esto en Supabase > SQL Editor > Run
create extension if not exists pgcrypto;
create table profiles(id uuid primary key references auth.users on delete cascade, role text not null default 'customer');
create or replace function is_admin() returns boolean language sql security definer stable set search_path=public as $$ select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into profiles(id) values(new.id); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
create table categories(id uuid primary key default gen_random_uuid(), name text unique not null, image_url text, position int default 0);
create table products(id uuid primary key default gen_random_uuid(), category_id uuid references categories on delete set null, name text not null, description text default '', price numeric(10,2) not null check(price>=0), old_price numeric(10,2), image_urls text[] default '{}', colors text[] default '{}', sizes text[] default '{}', stock int not null default 0 check(stock>=0), sold int not null default 0, active boolean default true, featured boolean default false, tag text, created_at timestamptz default now());
create table product_variants(id uuid primary key default gen_random_uuid(), product_id uuid references products on delete cascade, color text, size text, stock int default 0);
create table orders(id uuid primary key default gen_random_uuid(), number bigint generated always as identity (start with 1001), customer_name text not null, phone text not null, address text not null, payment text not null check(payment in ('efectivo','qr')), total numeric(10,2) not null default 0, status text not null default 'pendiente' check(status in ('pendiente','confirmado','preparado','entregado','cancelado')), created_at timestamptz default now());
create table order_items(id uuid primary key default gen_random_uuid(), order_id uuid references orders on delete cascade, product_id uuid references products on delete set null, name text, variant text, qty int not null check(qty>0), price numeric(10,2) not null);
create table store_settings(id int primary key default 1 check(id=1), name text default 'COSMIX', logo_url text, whatsapp text, qr_url text, pay_instructions text default '', info text default '');
create table favorites(user_id uuid references auth.users on delete cascade, product_id uuid references products on delete cascade, primary key(user_id,product_id));
create table inventory_movements(id uuid primary key default gen_random_uuid(), product_id uuid references products on delete cascade, delta int not null, reason text, created_at timestamptz default now());

do $$ declare t text; begin foreach t in array array['profiles','categories','products','product_variants','orders','order_items','store_settings','favorites','inventory_movements'] loop
 execute format('alter table %I enable row level security',t);
 execute format('create policy "admin all" on %I for all using(is_admin()) with check(is_admin())',t);
end loop; end $$;
create policy "ver categorias" on categories for select using(true);
create policy "ver productos activos" on products for select using(active);
create policy "ver variantes" on product_variants for select using(true);
create policy "ver ajustes" on store_settings for select using(true);
create policy "mi perfil" on profiles for select using(id=auth.uid());
create policy "mis favoritos" on favorites for all using(user_id=auth.uid()) with check(user_id=auth.uid());

-- Pedido validado en el servidor: precio y stock salen de la base, no del navegador
create or replace function create_order(p_name text,p_phone text,p_address text,p_payment text,p_items jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare it jsonb; pr products%rowtype; q int; tot numeric:=0; oid uuid; num bigint;
begin
 if length(trim(coalesce(p_name,'')))<2 or length(trim(coalesce(p_phone,'')))<6 or length(trim(coalesce(p_address,'')))<2 then raise exception 'Completa nombre, teléfono y entrega'; end if;
 if p_payment not in ('efectivo','qr') then raise exception 'Método de pago inválido'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 or jsonb_array_length(p_items)>50 then raise exception 'Carrito vacío'; end if;
 insert into orders(customer_name,phone,address,payment) values(trim(p_name),trim(p_phone),trim(p_address),p_payment) returning id,number into oid,num;
 for it in select * from jsonb_array_elements(p_items) loop
  q:=(it->>'qty')::int;
  if q is null or q<1 or q>99 then raise exception 'Cantidad inválida'; end if;
  select * into pr from products where id=(it->>'product_id')::uuid and active for update;
  if not found then raise exception 'Un producto ya no está disponible'; end if;
  if pr.stock<q then raise exception 'No hay stock suficiente de %',pr.name; end if;
  update products set stock=stock-q, sold=sold+q where id=pr.id;
  insert into order_items(order_id,product_id,name,variant,qty,price) values(oid,pr.id,pr.name,nullif(it->>'variant',''),q,pr.price);
  insert into inventory_movements(product_id,delta,reason) values(pr.id,-q,'pedido CX-'||num);
  tot:=tot+pr.price*q;
 end loop;
 update orders set total=tot where id=oid;
 return jsonb_build_object('number',num,'total',tot);
end $$;
grant execute on function create_order(text,text,text,text,jsonb) to anon,authenticated;

insert into storage.buckets(id,name,public) values('cosmix','cosmix',true) on conflict do nothing;
create policy "fotos publicas" on storage.objects for select using(bucket_id='cosmix');
create policy "fotos admin" on storage.objects for all using(bucket_id='cosmix' and is_admin()) with check(bucket_id='cosmix' and is_admin());

alter publication supabase_realtime add table products, categories, store_settings, orders;
insert into store_settings(id,name,whatsapp) values(1,'COSMIX','59162810462') on conflict do nothing;
insert into categories(name,position) values('Maquillaje',1),('Skincare',2),('Accesorios',3),('Moda',4),('Regalos',5),('Novedades',6),('Ofertas',7) on conflict do nothing;
insert into profiles(id) select id from auth.users on conflict do nothing;
