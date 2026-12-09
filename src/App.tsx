import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CardTile } from "./components/CardTile";
import { Lightbox } from "./components/Lightbox";
import { cards, encyclopediaTitle, matchesQuery, pad2, stages, subsystems, type Card } from "./data";

type View = "subsystems" | "build-order";
type Filter = number | "all";

type Group = {
  key: string;
  number: string;
  name: string;
  goal?: string;
  cards: Card[];
  attrs: Record<string, string>;
};

function readUrl(): { view: View; subsystem: Filter; stage: Filter; query: string } {
  if (typeof window === "undefined") return { view: "subsystems", subsystem: "all", stage: "all", query: "" };
  const params = new URLSearchParams(window.location.search);
  const view: View = params.get("view") === "build-order" ? "build-order" : "subsystems";
  const sub = Number(params.get("subsystem"));
  const st = Number(params.get("stage"));
  return {
    view,
    subsystem: subsystems.some((s) => s.number === sub) ? sub : "all",
    stage: stages.some((s) => s.number === st) ? st : "all",
    query: params.get("q") ?? "",
  };
}

export default function App() {
  // The page is pre-rendered with the default state, so the first client render must match it;
  // the URL is applied right after hydration to keep deep links working without a mismatch.
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>("subsystems");
  const [subsystem, setSubsystem] = useState<Filter>("all");
  const [stage, setStage] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const pillsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const next = readUrl();
    setView(next.view);
    setSubsystem(next.subsystem);
    setStage(next.stage);
    setQuery(next.query);
    setReady(true);
  }, []);

  // keep the address bar in step with the visible state so any view can be deep-linked
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const set = (key: string, value: string | null) => {
      if (value === null) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    };
    set("view", view === "build-order" ? "build-order" : null);
    set("subsystem", view === "subsystems" && subsystem !== "all" ? String(subsystem) : null);
    set("stage", view === "build-order" && stage !== "all" ? String(stage) : null);
    set("q", query.trim() || null);
    window.history.replaceState(null, "", url);
  }, [ready, view, subsystem, stage, query]);

  useEffect(() => {
    const onPop = () => {
      const next = readUrl();
      setView(next.view);
      setSubsystem(next.subsystem);
      setStage(next.stage);
      setQuery(next.query);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = useMemo(
    () =>
      cards.filter((card) => {
        if (!matchesQuery(card, query)) return false;
        if (view === "subsystems") return subsystem === "all" || card.subsystem === subsystem;
        return stage === "all" || card.stage === stage;
      }),
    [query, subsystem, stage, view],
  );

  const groups = useMemo<Group[]>(() => {
    if (view === "subsystems") {
      return subsystems
        .map((entry) => ({
          key: `s-${entry.number}`,
          number: pad2(entry.number),
          name: entry.name,
          cards: visible.filter((card) => card.subsystem === entry.number),
          attrs: { id: `subsystem-${entry.number}`, "data-subsystem": String(entry.number), "data-subsystem-name": entry.name },
        }))
        .filter((group) => group.cards.length > 0);
    }
    return stages
      .map((entry) => ({
        key: `b-${entry.number}`,
        number: pad2(entry.number),
        name: entry.name,
        goal: entry.goal,
        cards: visible.filter((card) => card.stage === entry.number),
        attrs: { id: `stage-${entry.number}`, "data-stage": String(entry.number), "data-stage-name": entry.name },
      }))
      .filter((group) => group.cards.length > 0);
  }, [visible, view]);

  useEffect(() => {
    const filter: Filter = view === "subsystems" ? subsystem : stage;
    if (filter === "all") return;
    const active = pillsRef.current?.querySelector<HTMLElement>(".pill.is-active");
    active?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [subsystem, stage, view]);

  const switchView = useCallback((next: View) => {
    setView(next);
    setQuery("");
    setSubsystem("all");
    setStage("all");
  }, []);

  const closeLightbox = useCallback(() => setOpenIndex(null), []);
  const prevCard = useCallback(
    () => setOpenIndex((index) => (index === null ? index : (index - 1 + visible.length) % visible.length)),
    [visible.length],
  );
  const nextCard = useCallback(
    () => setOpenIndex((index) => (index === null ? index : (index + 1) % visible.length)),
    [visible.length],
  );
  const openCard = useCallback(
    (card: Card) => {
      const index = visible.findIndex((entry) => entry.id === card.id);
      if (index >= 0) setOpenIndex(index);
    },
    [visible],
  );

  const activeCard = openIndex === null ? null : visible[openIndex] ?? null;
  const filter: Filter = view === "subsystems" ? subsystem : stage;


  return (
    <div className="app">
      <header className="header">
        <div className="container header-row">
          <h1 className="brand">{encyclopediaTitle}</h1>
          <div className="search">
            <svg className="search-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.4" />
              <path d="M15.8 15.8 21 21" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              aria-label="Search cards"
              spellCheck={false}
            />
            {query && (
              <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 7l10 10M17 7 7 17" />
                </svg>
              </button>
            )}
          </div>
          <div className="switch" role="tablist" aria-label="View">
            <button
              type="button"
              role="tab"
              aria-selected={view === "subsystems"}
              className={view === "subsystems" ? "is-active" : ""}
              onClick={() => switchView("subsystems")}
            >
              Subsystems
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "build-order"}
              className={view === "build-order" ? "is-active" : ""}
              onClick={() => switchView("build-order")}
            >
              Build Order
            </button>
          </div>
        </div>
        <nav className="container pills" ref={pillsRef} aria-label={view === "subsystems" ? "Subsystems" : "Build order stages"}>
          <button
            type="button"
            className={`pill ${filter === "all" ? "is-active" : ""}`}
            onClick={() => (view === "subsystems" ? setSubsystem("all") : setStage("all"))}
          >
            All
          </button>
          {view === "subsystems"
            ? subsystems.map((entry) => (
                <button
                  key={entry.number}
                  type="button"
                  className={`pill ${subsystem === entry.number ? "is-active" : ""}`}
                  onClick={() => setSubsystem(entry.number)}
                >
                  {entry.name}
                </button>
              ))
            : stages.map((entry) => (
                <button
                  key={entry.number}
                  type="button"
                  className={`pill ${stage === entry.number ? "is-active" : ""}`}
                  onClick={() => setStage(entry.number)}
                >
                  {entry.name}
                </button>
              ))}
        </nav>
      </header>

      <main className="container main">
        {visible.length === 0 && (
          <p className="empty">
            No cards match “{query}”.{" "}
            <button
              type="button"
              className="empty-reset"
              onClick={() => {
                setQuery("");
                setSubsystem("all");
                setStage("all");
              }}
            >
              Clear
            </button>
          </p>
        )}

        {groups.map((group) => (
          <section className="group" key={group.key} {...group.attrs}>
            <div className="group-head">
              <span className="group-num">{group.number}</span>
              <h2>{group.name}</h2>
            </div>
            {group.goal && <p className="group-goal">{group.goal}</p>}
            <div className="grid">
              {group.cards.map((card) => (
                <CardTile key={card.id} card={card} onOpen={openCard} />
              ))}
            </div>
          </section>
        ))}
      </main>

      {activeCard && openIndex !== null && (
        <Lightbox card={activeCard} onClose={closeLightbox} onPrev={prevCard} onNext={nextCard} />
      )}
    </div>
  );
}
