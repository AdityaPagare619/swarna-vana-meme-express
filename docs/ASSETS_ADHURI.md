# Adhuri Baat — Image Assets

Generated 2026-12-27 via the media image tool for the new Adhuri Baat
features and onboarding. Shared art direction for every asset: flat 2D
illustration, Indian train setting, archival palette only (cream paper,
slate, steel blue, brass, vermilion), and no text, letters, or numbers in
the image. All four are 1920×1280 JPEGs and were visually checked after
generation (palette holds, no readable text; Nani's sari carries decorative
pattern marks only).

| Path | Purpose | Prompt summary |
| --- | --- | --- |
| `public/images/adhuri/onboarding-hero.jpg` | Onboarding hero / first-run welcome visual | Vintage Indian passenger train at a small station at dawn, passengers waving from open doorways, luggage and a chai stall on the platform, hopeful beginning-of-journey mood. |
| `public/images/adhuri/adhuri-baat-nani-voicemail.jpg` | Adhuri Baat voicemail feature (Nani) | Elderly grandmother in a vermilion sari by a train window holding an old telephone receiver, sound-wave ribbons curling from the phone across the passing landscape, nostalgic unfinished-conversation mood. |
| `public/images/adhuri/diary-page.jpg` | Diary page feature background / empty state | Open travel diary with blank cream pages on a train berth, brass fountain pen, pressed marigold, blank ticket stub, small train-and-hills doodles in the margins. |
| `public/images/adhuri/relay-envelope.jpg` | Relay envelope feature | Sealed cream envelope with a vermilion wax seal passed hand to hand between passengers across a vintage train compartment aisle, message travelling person to person. |

Notes:

- Served paths (Next.js `public/`): `/images/adhuri/onboarding-hero.jpg`,
  `/images/adhuri/adhuri-baat-nani-voicemail.jpg`,
  `/images/adhuri/diary-page.jpg`, `/images/adhuri/relay-envelope.jpg`.
- Each image has a cream paper border baked in; crop or mask in CSS if a
  full-bleed treatment is needed.
- Diary pages are intentionally blank so UI text can be overlaid.
