# Ocean Visual Encyclopedia

A minimal, visual-first reference atlas of ocean phenomena for Three.js / WebGL work: **122 cards** across **14 subsystems**, also ordered as a **7-stage build sequence**.

Every card is an isometric 3D ocean diorama render, a title and a one-sentence definition. Click a card for the large image, the definition and its subsystem / build-stage context.

UI controls use [Phosphor Icons](https://phosphoricons.com) (`@phosphor-icons/react`, `weight="regular"`, `size={18}`): magnifier and clear in the search field, grid and stack for the view toggle, arrows and close in the lightbox, and play/pause on the four audio cards. Every icon button keeps an `aria-label`/`title` and `aria-pressed` so the controls stay legible to assistive tech and agents.

The four audio cards (`wave-ambience`, `underwater-bubbles-audio`, `breaking-surf-audio`, `storm-ambience`) play a synthesized ambience instead of opening the lightbox: `src/audio.ts` builds each one from filtered noise and scheduled tones in the Web Audio API, no audio files. One sound plays at a time; a second press fades it out cleanly.

## Content model

- `src/data/cards.json` — the source of truth: title, definition, category, subsystem, build stage, image id.
- `images-b64/*.webp.b64` — the 122 card images (640×400 WebP isometric dioramas) as base64 text, because binary uploads through the repository API corrupt binaries. `scripts/decode-images.mjs` decodes them into `public/cards/*.webp` before every dev server and build.
- `scripts/generate-public-data.mjs` — regenerates `public/data.json` and `public/llms.txt` from the card data on every build.
- `scripts/prerender.mjs` — renders the whole page to static HTML (`src/entry-server.tsx`) and injects it into `dist/index.html`, so a plain `curl` already returns the full `<main>` / `<section>` / `<article>` tree; the browser hydrates it.

## Machine-readable endpoints

- `/data.json` — every card (id, title, definition, category, subsystem, build stage, image URL) plus both groupings.
- `/llms.txt` — a Markdown index of the 14 subsystems, the 7 build stages and every card.
- `/cards/<id>.webp` — the photograph for a card id.

The page itself is semantic: `<main>`, one `<section>` per subsystem (`data-subsystem`, `data-subsystem-name`) or build stage (`data-stage`, `data-stage-name`), and one `<article class="card">` per card (`data-card-id`, `data-subsystem`, `data-category`, `data-stage`).

## Deep links

| URL | Shows |
| --- | --- |
| `/?view=subsystems` | all cards grouped by subsystem (default) |
| `/?subsystem=5` | one subsystem |
| `/?view=build-order` | all cards grouped by build stage |
| `/?stage=2` | one build stage |
| `/?q=caustics` | search across titles, definitions, categories and subsystem names |

Parameters combine, e.g. `/?view=build-order&stage=4&q=foam`.

## Development

```bash
npm install
npm run dev      # decodes images, serves on http://localhost:5173
npm run build    # decodes images, regenerates public data, type-checks, builds and pre-renders to dist/
```
