# Hands of Doom: design notes (landing page)

The landing page is a single centred hero (title, tagline, Play button, map picker) over a live render of the game maps; "Ameer Aqasyah" is the logo, top left. Sections and components below that no longer exist on the page are kept only as a style reference.

Direction: dark, glowing arcade. The page should feel like the game's own slice line and spells: a deep night-navy
background, a cyan "blade" glow, fire-orange and lightning-violet accents. No stock photos, no invented numbers.

## Colour
| Role | Value |
|---|---|
| Background | `#070b18` (page), `#0e1530` (surface), `#141d40` (raised) |
| Text | `#e8edff` (main), `#9aa6cf` (muted) |
| Blade / primary action | `#78dcff` |
| Fire | `#ff9a3c` |
| Lightning | `#b58cff` |
| Gold (highlights) | `#ffd23f` |
| Focus ring | `#ffd23f`, 3px, offset 3px |

Text on background passes AA (main about 15:1, muted about 7:1). Button text `#04101c` on `#78dcff` is about 11:1.

## Type
System fonts only (nothing to download). Headings: heavy, tight (`"Segoe UI Black", "Arial Black", system-ui`, 800-900, letter-spacing -0.02em).
Body: `system-ui`, 17-18px, line-height 1.6. Small caps labels: 12-13px, uppercase, +0.12em tracking.

## Spacing, shape, motion
- 8px scale; sections have 88px vertical padding on desktop, 56px on phones. Content width 1120px.
- Radius 16px for cards, 999px for buttons and chips.
- Glow shadows: `0 0 24px` of the accent colour at 35% opacity. Hover lifts cards 3px.
- Motion is slow and decorative (slice sweep, flicker). `prefers-reduced-motion` turns all of it off.

## Components
Primary button (cyan, glowing), ghost button, sign chip (finger diagram + label), spell card, map card, step card, footer.
