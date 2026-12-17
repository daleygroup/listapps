-- 0011 Which apps are open (D-023, proposal 004, approved by Joseph
-- 2026-12-16). Pulse and Trakkt are the apps that work, so they become
-- available; Openly, ListVault and Curb become coming soon; Stash is added.
-- Order follows the build order (D-UX-0). Subscriptions are data, not here.

set local search_path = public, extensions;

update public.applications as a
set status = v.status, sort_order = v.sort_order
from (values
  ('pulse', 'available', 1),
  ('trakkt', 'available', 2),
  ('listvault', 'coming_soon', 3),
  ('reach', 'coming_soon', 4),
  ('openly', 'coming_soon', 5),
  ('curb', 'coming_soon', 6),
  ('ops', 'coming_soon', 7),
  ('stash', 'coming_soon', 8),
  ('atlas', 'coming_soon', 9)
) as v(slug, status, sort_order)
where a.slug = v.slug;

insert into public.applications (slug, name, status, sort_order)
values ('stash', 'Stash', 'coming_soon', 8)
on conflict (slug) do nothing;
