# ListApps Design System v1

December 16, 2026. Visual reference: the "Design system" page of the canvas, https://claude.ai/artifact/TbiD2vRhp4AAiHUCSvPqdj

Files in this folder:

| File | What it is | Where it goes in the repo |
|---|---|---|
| `tokens.css` | Every color, font, size, radius and shadow | replaces `app/tokens.css` |
| `theme.css` | Tailwind v4 mapping, `[data-app]` scoping, app menu bar, focus ring, ListVault shimmer | new `app/theme.css`, imported from `app/globals.css` |
| `app-registry.ts` | App names, one-line jobs, icon paths, menus | new `lib/apps/registry.ts` |
| `logos/*.svg` | Mark, wordmark, wordmark on dark, app icon | `public/brand/` |
| `logos/apps/*.svg` | The nine app icons (same files as `public/brand/apps/`) | already in the repo |
| `logos/png/*` | PNG exports for email, social, favicons | `public/brand/png/` and `app/icon.png`, `app/apple-icon.png` |

## 1. Logo package

- **Mark:** the Lucide "layers" icon, stroke 2, brand 600 `#2563eb`.
- **Wordmark:** mark plus "List" in ink `#141517` and "Apps" in brand 600. Inter 800, tracking -0.02em.
- **On dark:** mark and "Apps" in brand 400 `#60a5fa`, "List" in white.
- **App icon and favicon:** white mark on a brand 600 rounded square (corner radius 22 percent).
- Clear space on every side equals the height of the mark. Minimum wordmark width 96 px on screen.
- Never stretch it, recolor it per app, add shadows or gradients to it, or set it in another font.
- `listapps-wordmark.svg` uses live Inter text. Before using it outside the web app (print, email), outline the text in Illustrator or Figma so it does not depend on the font.

## 2. Colors

**Platform:** surface `#ffffff`, muted surface `#f8f9fa`, sunken `#eef0f3`, ink `#141517`, muted ink `#4a5060`, soft ink `#3d4250`, border `#dde0e6`, strong border `#c9cdd6`, brand 600 `#2563eb`, brand 700 `#1d4ed8`, focus ring `#93c5fd`.

**App kits.** Every app has five shades. Use them only like this:

| Shade | Use for | Never for |
|---|---|---|
| Icon (600) | icons, active tab underline, bars, lines | text under 18 px, filled buttons with white text |
| Ink (700) | text, links, filled buttons with white text | backgrounds of large areas |
| Tint (50) | the app menu bar, selected tiles, soft buttons | text |
| Hover (100) | hover on tabs, tiles, soft buttons | resting state |
| Border (200) | chip borders, menu bar bottom line | text |

| App | Icon | Ink | Tint | Hover | Border |
|---|---|---|---|---|---|
| Pulse | #dc2626 | #b91c1c | #fef2f2 | #fee2e2 | #fecaca |
| Reach | #0284c7 | #0369a1 | #f0f9ff | #e0f2fe | #bae6fd |
| Trakkt | #0891b2 | #0e7490 | #ecfeff | #cffafe | #a5f3fc |
| ListVault | #db2777 | #be185d | #fdf2f8 | #fce7f3 | #fbcfe8 |
| Curb | #16a34a | #15803d | #f0fdf4 | #dcfce7 | #bbf7d0 |
| Openly | #ea580c | #c2410c | #fff7ed | #ffedd5 | #fed7aa |
| Ops | #343a40 | #343a40 | #f1f3f5 | #e9ecef | #dee2e6 |
| Stash | #ca8a04 | #a16207 | #fefce8 | #fef9c3 | #fef08a |
| Atlas | #7c3aed | #6d28d9 | #f5f3ff | #ede9fe | #ddd6fe |

ListVault silver option (waiting on Joseph): icon `#4b5563`, ink `#374151`, tint `#f4f5f7`, hover `#e5e7eb`, border `#c9ced6`.

**Deal people role badges:** Buyer blue (`#dbeafe` / `#1d4ed8`), Seller cyan (`#ecfeff` / `#0e7490`), Landlord violet, Tenant green, partners such as lender and attorney gray, the other side's agent and TC orange. Tokens in `tokens.css`.

## 3. Type

Inter for the whole product, loaded with `next/font/google` (weights 400 to 800) and exposed as `--font-inter`.

| Style | Size | Weight | Tracking | Use |
|---|---|---|---|---|
| Display | 60 | 800 | -0.035em | marketing hero only |
| H1 | 32 | 800 | -0.025em | page titles |
| H2 | 24 | 800 | -0.02em | section titles |
| H3 | 18 | 700 | 0 | card titles |
| Body | 16 | 400, line height 1.6 | 0 | paragraphs |
| UI | 14 | 500 to 700 | 0 | buttons, tabs, tables, forms |
| Caption | 12 | 600 | 0 | badges, labels, meta |

ListVault templates may use any font their author picks (Playfair Display in the luxury sample). Template fonts never change the app's own font.

## 4. Layout and the two bars

- **Header** (60 px, white, bottom border): logo mark (to `/home`), divider, current app chip and name, organization pill, then on the right search, app launcher, notifications, avatar.
- **App menu bar** (under the header, inside every app): background is the app's **tint**, bottom border the app's **border**, tabs in soft ink. Hover fills the tab with the app's **hover** shade. The active tab is app **ink**, weight 700, with a 3 px underline in the app **icon** shade. A **Customize** link sits at the far right of the bar (owners and admins only, see the brief). Use the `.app-menu` class from `theme.css`.
- Content max width 1320 px, 20 px side padding, 24 px section gaps. Everything stacks to one column under 640 px.

## 5. Controls and states

- Primary button: app ink with white text (brand blue on platform pages). Secondary: white with strong border. Soft: app tint with app ink text and app border.
- Radius 8 px for controls, 12 px for cards, 14 px for big panels, pills fully round. Tap targets at least 44 px.
- Hover is one step deeper (tint to hover). Pressed is one step deeper again. Disabled is 50 percent opacity with no hover.
- Keyboard focus: 3 px `#93c5fd` ring, 2 px offset, on every interactive element.
- App tiles in the switcher and on Home: the current app's tile uses its tint; hover uses its hover shade.

## 6. ListVault shimmer

The ListVault chip gets a light sweep (`.lv-shine` in `theme.css`): once when the page loads and again on hover. It never loops in the product and it is off for anyone with reduced motion turned on. Apply it only to the ListVault icon chip, nowhere else.

## Update v3 (December 16, 2026 evening)

- **Muted text is darker:** `--la-color-ink-muted` is now `#4a5060` (about 8:1 on white). Use near-black `#141517` for section headings in settings so they never look like menu items.
- **Due-date chips** (every key date and task due date, never in reports):

| State | Fill | Text | Border | Motion |
|---|---|---|---|---|
| Late | #fef2f2 | #b91c1c | #fecaca | none |
| Today | #b91c1c | #ffffff | #b91c1c | pulsing ring; solid 2 px outline with reduced motion |
| Tomorrow | #ffedd5 | #9a3412 | #fdba74 | none |
| Next 7 days | #fef3c7 | #854d0e | #fde68a | none |
| Later | none | #141517 | none | none |

- **Five controls per app:** Primary = app ink 700 fill, white text. Soft = tint 50 fill, border 200, ink text. Hover = hover 100. Active tab = tint 50 with a 3 px underline in icon 600. Disabled = 50 percent opacity, no hover.
- ListVault "Libraries" are now "Collections".
