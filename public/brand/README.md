# ListApps Logo & Color Export

10 applet icons plus the main ListApps logo mark, exported as standalone SVGs with the exact colors used in the app.

## Files

| File | Applet | Icon (Lucide) | Icon color | Chip background |
|------|--------|---------------|------------|-----------------|
| `listapps-logo-mark.svg` | ListApps brand | Layers | `#2563eb` (brand-600) | — |
| `ops.svg` | Ops — operations center (admin) | Layout Dashboard | `#343a40` (ops-700) | `#f1f3f5` (ops-100) |
| `pulse.svg` | Pulse — CRM | Activity | `#dc2626` (pulse-600) | `#fef2f2` (pulse-50) |
| `curb.svg` | Curb — link pages | Link | `#16a34a` (curb-600) | `#f0fdf4` (curb-50) |
| `openly.svg` | Openly — events | Door Open | `#ea580c` (openly-600) | `#fff7ed` (openly-50) |
| `trakkt.svg` | Trakkt — transactions | Clipboard Check | `#0891b2` (trakkt-600) | `#ecfeff` (trakkt-50) |
| `stash.svg` | Stash — inventory | Package | `#ca8a04` (stash-600) | `#fefce8` (stash-50) |
| `listvault.svg` | ListVault — design center | Palette | `#db2777` (listvault-600) | `#fdf2f8` (listvault-50) |
| `reach.svg` | Reach — campaigns | Send | `#0284c7` (reach-600) | `#f0f9ff` (reach-50) |
| `atlas.svg` | Atlas — training | Graduation Cap | `#7c3aed` (atlas-600) | `#f5f3ff` (atlas-50) |

## SVG conventions

- 24x24 viewBox, scales to any size
- Stroke-based artwork, stroke width 2, round caps/joins (Lucide style)
- Color is baked into the `stroke` attribute; edit it there to recolor

## Color schema

Full 10-shade ramps (50–900) for every applet, plus CSS variables and utility classes for icon color, chip background, and card gradients, are in `colors.css`.

The app uses each ramp consistently:

- **Icon**: shade 600 (Ops uses 700)
- **Icon chip background**: shade 50 (Ops uses 100)
- **Borders**: shade 200
- **Emphasis text**: shade 700
- **Card gradients**: 500 to 700 (Ops: 700 to 900)

## Icons are from Lucide

The icon artwork comes from the Lucide icon set (ISC license), so these SVGs are safe to use in any commercial or personal context.
