import raw from "./data/cards.json";

export type Card = {
  id: string;
  title: string;
  definition: string;
  note?: string;
  category: string;
  subsystem: number;
  subsystemName: string;
  stage: number;
  source: string;
  bytes: number;
};

export type Stage = { number: number; name: string; goal: string };

export type Subsystem = { number: number; name: string; count: number };

type Raw = {
  title: string;
  subtitle: string;
  stages: Stage[];
  cards: Card[];
};

const data = raw as Raw;

export const encyclopediaTitle = data.title;
export const encyclopediaSubtitle = data.subtitle;
export const cards: Card[] = data.cards;
export const stages: Stage[] = data.stages;

export const subsystems: Subsystem[] = Array.from(
  cards.reduce((map, card) => {
    const entry = map.get(card.subsystem) ?? { number: card.subsystem, name: card.subsystemName, count: 0 };
    entry.count += 1;
    map.set(card.subsystem, entry);
    return map;
  }, new Map<number, Subsystem>()),
)
  .map(([, value]) => value)
  .sort((a, b) => a.number - b.number);

export const stageCounts: Record<number, number> = cards.reduce<Record<number, number>>((acc, card) => {
  acc[card.stage] = (acc[card.stage] ?? 0) + 1;
  return acc;
}, {});

export const imageFor = (card: Card) => `/cards/${card.id}.webp`;

export const stageName = (stage: number) => stages.find((s) => s.number === stage)?.name ?? "";

const norm = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export function matchesQuery(card: Card, query: string): boolean {
  const q = norm(query.trim());
  if (!q) return true;
  return (
    norm(card.title).includes(q) ||
    norm(card.definition).includes(q) ||
    norm(card.category).includes(q) ||
    norm(card.subsystemName).includes(q)
  );
}

export const pad2 = (value: number) => String(value).padStart(2, "0");
