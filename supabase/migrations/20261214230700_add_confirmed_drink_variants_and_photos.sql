-- Add the confirmed drink variants without changing existing 440 ml catalogue rows.
-- New rows start at zero stock and stock tracking is enabled. No opening stock is guessed.
begin;

alter table public.menu_items
  drop constraint if exists menu_items_category_check;

alter table public.menu_items
  add constraint menu_items_category_check
  check (category = any (array[
    'Food'::text, 'Beer'::text, 'Soft drinks'::text, 'Dessert'::text,
    'Wine'::text, 'Spirits'::text, 'Spritzers'::text
  ]));

-- The existing Radler cans are the same 500 ml variants shown in the supplied photos.
-- Update those two existing rows in place rather than creating duplicate products.
update public.menu_items
set name = 'Tafel Radler Grapefruit Can 500ml',
    category = 'Beer',
    price = 20.00,
    image_path = 'repo:WhatsApp Image 2026-12-14 at 20.29.02.jpeg',
    track_stock = true,
    low_stock_threshold = 5,
    updated_at = now()
where id = 28 and name = 'Tafel Radler Grapefruit Can';

update public.menu_items
set name = 'Tafel Radler Lemon Can 500ml',
    category = 'Beer',
    price = 20.00,
    image_path = 'repo:WhatsApp Image 2026-12-14 at 20.29.04.jpeg',
    track_stock = true,
    low_stock_threshold = 5,
    updated_at = now()
where id = 29 and name = 'Tafel Radler Lemon Can';

with seed(sort_order, name, category, price, image_path) as (
  values
    (1, 'Sprite 2L', 'Soft drinks', 30.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.33.jpeg'),
    (2, 'Tassenberg Dry Red Bottle 750ml', 'Wine', 60.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.39.jpeg'),
    (3, 'Tassenberg Dry Red 2L', 'Wine', 140.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.38.jpeg'),
    (4, 'Richelieu International 750ml', 'Spirits', 300.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.41.jpeg'),
    (5, 'Windhoek Premium Lager Can 500ml', 'Beer', 20.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.43.jpeg'),
    (6, 'Windhoek Premium Lager Bottle 750ml', 'Beer', 27.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.52.jpeg'),
    (7, 'Windhoek Premium Draught Can 500ml', 'Beer', 20.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.46.jpeg'),
    (8, 'Windhoek Premium Draught Bottle 750ml', 'Beer', 27.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.56.jpeg'),
    (11, 'Bernini Blush Can 500ml', 'Spritzers', 30.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.29.14.jpeg'),
    (12, 'Bernini Mimosa Can 500ml', 'Spritzers', 30.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.29.17.jpeg'),
    (13, 'Bernini Classic Can 500ml', 'Spritzers', 30.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.29.23.jpeg'),
    (14, 'Bernini Blush Bottle 500ml', 'Spritzers', 30.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.29.30.jpeg'),
    (15, 'Carling Black Label Can 500ml', 'Beer', 20.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.29.19.jpeg'),
    (16, 'Carling Black Label Bottle 750ml', 'Beer', 27.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.29.21.jpeg'),
    (17, 'Tafel Finest Lager Can 500ml', 'Beer', 20.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.29.09.jpeg'),
    (18, 'Tafel Finest Lager Bottle 750ml', 'Beer', 27.00::numeric, 'repo:WhatsApp Image 2026-12-14 at 20.28.48.jpeg')
),
missing as (
  select s.*,
         row_number() over (order by s.sort_order) as row_no
  from seed s
  where not exists (
    select 1 from public.menu_items m
    where lower(m.name) = lower(s.name)
  )
),
base as (
  select coalesce(max(id), 0) as max_id from public.menu_items
)
insert into public.menu_items
  (id, name, category, price, icon, is_active, track_stock, stock_qty,
   low_stock_threshold, image_path, updated_at)
select base.max_id + missing.row_no, missing.name, missing.category,
       missing.price, '', true, true, 0, 5, missing.image_path, now()
from missing cross join base;

commit;
