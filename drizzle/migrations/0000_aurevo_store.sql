create type public.app_role as enum ('admin');
create type public.order_status as enum ('new', 'confirmed', 'dispatched', 'delivered', 'cancelled');
create type public.whatsapp_status as enum ('pending', 'sent', 'failed');

-- Roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read their own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon: add to authenticated before this revoke';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- Categories
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort_order integer not null default 0
);
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "Anyone can read categories" on public.categories for select to anon, authenticated using (true);
create policy "Admins add categories" on public.categories for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins edit categories" on public.categories for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete categories" on public.categories for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
insert into public.categories (slug, name, sort_order) values
  ('t-shirts', 'T-Shirts', 1),
  ('hoodies-sweatshirts', 'Hoodies & Sweatshirts', 2),
  ('shirts', 'Shirts', 3),
  ('tank-tops', 'Tank Tops', 4),
  ('trousers', 'Trousers', 5),
  ('shorts', 'Shorts', 6),
  ('cargo-pants', 'Cargo Pants', 7);

-- Products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  compare_at_price integer check (compare_at_price is null or compare_at_price >= 0),
  category_id uuid not null references public.categories(id) on delete restrict,
  sold_out boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index products_category_id_idx on public.products (category_id);
create index products_published_created_idx on public.products (published, created_at desc);
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "Shoppers read published products" on public.products for select to anon using (published);
create policy "Signed-in read published, admins read all" on public.products for select to authenticated
  using (published or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins add products" on public.products for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins edit products" on public.products for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete products" on public.products for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  path text,
  sort_order integer not null default 0
);
create index product_images_product_id_idx on public.product_images (product_id, sort_order);
grant select on public.product_images to anon, authenticated;
grant insert, update, delete on public.product_images to authenticated;
grant all on public.product_images to service_role;
alter table public.product_images enable row level security;
create policy "Shoppers read photos of published products" on public.product_images for select to anon
  using (product_id in (select id from public.products where published));
create policy "Signed-in read photos, admins read all" on public.product_images for select to authenticated
  using (product_id in (select id from public.products where published) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins add photos" on public.product_images for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins edit photos" on public.product_images for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete photos" on public.product_images for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.product_sizes (
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null check (size in ('S', 'M', 'L', 'XL')),
  stock integer not null default 0 check (stock >= 0),
  primary key (product_id, size)
);
grant select on public.product_sizes to anon, authenticated;
grant insert, update, delete on public.product_sizes to authenticated;
grant all on public.product_sizes to service_role;
alter table public.product_sizes enable row level security;
create policy "Shoppers read sizes of published products" on public.product_sizes for select to anon
  using (product_id in (select id from public.products where published));
create policy "Signed-in read sizes, admins read all" on public.product_sizes for select to authenticated
  using (product_id in (select id from public.products where published) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins add sizes" on public.product_sizes for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins edit sizes" on public.product_sizes for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete sizes" on public.product_sizes for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Orders
create sequence public.order_number_seq start 1042;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  phone text not null,
  city text not null,
  address text not null,
  notes text,
  subtotal integer not null default 0,
  discount integer not null default 0,
  delivery integer not null default 0,
  total integer not null default 0,
  payment_method text not null default 'cod',
  status public.order_status not null default 'new',
  whatsapp_status public.whatsapp_status not null default 'pending',
  whatsapp_error text,
  client_ip text,
  created_at timestamptz not null default now()
);
create index orders_phone_created_idx on public.orders (phone, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_status_idx on public.orders (status);
grant select, update on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "Admins read orders" on public.orders for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update orders" on public.orders for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  size text not null,
  quantity integer not null check (quantity > 0),
  unit_price integer not null,
  line_total integer not null
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create policy "Admins read order items" on public.order_items for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Reviews
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  rating integer not null check (rating between 1 and 5),
  body text not null,
  created_at timestamptz not null default now()
);
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "Anyone can read reviews" on public.reviews for select to anon, authenticated using (true);
create policy "Admins add reviews" on public.reviews for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins edit reviews" on public.reviews for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete reviews" on public.reviews for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Subscribers
create table public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);
grant select, delete on public.subscribers to authenticated;
grant all on public.subscribers to service_role;
alter table public.subscribers enable row level security;
create policy "Admins read subscribers" on public.subscribers for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete subscribers" on public.subscribers for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Settings (one row)
create table public.site_settings (
  id integer primary key default 1 check (id = 1),
  announcements text[] not null default array['Bundle and save up to 10% on regular-price pieces', 'Prepaid orders get priority dispatch'],
  hero_headline text not null default 'Wear it first.',
  hero_subtext text not null default 'New pieces, made in Pakistan. Your point of view.',
  hero_image_url text,
  delivery_charge integer not null default 250 check (delivery_charge >= 0),
  free_delivery_threshold integer check (free_delivery_threshold is null or free_delivery_threshold >= 0),
  size_chart jsonb not null default '[{"size":"S","chest":20,"length":27},{"size":"M","chest":21,"length":28},{"size":"L","chest":22,"length":29},{"size":"XL","chest":23,"length":30}]'::jsonb
);
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "Anyone can read settings" on public.site_settings for select to anon, authenticated using (true);
create policy "Admins edit settings" on public.site_settings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
insert into public.site_settings (id) values (1);

-- Request counters for the open forms (orders, newsletter, tracking)
create table public.rate_limit_hits (
  id bigint generated always as identity primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index rate_limit_hits_key_idx on public.rate_limit_hits (key, created_at desc);
grant all on public.rate_limit_hits to service_role;
alter table public.rate_limit_hits enable row level security;

create or replace function public.check_rate_limit(_key text, _max integer, _window interval)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.rate_limit_hits where created_at < now() - interval '1 day';
  select count(*) into n from public.rate_limit_hits where key = _key and created_at > now() - _window;
  if n >= _max then return false; end if;
  insert into public.rate_limit_hits (key) values (_key);
  return true;
end $$;
revoke execute on function public.check_rate_limit(text, integer, interval) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, interval) to service_role;

-- Places an order: prices, discount, delivery and stock all come from the database.
create or replace function public.create_order(_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _phone text := _payload->>'phone';
  _order public.orders;
  _item jsonb;
  _product public.products;
  _size text;
  _qty integer;
  _stock integer;
  _subtotal integer := 0;
  _pieces integer := 0;
  _discount integer := 0;
  _delivery integer := 0;
  _settings public.site_settings;
  _lines jsonb := '[]'::jsonb;
begin
  if (select count(*) from public.orders where phone = _phone and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'RATE_LIMIT';
  end if;
  if jsonb_array_length(coalesce(_payload->'items', '[]'::jsonb)) = 0 then
    raise exception 'EMPTY';
  end if;

  insert into public.orders (order_number, customer_name, phone, city, address, notes, client_ip)
  values ('AUR-' || nextval('public.order_number_seq'), _payload->>'name', _phone, _payload->>'city',
          _payload->>'address', nullif(_payload->>'notes', ''), _payload->>'ip')
  returning * into _order;

  for _item in select * from jsonb_array_elements(_payload->'items') loop
    _size := _item->>'size';
    _qty := (_item->>'quantity')::integer;
    select * into _product from public.products where id = (_item->>'product_id')::uuid and published;
    if not found or _product.sold_out then
      raise exception 'UNAVAILABLE:%', coalesce(_product.name, 'A piece in your bag');
    end if;
    select stock into _stock from public.product_sizes where product_id = _product.id and size = _size for update;
    if not found or _stock < _qty then
      raise exception 'OUT_OF_STOCK:% (%)', _product.name, _size;
    end if;
    update public.product_sizes set stock = stock - _qty where product_id = _product.id and size = _size;
    insert into public.order_items (order_id, product_id, product_name, size, quantity, unit_price, line_total)
    values (_order.id, _product.id, _product.name, _size, _qty, _product.price, _product.price * _qty);
    _subtotal := _subtotal + _product.price * _qty;
    _pieces := _pieces + _qty;
    _lines := _lines || jsonb_build_object('productName', _product.name, 'size', _size, 'quantity', _qty,
                                           'unitPrice', _product.price, 'lineTotal', _product.price * _qty);
  end loop;

  if _pieces >= 3 then _discount := round(_subtotal * 0.10); end if;
  select * into _settings from public.site_settings where id = 1;
  _delivery := _settings.delivery_charge;
  if _settings.free_delivery_threshold is not null and (_subtotal - _discount) >= _settings.free_delivery_threshold then
    _delivery := 0;
  end if;

  update public.orders set subtotal = _subtotal, discount = _discount, delivery = _delivery,
         total = _subtotal - _discount + _delivery
  where id = _order.id returning * into _order;

  return jsonb_build_object('id', _order.id, 'orderNumber', _order.order_number, 'subtotal', _order.subtotal,
    'discount', _order.discount, 'delivery', _order.delivery, 'total', _order.total, 'status', _order.status,
    'createdAt', _order.created_at, 'items', _lines);
end $$;
revoke execute on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;

create or replace function public.track_order(_number text, _phone text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('orderNumber', o.order_number, 'status', o.status, 'createdAt', o.created_at,
    'total', o.total,
    'items', coalesce((select jsonb_agg(jsonb_build_object('productName', i.product_name, 'size', i.size, 'quantity', i.quantity))
                       from public.order_items i where i.order_id = o.id), '[]'::jsonb))
  from public.orders o where o.order_number = upper(trim(_number)) and o.phone = _phone
$$;
revoke execute on function public.track_order(text, text) from public, anon, authenticated;
grant execute on function public.track_order(text, text) to service_role;

-- Dashboard figures; runs as the caller, so only admins get real numbers.
create or replace function public.admin_dashboard()
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'todayOrders', (select count(*) from public.orders
       where created_at >= (date_trunc('day', now() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi')),
    'weekRevenue', (select coalesce(sum(total), 0) from public.orders
       where status <> 'cancelled'
         and created_at >= (date_trunc('week', now() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi')),
    'topProducts', coalesce((select jsonb_agg(t) from (
       select i.product_name as name, sum(i.quantity)::integer as pieces
       from public.order_items i join public.orders o on o.id = i.order_id
       where o.status <> 'cancelled'
       group by i.product_name order by sum(i.quantity) desc, i.product_name limit 5) t), '[]'::jsonb)
  )
$$;
revoke execute on function public.admin_dashboard() from public, anon;
grant execute on function public.admin_dashboard() to authenticated, service_role;

-- Photo uploads: only admins write to the product-images bucket.
create policy "Admins upload store photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins replace store photos" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')))
  with check (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete store photos" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.has_role((select auth.uid()), 'admin')));