-- Reverses 0011: the statuses and order from 0002. Rows are never deleted,
-- so Stash is hidden instead of removed.
set local search_path = public, extensions;

update public.applications set status = 'hidden' where slug = 'stash';

update public.applications as a
set status = v.status, sort_order = v.sort_order
from (values
  ('openly', 'available', 1),
  ('listvault', 'available', 2),
  ('curb', 'available', 3),
  ('pulse', 'coming_soon', 4),
  ('trakkt', 'coming_soon', 5),
  ('reach', 'coming_soon', 6),
  ('ops', 'coming_soon', 7),
  ('atlas', 'coming_soon', 8)
) as v(slug, status, sort_order)
where a.slug = v.slug;
