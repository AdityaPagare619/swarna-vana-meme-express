# UI Assets — `public/images/ui/`

Sliced 2026-12-28 from Aditya's three green-screen sheets (2688×1512 each).
Pipeline: chroma-key on green excess with smooth alpha ramp, despill (green-excess cap),
1px alpha erosion + softening for fringe removal, trim to content, WebP q88.
Icons/seals ≤256px long edge, coaches/loco/platform/track ≤512px, wide plates ≤768px.
All files have real transparency; reference as `/images/ui/<file>`. Text/labels are NOT
baked in — overlay in DOM. The generator sparkle watermark in each sheet corner was excluded.
Note: `tabs-gold-navy` is one joined strip as drawn (shared baseline); `bulb-glow` and
`tile-gold-glow` halos were re-warmed from green to amber; vinyl centre dots were filled.

## Buttons, tabs, progress, ticket, chips, tiles, ornaments — source sheet 1798406239304.png

| File | Size | KB | Intended use |
|---|---|---|---|
| `btn-gold.webp` | 379×152 | 5.3 | Primary CTA button plate (text overlaid in DOM) |
| `btn-navy.webp` | 380×152 | 5.0 | Secondary button plate |
| `btn-teal.webp` | 380×152 | 5.2 | Tertiary / confirm button plate |
| `tabs-gold-navy.webp` | 768×96 | 7.0 | Joined active(gold)+inactive(navy) tab strip with baseline |
| `progress-track.webp` | 768×66 | 27.3 | Station progress track, 6 nodes, first lit |
| `ticket-blank.webp` | 768×322 | 20.1 | Blank ticket-stub panel background (seal circle left) |
| `stamp-paper-blank.webp` | 640×423 | 29.3 | Blank postage-stamp panel / postcard background |
| `chip-navy.webp` | 256×112 | 4.8 | Small navy label chip |
| `chip-red.webp` | 256×114 | 5.4 | Small red label chip / badge |
| `tag-cream.webp` | 256×135 | 6.0 | Luggage-tag label (hole transparent) |
| `tile-cream.webp` | 155×156 | 2.7 | Cream square tile / key cap, flat |
| `tile-gold-glow.webp` | 158×158 | 3.5 | Gold square tile, glowing (selected state) |
| `tile-ivory-inset.webp` | 157×158 | 3.0 | Ivory inset square tile (empty slot) |
| `corner-filigree-left.webp` | 159×160 | 10.4 | Gold filigree corner ornament, top-left |
| `corner-filigree-right.webp` | 160×160 | 10.3 | Gold filigree corner ornament, top-right |
| `divider-lotus.webp` | 384×77 | 14.9 | Lotus flourish divider |

## Seals & icons — source sheet 1798406235713.jpg

| File | Size | KB | Intended use |
|---|---|---|---|
| `seal-chai.webp` | 253×256 | 16.7 | Wax seal: chai cup |
| `seal-tiffin.webp` | 256×256 | 19.6 | Seal: tiffin carrier + lotus |
| `seal-ticket-bell.webp` | 256×256 | 19.8 | Seal: ticket + station bell |
| `seal-window-music.webp` | 256×255 | 19.2 | Seal: train window + music note |
| `seal-burst-blank.webp` | 256×255 | 18.2 | Seal: blank burst (meme/word overlay centre) |
| `seal-lotus.webp` | 256×255 | 21.0 | Seal: pink lotus |
| `postcard-train-stamp.webp` | 256×202 | 22.6 | Postage stamp with train scene |
| `vinyl-record.webp` | 256×190 | 11.4 | Vinyl record in sleeve |
| `trophy-gold.webp` | 248×256 | 21.8 | Gold trophy cup |
| `map-folded.webp` | 256×219 | 20.1 | Folded route map |
| `stamp-tool.webp` | 204×256 | 11.9 | Wooden rubber stamp |
| `star-gold.webp` | 256×249 | 13.2 | Gold star |
| `btn-speaker.webp` | 256×255 | 18.2 | Round gold speaker / listen button |
| `btn-close.webp` | 256×256 | 16.4 | Round gold close (X) button |
| `bulb-glow.webp` | 210×256 | 15.6 | Glowing light bulb (hint) |
| `magnifier.webp` | 250×256 | 12.7 | Magnifying glass |
| `anvil-forge.webp` | 256×221 | 14.3 | Anvil + hammer (forge/craft) |
| `globe.webp` | 186×256 | 19.5 | Desk globe |

## Coaches, locomotive, platform — source sheet 1798406230440.jpg

| File | Size | KB | Intended use |
|---|---|---|---|
| `coach-maroon.webp` | 512×251 | 20.7 | Passenger coach, maroon |
| `coach-teal.webp` | 512×250 | 21.7 | Passenger coach, teal |
| `coach-red.webp` | 512×251 | 22.8 | Passenger coach, red/cream |
| `coach-orange.webp` | 512×252 | 23.2 | Passenger coach, orange |
| `coach-blue-pantry.webp` | 512×308 | 27.3 | Pantry coach, blue, kettle on roof |
| `locomotive-brass.webp` | 512×302 | 39.7 | Brass steam locomotive |
| `platform-shelter.webp` | 512×262 | 28.5 | Station platform shelter |
| `signal-semaphore.webp` | 113×256 | 11.9 | Semaphore signal post |
| `track-segment.webp` | 512×89 | 23.8 | Rail track segment (tileable-ish) |
| `coupling.webp` | 141×57 | 3.8 | Coach coupling hook |

Total: 44 files, 696 KB.
