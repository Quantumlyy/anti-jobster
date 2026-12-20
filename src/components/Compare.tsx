import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useEffect, useRef, useState } from "react";
import { ArrowDownWideNarrow, Bookmark, BriefcaseBusiness, ChevronDown, Compass, Search, SlidersHorizontal, Undo2, X } from "lucide-react";
import type { Card, Match, Snapshot } from "@/lib/jobster";
import { useJobster } from "@/lib/useJobster";
import { Brief, Details, ResultRow, type CardActions } from "./Cards";
import { Empty } from "./Controls";
import { FilterDialog, filterCards, initialFilters } from "./Filters";

function keyOf(card: Card) {
  return `${card.job.id}-${card.candidate.id}`;
}

function sortCards(cards: Card[], sort: string) {
  switch (sort) {
    case "recent": return cards.sort((a, b) => b.job.postedAt.localeCompare(a.job.postedAt));
    case "salary": return cards.sort((a, b) => (b.job.salaryMax || b.job.salaryMin) - (a.job.salaryMax || a.job.salaryMin));
    case "name": return cards.sort((a, b) => a.candidate.name.localeCompare(b.candidate.name));
    case "budget": return cards.sort((a, b) => (a.candidate.salaryMin || Infinity) - (b.candidate.salaryMin || Infinity));
    default: return cards;
  }
}

type Props = {
  data: Snapshot;
  saved: boolean;
  navigate: (page: "Discover" | "Matches" | "Profile" | "Openings") => void;
  notify: (text: string) => void;
  onMatch: (match: Match) => void;
  menu: boolean;
};

const initialSelection = { pair: "", reading: false, expanded: false };

export function Compare({ data, saved, navigate, notify, onMatch, menu }: Props) {
  const { act, busy } = useJobster();
  const { me, openings, activeOpeningId } = data;
  const seeker = me.role === "seeker";
  const active = openings.filter(item => item.active);
  const [selection, setSelection] = useState(initialSelection);
  const [filters, setFilters] = useState(initialFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState("fit");
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const base = saved ? data.cards.filter(card => card.saved) : data.cards;
  const results = sortCards(filterCards(base, me.role, filters), sort);
  const index = Math.max(0, results.findIndex(card => keyOf(card) === selection.pair));
  const card = results[index];
  const currentKey = card ? keyOf(card) : "";
  const detailOpen = selection.reading && selection.pair === currentKey;
  const expanded = selection.expanded && selection.pair === currentKey;
  // A refresh can remove a pair. The shortlist can fall back, but an open brief cannot change targets.
  if (selection.pair && selection.pair !== currentKey) setSelection(initialSelection);
  const filterCount = Number(!!filters.location) + Number(!!filters.salary) + filters.modes.length + filters.types.length;
  const isFiltered = filterCount > 0 || !!filters.query;
  const noun = seeker ? "job" : "candidate";

  function select(item: Card) {
    setSelection({ pair: keyOf(item), reading: true, expanded: false });
    if (window.matchMedia("(max-width: 830px)").matches) {
      requestAnimationFrame(() => view.current?.querySelector<HTMLButtonElement>(".brief-back button")?.focus());
    }
  }

  function step(amount: number) {
    if (results[index + amount]) select(results[index + amount]);
  }

  function back() {
    setSelection({ ...selection, reading: false });
    requestAnimationFrame(() => list.current?.querySelector<HTMLButtonElement>(".selected .result-main")?.focus({ preventScroll: true }));
  }

  function resetSelection() {
    setSelection(initialSelection);
    list.current?.scrollTo(0, 0);
  }

  async function undo() {
    if (!data.canUndo) return;
    const result = await act({ type: "undo" });
    if (!result) return;
    const existing = new Set(data.cards.map(keyOf));
    const restored = result.data.cards.find(item => !existing.has(keyOf(item)));
    if (restored) {
      if (!filterCards([restored], me.role, filters).length) setFilters(initialFilters);
      setSelection(latest => latest === selection ? { ...latest, pair: keyOf(restored) } : latest);
    }
    notify("Decision undone");
  }

  const actions: CardActions = {
    busy,
    onSave: async item => {
      if (await act({ type: "save", card: item, saved: !item.saved })) {
        notify(item.saved ? "Removed from saved" : "Saved for later");
      }
    },
    onDecide: async (item, decision) => {
      const result = await act({ type: "decide", card: item, decision });
      if (!result) return;
      const next = results[index + 1] ?? results[index - 1];
      // Preserve a newer selection if the user has moved on during the request.
      setSelection(latest => {
        if (latest !== selection) return latest;
        return next ? { pair: keyOf(next), reading: latest.reading, expanded: false } : initialSelection;
      });
      if (result.match) onMatch(result.match);
      else notify(decision === "pass" ? "Passed" : "Interest sent");
    },
  };

  function expand() {
    setSelection({ ...selection, pair: currentKey, expanded: true });
  }

  useEffect(() => {
    if (window.matchMedia("(max-width: 830px)").matches) return;
    const selected = list.current?.querySelector<HTMLElement>(".selected");
    if (!selected || !list.current) return;
    const container = list.current.getBoundingClientRect();
    const row = selected.getBoundingClientRect();
    if (row.top < container.top) list.current.scrollTop += row.top - container.top;
    if (row.bottom > container.bottom) list.current.scrollTop += row.bottom - container.bottom;
  }, [currentKey, index]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || menu ||
        busy || document.querySelector("dialog[open], [role=dialog]") ||
        (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]"))) return;
      const small = window.matchMedia("(max-width: 830px)").matches;
      if (event.key === "/" && (!detailOpen || !small)) {
        event.preventDefault();
        search.current?.focus();
      }
      if (event.key === "z") void undo();
      if (event.key === "Escape" && small && detailOpen) back();
      if (!card || (small && !detailOpen)) return;
      if (event.key === "j") step(1);
      if (event.key === "k") step(-1);
      if (!["ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "ArrowUp") expand();
      else actions.onDecide(card, event.key === "ArrowLeft" ? "pass" : "interested");
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });

  const undoButton = data.canUndo && (
    <button className="row link undo" disabled={busy} onClick={undo} title="Undo last decision (Z)"><Undo2 />Undo</button>
  );
  const openingPicker = !seeker && !!active.length && (
    <div className="role-picker">
      <label>Active opening
        <select value={activeOpeningId ?? ""} disabled={busy} onChange={async event => {
          if (await act({ type: "selectOpening", id: event.target.value })) {
            setFilters(initialFilters);
            resetSelection();
          }
        }}>
          {active.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
        </select>
      </label>
      <button className="link" onClick={() => navigate("Openings")}>Manage</button>
    </div>
  );
  const title = saved ? `Saved ${noun}s` : `Discover ${noun}s`;
  return (
    <section ref={view} className={`workspace compare${detailOpen && card ? " reading" : ""}`}>
      <div className="page-heading">
        <h1>{title}</h1>
        <div className="toolbar">
          <label className="search-field">
            <Search />
            <Input ref={search} type="search" aria-label="Search" placeholder={seeker ? "Search roles, companies, skills" : "Search names, roles, skills"}
              value={filters.query} onChange={event => {
                setFilters({ ...filters, query: event.target.value });
                resetSelection();
              }} />
            {!filters.query && <kbd>/</kbd>}
          </label>
          <Button variant="outline" className="button filters" onClick={() => setFilterOpen(true)} aria-label="Filters">
            <SlidersHorizontal /><span>Filters</span>{filterCount > 0 && <b>{filterCount}</b>}
          </Button>
        </div>
      </div>
      {!data.demo && (seeker ? !me.headline : !me.company) && <div className="profile-note">
        {seeker ? "Add a headline to become visible to recruiters." : "Add a company to post your first opening."}
        <button className="link" onClick={() => navigate("Profile")}>Edit profile</button>
      </div>}
      {!card && openingPicker}
      {card ? (
        <div className="panes">
          <section className="shortlist">
            {openingPicker}
            <div className="list-heading">
              <span>{results.length} {results.length === 1 ? noun : `${noun}s`}</span>
              {isFiltered && <button className="row link clear" onClick={() => { setFilters(initialFilters); resetSelection(); }}>Clear<X /></button>}
              {undoButton}
              <label className="sort">
                <ArrowDownWideNarrow />
                <select aria-label="Sort by" value={sort} onChange={event => { setSort(event.target.value); resetSelection(); }}>
                  <option value="fit">Best match</option>
                  {seeker ? <>
                    <option value="recent">Newest first</option>
                    <option value="salary">Highest pay</option>
                  </> : <>
                    <option value="name">Name A–Z</option>
                    <option value="budget">Lowest pay</option>
                  </>}
                </select>
                <ChevronDown />
              </label>
            </div>
            <ul className="results" ref={list} aria-label={title}>
              {results.map((item, i) => <ResultRow key={keyOf(item)} card={item} role={me.role} selected={i === index}
                busy={busy} onSave={actions.onSave} onSelect={() => select(item)} />)}
            </ul>
          </section>
          <Brief key={currentKey} role={me.role} card={card} actions={{ ...actions, onExpand: expand, onUndo: data.canUndo ? undo : undefined }}
            navigation={{ index, count: results.length, step, onBack: back }} />
        </div>
      ) : (
        <div className="empty-layout">
          {isFiltered ?
            <Empty icon={Search} title="No results" text="Try a different location, role or skill.">
              <Button className="button primary" onClick={() => setFilters(initialFilters)}>Clear filters</Button>
            </Empty> :
            !seeker && !active.length ?
              <Empty icon={BriefcaseBusiness} title="Choose an opening" text="Create or activate an opening to see candidates.">
                <Button className="button primary" onClick={() => navigate("Openings")}>Manage openings</Button>
              </Empty> :
              saved ?
                <Empty icon={Bookmark} title="Nothing saved yet" text={`Bookmark a ${noun} in Discover to come back to it later.`}>
                  <Button className="button primary" onClick={() => navigate("Discover")}>Discover</Button>
                </Empty> :
                <Empty icon={Compass} title="You’re all caught up" text="Check back for new recommendations or visit your matches.">
                  <Button className="button primary" onClick={() => navigate("Matches")}>View matches</Button>
                </Empty>}
          {undoButton}
        </div>
      )}
      {filterOpen && <FilterDialog filters={filters} cards={base} role={me.role} onClose={() => setFilterOpen(false)}
        onApply={next => { setFilters(next); setFilterOpen(false); resetSelection(); }} />}
      {expanded && card && <Details card={card} role={me.role} onClose={() => setSelection({ ...selection, expanded: false })} actions={actions} />}
    </section>
  );
}
