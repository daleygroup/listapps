-- Reverses 0011: the statuses and order from 0002, and no Stash row.
set local search_path = public, extensions;

delete from public.applications
where slug = 'stash'
  and not exists (select 1 from public.subscriptions s
                  where s.application_id = public.applications.id);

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
