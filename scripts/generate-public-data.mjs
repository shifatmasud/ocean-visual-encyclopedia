// Emits public/data.json and public/llms.txt from the card data so agents get a clean,
// structured copy of the encyclopedia without scraping the page.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const data = JSON.parse(readFileSync(join(root, "src", "data", "cards.json"), "utf8"));
const publicDir = join(root, "public");
mkdirSync(publicDir, { recursive: true });

const stageName = (n) => data.stages.find((s) => s.number === n)?.name ?? "";
const pad2 = (n) => String(n).padStart(2, "0");

const subsystems = [];
for (const card of data.cards) {
  let entry = subsystems.find((s) => s.number === card.subsystem);
  if (!entry) {
    entry = { number: card.subsystem, name: card.subsystemName, cards: [] };
    subsystems.push(entry);
  }
  entry.cards.push(card.id);
}
subsystems.sort((a, b) => a.number - b.number);

const cardRecord = (card) => ({
  id: card.id,
  title: card.title,
  definition: card.definition,
  category: card.category,
  subsystem: card.subsystem,
  subsystemName: card.subsystemName,
  stage: card.stage,
  stageName: stageName(card.stage),
  image: `/cards/${card.id}.webp`,
  detailUrl: `/?view=subsystems&subsystem=${card.subsystem}&q=${encodeURIComponent(card.title)}`,
});

const payload = {
  title: data.title,
  description:
    "Visual reference atlas of ocean phenomena, lighting, dynamics and rendering techniques for Three.js / WebGL, organized by subsystem and by suggested build order.",
  counts: { cards: data.cards.length, subsystems: subsystems.length, buildStages: data.stages.length },
  endpoints: {
    page: "/",
    llms: "/llms.txt",
    data: "/data.json",
  },
  urlParameters: {
    view: 'subsystems | build-order (default: subsystems)',
    subsystem: "subsystem number 1-14, filters the subsystems view",
    stage: "build stage number 1-7, filters the build-order view",
    q: "free-text search over title, definition, category and subsystem name",
  },
  buildStages: data.stages.map((stage) => ({
    stage: stage.number,
    name: stage.name,
    goal: stage.goal,
    cards: data.cards.filter((card) => card.stage === stage.number).map((card) => card.id),
  })),
  subsystems: subsystems.map((entry) => ({
    number: entry.number,
    name: entry.name,
    cardCount: entry.cards.length,
    cards: entry.cards,
    url: `/?view=subsystems&subsystem=${entry.number}`,
  })),
  cards: data.cards.map(cardRecord),
};

writeFileSync(join(publicDir, "data.json"), JSON.stringify(payload, null, 2) + "\n");

const lines = [];
lines.push("# Ocean Visual Encyclopedia", "");
lines.push(
  "> Visual reference atlas of real-world ocean phenomena for Three.js / WebGL work: " +
    `${data.cards.length} cards across ${subsystems.length} subsystems, ordered by a ${data.stages.length}-stage build sequence.`,
  "",
);
lines.push("## Machine-readable data", "");
lines.push(`- ${payload.endpoints.data} — every card (id, title, definition, category, subsystem, build stage, image URL) plus both groupings.`);
lines.push("- /cards/<id>.webp — card photograph, 640×400, one per card id.");
lines.push("- The HTML page carries the same structure: <main>, one <section> per subsystem (`data-subsystem`) or build stage (`data-stage`), and one <article> per card (`data-card-id`, `data-subsystem`, `data-category`, `data-stage`).");
lines.push("");
lines.push("## URL parameters", "");
lines.push("- `?view=subsystems` (default) — grouped by the 14 subsystems.");
lines.push("- `?view=build-order` — grouped by the 7-step build sequence.");
lines.push("- `?subsystem=1..14` — filter the subsystems view to one subsystem.");
lines.push("- `?stage=1..7` — filter the build-order view to one stage.");
lines.push("- `?q=<text>` — search titles, definitions, categories and subsystem names.");
lines.push("");
lines.push("## Build order", "");
for (const stage of payload.buildStages) {
  lines.push(`${stage.stage}. **${stage.name}** — ${stage.goal} (${stage.cards.length} cards)`);
}
lines.push("");
for (const subsystem of payload.subsystems.slice().sort((a, b) => a.number - b.number)) {
  const entry = data.cards.filter((card) => card.subsystem === subsystem.number);
  lines.push(`## ${subsystem.number}. ${subsystem.name}`, "");
  for (const card of entry) {
    lines.push(
      `- **${card.title}** (${card.category}; build stage ${pad2(card.stage)} ${stageName(card.stage)}): ${card.definition}`,
    );
  }
  lines.push("");
}

writeFileSync(join(publicDir, "llms.txt"), lines.join("\n"));
console.log(`[public] data.json (${payload.cards.length} cards) and llms.txt written`);
