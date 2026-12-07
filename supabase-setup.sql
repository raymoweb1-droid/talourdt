create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(trim(slug)) between 1 and 120),
  name text not null check (length(trim(name)) between 1 and 160),
  description text not null default '',
  category text not null check (category in ('Soins de la peau', 'Beauté', 'Pack')),
  price numeric(10, 2) not null check (price > 0),
  image_url text not null check (image_url ~ '^https://'),
  image_urls text[] not null default '{}',
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products
  add column if not exists image_urls text[] not null default '{}';

update public.products
set image_urls = array[image_url]
where cardinality(image_urls) = 0 and image_url is not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'products_image_urls_max_four'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products
      add constraint products_image_urls_max_four
      check (cardinality(image_urls) <= 4);
  end if;
end
$$;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  whatsapp_url text not null default 'https://wa.me/212702403971' check (whatsapp_url ~ '^https://'),
  instagram_url text check (instagram_url is null or instagram_url ~ '^https://'),
  facebook_url text check (facebook_url is null or facebook_url ~ '^https://'),
  tiktok_url text check (tiktok_url is null or tiktok_url ~ '^https://'),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (length(trim(customer_name)) between 2 and 120),
  phone text not null check (length(trim(phone)) between 6 and 32),
  delivery_address text not null check (length(trim(delivery_address)) between 5 and 500),
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled')),
  total numeric(14, 2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(10, 2) not null check (unit_price > 0),
  quantity integer not null check (quantity between 1 and 100)
);

create index if not exists products_active_sort_idx on public.products (active, sort_order);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists order_items_order_id_idx on public.order_items (order_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists store_settings_set_updated_at on public.store_settings;
create trigger store_settings_set_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.products enable row level security;
alter table public.admin_users enable row level security;
alter table public.store_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Anyone can read active products" on public.products;
create policy "Anyone can read active products"
  on public.products for select to anon, authenticated
  using (active or public.is_admin());

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins read their admin record" on public.admin_users;
create policy "Admins read their admin record"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Anyone can read store settings" on public.store_settings;
create policy "Anyone can read store settings"
  on public.store_settings for select to anon, authenticated
  using (true);

drop policy if exists "Admins manage store settings" on public.store_settings;
create policy "Admins manage store settings"
  on public.store_settings for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage orders" on public.orders;
create policy "Admins manage orders"
  on public.orders for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins read order items" on public.order_items;
create policy "Admins read order items"
  on public.order_items for select to authenticated
  using (public.is_admin());

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.admin_users to authenticated;
grant select on public.store_settings to anon, authenticated;
grant insert, update, delete on public.store_settings to authenticated;
grant select, update, delete on public.orders to authenticated;
grant select on public.order_items to authenticated;

insert into public.store_settings (id, whatsapp_url)
values (1, 'https://wa.me/212702403971')
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do nothing;

drop policy if exists "Public can read product images" on storage.objects;

drop policy if exists "Admins can upload product images" on storage.objects;
create policy "Admins can upload product images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins can update product images" on storage.objects;
create policy "Admins can update product images"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

create or replace function public.create_order(
  p_customer_name text,
  p_phone text,
  p_delivery_address text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_product_id uuid;
  v_product public.products%rowtype;
  v_quantity integer;
  v_total numeric(14, 2) := 0;
begin
  if length(trim(coalesce(p_customer_name, ''))) not between 2 and 120 then
    raise exception 'Le nom doit contenir entre 2 et 120 caractères.';
  end if;
  if length(trim(coalesce(p_phone, ''))) not between 6 and 32 then
    raise exception 'Le numéro de téléphone est invalide.';
  end if;
  if length(trim(coalesce(p_delivery_address, ''))) not between 5 and 500 then
    raise exception 'L’adresse doit contenir entre 5 et 500 caractères.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'La liste des produits est invalide.';
  end if;
  if jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Le panier doit contenir entre 1 et 50 lignes.';
  end if;

  insert into public.orders (customer_name, phone, delivery_address)
  values (trim(p_customer_name), trim(p_phone), trim(p_delivery_address))
  returning id into v_order_id;

  for v_item in
    select value from jsonb_array_elements(p_items) as items(value)
  loop
    if jsonb_typeof(v_item -> 'product_id') <> 'string'
      or coalesce(v_item ->> 'quantity', '') !~ '^[0-9]{1,3}$' then
      raise exception 'Une ligne du panier est invalide.';
    end if;

    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity not between 1 and 100 then
      raise exception 'La quantité doit être comprise entre 1 et 100.';
    end if;

    select * into v_product
    from public.products
    where id = v_product_id and active = true;
    if not found then
      raise exception 'Un produit du panier n’est plus disponible.';
    end if;

    v_total := v_total + v_product.price * v_quantity;
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
    values (v_order_id, v_product.id, v_product.name, v_product.price, v_quantity);
  end loop;

  update public.orders set total = v_total where id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.create_order(text, text, text, jsonb) from public;
grant execute on function public.create_order(text, text, text, jsonb) to anon, authenticated;

insert into public.products (slug, name, description, category, price, image_url, sort_order)
values
  ('pack-beaute-and-soin-du-corps-a-la-rose', 'Pack Beauté & Soin du Corps à la Rose', 'Chouchoutez votre corps entièrement avec ce coffret luxueux ! Le coffret comprend un gel douche rafraîchissant, une pierre ponce marocaine pour purifier la peau, un lait corporel hydratant (Lait Corporel), une crème pour la douceur des pieds et l’huile magique de rose pour l’éclaircissement. Cette gamme vous offre une exfoliation et une hydratation profondes, une unification du teint du corps et un parfum de rose attrayant qui dure toute la journée. Idéale pour une expérience « spa » complète à la maison.', 'Pack', 230, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/eOXlZOkXTL8CouxK3wLH0PDQApPstCweD3sT0DQG.webp', 1),
  ('pack-complet-soin-du-visage-a-la-rose', 'Pack Complet Soin du Visage à la Rose', 'Routine complète et idéale pour l’éclat de votre visage ! Ce coffret contient un gel nettoyant avec brosse pour purifier les pores, de l’eau de rose distillée pour la fraîcheur, un sérum nourrissant, une crème hydratante pour la douceur et un masque visage pour l’éclaircissement. Utilisez les produits dans l’ordre (nettoyage, tonique, sérum puis hydratation) pour obtenir une peau nette, sans imperfections et lumineuse grâce aux bienfaits magiques de l’extrait naturel de rose.', 'Pack', 240, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/i9tdbkAktHr0eByfYtRoE6SHmmZ6z6hfmXKfglcH.webp', 2),
  ('huile-de-rose', 'Huile de Rose', 'Appliquer quelques gouttes sur la peau propre ou sur les zones à traiter, puis masser délicatement en mouvements circulaires jusqu’à absorption complète. Huile naturelle qui hydrate la peau en profondeur, aide à éclaircir et unifier le teint (y compris les zones sensibles) et laisse un parfum de rose naturel et attrayant.', 'Soins de la peau', 30, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/rDvwqBm8SpT34FrBVNCTGBLc6FkEZUboxOlMWm1J.webp', 3),
  ('lait-corporel-a-lhuile-de-rose', 'Lait Corporel à l''Huile de Rose', 'Appliquer généreusement sur tout le corps immédiatement après la douche. Nourrit la peau, traite la sécheresse et laisse au corps une texture douce et veloutée qui dure toute la journée.', 'Soins de la peau', 26, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/lNZ5wX8ylMgPfYrqOLUjeLS7ZeSJgMBnlOss9IS2.png', 4),
  ('gel-douche-a-lhuile-de-rose', 'Gel Douche à l''Huile de Rose', 'Appliquer une quantité appropriée sur une éponge de bain humide, faire mousser sur le corps puis rincer. Nettoie le corps en douceur, laisse un parfum de rose durable et hydrate la peau en profondeur.', 'Beauté', 26, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/BAeTy2uvj0B0vlBQjgmTW2Xtgvp4PLaImlWaMrHn.webp', 5),
  ('masque-visage-a-la-rose-150g', 'Masque Visage à la Rose (150g)', 'Appliquer une couche uniforme sur le visage propre, laisser agir pendant 10 à 15 minutes puis rincer à l’eau. Resserre les pores, purifie la peau des toxines et apporte un éclaircissement et une fraîcheur visibles dès la première utilisation.', 'Soins de la peau', 35, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/4T5qmrQN7lBrRbkS7yWxmggkgDPDEhkJkiB6buon.webp', 6),
  ('creme-hydratante-visage-a-lhuile-de-rose', 'Crème Hydratante Visage à l''Huile de Rose', 'Appliquer une petite quantité sur la peau propre du visage et du cou en mouvements ascendants. Offre une hydratation intense et profonde, renforce la barrière protectrice de la peau et la laisse douce et lumineuse toute la journée.', 'Soins de la peau', 30, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/sKlT7iPmtRjHtBNQJkgKBAtroqIP8vN7U7dNU6VI.webp', 7),
  ('gel-nettoyant-visage-a-la-rose-and-vitamine-b5', 'Gel Nettoyant Visage à la Rose & Vitamine B5', 'Masser délicatement la peau humide à l’aide de la brosse intégrée en mouvements circulaires, puis rincer à l’eau. Offre un nettoyage en profondeur des pores, tandis que la vitamine B5 hydrate la peau et la protège du dessèchement.', 'Soins de la peau', 35, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/c28CYzQ8rF3DHcoU5JEEVzTOkReMJoFY0gWD4WKc.webp', 8),
  ('demaquillant-a-la-rose-spray-rouge', 'Démaquillant à la Rose (Spray Rouge)', 'Vaporiser une petite quantité sur un coton rond, puis essuyer délicatement le visage et les yeux. Il dissout efficacement le maquillage sans provoquer de sécheresse de la peau et la nourrit grâce à l’extrait apaisant de rose.', 'Beauté', 24, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/DRuK8SyOvtwLzBsvMUyuK5DY99yD2YfPXDDpPmBI.webp', 9),
  ('eau-de-rose-distillee-spray-100ml', 'Eau de Rose Distillée - Spray 100ml', 'Mode d’utilisation : Vaporiser directement sur le visage à tout moment de la journée, ou utiliser avec un coton propre pour l’appliquer sur la peau après le nettoyant. Bienfaits : Tonique naturel qui rafraîchit la peau, équilibre le pH cutané et réduit les rougeurs et les irritations pour vous offrir un éclat immédiat.', 'Soins de la peau', 20, 'https://cdn.youcan.shop/stores/0630bb88f8f410bb4aa538e11835d148/products/yV9NYbLMEFykHDYW4pE7UqVBVNaIM9Fao4hUvHw7.webp', 10)
on conflict (slug) do nothing;

notify pgrst, 'reload schema';
