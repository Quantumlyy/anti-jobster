"use client";

import {
  ArrowRightLeft, Bookmark, BriefcaseBusiness, ChevronRight, ChevronsUpDown, CircleAlert,
  CircleUserRound, Compass, LoaderCircle, LogIn, LogOut, MessagesSquare, RotateCcw,
  Search, Settings, SlidersHorizontal, Undo2, UserRound, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Card, Match, Snapshot } from "@/lib/jobster";
import { useJobster } from "@/lib/useJobster";
import { Avatar, BookmarkButton, Details, DiscoveryCard, labelFor, MatchDialog, salary, type CardActions } from "./Cards";
import { Empty, ErrorNotice, Modal, Switch } from "./Controls";
import { FilterDialog, filterCards, initialFilters } from "./Filters";
import { Brand, Portrait } from "./Identity";
import { Matches } from "./Matches";
import { Openings, ProfilePage } from "./Editors";
import { Appearance, useAppearance } from "./Appearance";

const pages = {
  Discover: Compass, Matches: MessagesSquare, Saved: Bookmark,
  Openings: BriefcaseBusiness, Profile: UserRound, Settings,
};
type Page = keyof typeof pages;

function Saved({ data, actions, onDiscover }: { data: Snapshot; actions: CardActions; onDiscover: () => void }) {
  const saved = data.cards.filter(card => card.saved);
  const candidateView = data.me.role === "recruiter";
  return (
    <section className="page narrow stack">
      {!saved.length && <Empty icon={Bookmark} title="Nothing saved yet"
        text={`Bookmark ${candidateView ? "a candidate for this opening" : "a job"} in Discover to come back to it later.`}>
        <button className="button primary" onClick={onDiscover}>Discover</button>
      </Empty>}
      {saved.map(card => (
        <article key={`${card.job.id}-${card.candidate.id}`} className="surface list-row summary-row">
          <Avatar role={data.me.role} card={card} />
          <button className="saved-info" onClick={() => actions.onDetails(card)}>
            <strong>{candidateView ? card.candidate.name : card.job.title}</strong>
            <span>{candidateView ? card.candidate.headline : card.recruiter.company} · {salary(candidateView ? card.candidate : card.job)}</span>
          </button>
          <BookmarkButton {...actions} card={card} />
          <button className="icon-button" aria-label="View details" onClick={() => actions.onDetails(card)}><ChevronRight /></button>
        </article>
      ))}
    </section>
  );
}

function Workspace({ data }: { data: Snapshot }) {
  const api = useJobster();
  const { act, busy, signedIn, canSignIn } = api;
  const { me, matches, openings, activeOpeningId } = data;
  const seeker = me.role === "seeker";
  const appearance = useAppearance(api.accountKey);
  const [page, setPage] = useState<Page>("Discover");
  const [menu, setMenu] = useState(false);
  const [reset, setReset] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const [details, setDetails] = useState<Card | null>(null);
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [filters, setFilters] = useState(initialFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const filtered = filterCards(data.cards, me.role, filters);
  const card = filtered[0];
  const active = openings.filter(item => item.active);
  const filterCount = Number(!!filters.location) + Number(!!filters.salary) + filters.modes.length + filters.types.length;
  const isFiltered = filterCount > 0 || !!filters.query;
  const unread = matches.filter(match => match.unread).length;
  const detailCard = details && [...data.cards, ...matches].find(item =>
    item.candidate.id === details.candidate.id && item.job.id === details.job.id
  );
  const profileRequired = seeker ? !me.headline : !me.company;
  const dismiss = () => { setMenu(false); setDetails(null); setNewMatch(null); setFilterOpen(false); setReset(false); };

  function navigate(destination: Page, matchId: string | null = null) {
    dismiss();
    setPage(destination);
    setCurrent(matchId);
    setNotice("");
    api.clearError();
    window.scrollTo(0, 0);
  }
  const discover = () => navigate("Discover");

  async function undo() {
    if (data.canUndo && await act({ type: "undo" })) {
      setFilters(initialFilters);
      setNotice("Decision undone");
    }
  }

  const actions: CardActions = {
    role: me.role, busy,
    onDetails: setDetails,
    onSave: async selected => {
      if (await act({ type: "save", card: selected, saved: !selected.saved })) {
        setNotice(selected.saved ? "Removed from saved" : "Saved for later");
      }
    },
    onDecide: async (selected, decision) => {
      const result = await act({ type: "decide", card: selected, decision });
      if (!result) return;
      setDetails(null);
      if (result.match) setNewMatch(result.match);
      else setNotice(decision === "pass" ? "Passed" : "Interest sent");
    },
  };

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 2200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Element && !event.target.closest(".menu, .account-trigger")) setMenu(false);
    }
    function shortcut(event: KeyboardEvent) {
      if (event.key === "Escape") setMenu(false);
      if (event.repeat || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || menu ||
        page !== "Discover" || busy || document.querySelector("dialog[open]") ||
        (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]"))) return;
      if (event.key === "/") {
        event.preventDefault();
        if (search.current?.offsetWidth) search.current.focus();
        else setFilterOpen(true);
      }
      if (event.key === "z") void undo();
      if (!card || !["ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "ArrowUp") setDetails(card);
      else actions.onDecide(card, event.key === "ArrowLeft" ? "pass" : "interested");
    }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", shortcut);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", shortcut);
    };
  });

  const switchRole = <button disabled={busy} onClick={() => {
    setMenu(false);
    void act({ type: "switchRole", role: seeker ? "recruiter" : "seeker" });
  }}><ArrowRightLeft />Switch to {seeker ? "recruiter" : "job seeker"}</button>;
  const accountOptions = <>
    {signedIn && <>
      <button onClick={() => { setMenu(false); api.manageAccount(); }}><CircleUserRound />Manage account</button>
      <button onClick={api.signOut}><LogOut />Sign out</button>
    </>}
    {canSignIn && !signedIn && <button onClick={() => { setMenu(false); api.signIn(); }}><LogIn />Sign in</button>}
    {data.demo && <button onClick={() => { setMenu(false); setReset(true); }}><RotateCcw />Reset demo</button>}
  </>;
  const roleLabel = seeker ? "Job seeker" : "Recruiter";
  const account = <button className="account account-trigger" aria-expanded={menu}
    aria-label={`Account menu, ${me.name}, ${roleLabel}`} onClick={() => setMenu(!menu)}>
    <Portrait name={me.name} image={me.avatar} />
    <span className="identity-copy"><strong>{me.name}</strong><small>{roleLabel}</small></span>
    <ChevronsUpDown />
  </button>;
  const availability = seeker && <Switch label="Open to work" checked={me.openToWork} disabled={busy}
    onChange={() => {
      if (!me.headline) navigate("Profile");
      else { setMenu(false); void act({ type: "profile", profile: { openToWork: !me.openToWork } }); }
    }} />;
  const rolePicker = !seeker && !!active.length && (
    <div className="role-picker">
      <label>Active opening
        <select value={activeOpeningId ?? ""} disabled={busy} onChange={event => {
          void act({ type: "selectOpening", id: event.target.value });
          setFilters(initialFilters);
        }}>
          {active.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
        </select>
      </label>
      <button className="button" onClick={() => navigate("Openings")}>Manage</button>
    </div>
  );

  return (
    <div className="app" data-theme={appearance.winter ? "winter" : "standard"}>
      <aside className="sidebar">
        <Brand />
        <nav className="nav" aria-label="Main navigation">
          {(Object.keys(pages) as Page[]).filter(name => name !== "Openings" || !seeker).map(name => {
            const Icon = pages[name];
            return <button key={name} aria-current={page === name ? "page" : undefined} onClick={() => navigate(name)}>
              <Icon />{name}
              {name === "Matches" && unread > 0 && <span className="badge">{unread}</span>}
            </button>;
          })}
        </nav>
        <section className="recent">
          <h2>Recent matches</h2>
          {!matches.length && <p>Mutual matches will appear here.</p>}
          {matches.slice(0, 3).map(match => (
            <button key={match.id} className="recent-item" onClick={() => navigate("Matches", match.id)}>
              <Avatar card={match} role={me.role} />
              <span className="identity-copy">
                <strong>{labelFor(match, me.role)}</strong>
                <small>{match.job.title}</small>
              </span>
              {match.unread && <span className="dot" aria-label="Unread" />}
            </button>
          ))}
        </section>
        {account}
      </aside>
      <header className="topbar">
        <h1>{page}</h1>
        <div className="mobile"><Brand /></div>
        <div className="toolbar">
          {page === "Discover" && <>
            {data.canUndo && <button className="row link undo" disabled={busy} onClick={undo} title="Undo last decision (Z)" aria-label="Undo last decision"><Undo2 /><span>Undo</span></button>}
            {availability}
            <label className="search-field">
              <Search />
              <input ref={search} type="search" aria-label="Search" placeholder={seeker ? "Search jobs" : "Search candidates"}
                value={filters.query} onChange={event => setFilters({ ...filters, query: event.target.value })} />
            </label>
            <button className="button filters" onClick={() => setFilterOpen(true)} aria-label="Filters">
              <SlidersHorizontal /><span>Filters</span>{filterCount > 0 && <b>{filterCount}</b>}
            </button>
          </>}
          {canSignIn && !signedIn && <button className="button primary sign-in" onClick={api.signIn}>Sign in</button>}
          <div className="mobile">{account}</div>
        </div>
      </header>
      {menu && <div className="menu" aria-label="Account">
        <small>{me.name} · {roleLabel}{data.demo && " · Demo"}</small>
        {availability}
        {switchRole}
        <button onClick={() => navigate("Settings")}><Settings />Settings</button>
        {accountOptions}
      </div>}
      <main>
        {page === "Discover" && <div className="discover">
          <div className="column">
            {rolePicker}
            {isFiltered && <div className="filter-note">
              <span className="ellipsis">{filtered.length} {filtered.length === 1 ? "result" : "results"}{filters.query && ` for “${filters.query}”`}</span>
              <button className="row link" onClick={() => setFilters(initialFilters)}>Clear<X /></button>
            </div>}
            {!data.demo && profileRequired && <div className="filter-note">
              {seeker ? "Add a headline to become visible to recruiters." : "Add a company to post your first opening."}
              <button className="link" onClick={() => navigate("Profile")}>Edit profile</button>
            </div>}
            {card ? <DiscoveryCard card={card} more={filtered.length > 1} winter={appearance.winter} {...actions} /> :
              !seeker && !active.length ?
                <Empty icon={BriefcaseBusiness} title="Choose an opening" text="Create or activate an opening to see candidates.">
                  <button className="button primary" onClick={() => navigate("Openings")}>Manage openings</button>
                </Empty> :
                <Empty icon={Compass} title={isFiltered ? "No results for these filters" : "You’re all caught up"}
                  text={isFiltered ? "Try a different location, skill or work mode." : "Check back for new recommendations or visit your matches."}>
                  <button className="button primary" onClick={() => isFiltered ? setFilters(initialFilters) : navigate("Matches")}>
                    {isFiltered ? "Clear filters" : "View matches"}
                  </button>
                </Empty>}
          </div>
        </div>}
        {page === "Matches" && <Matches data={data} current={current} onSelect={setCurrent} onDetails={setDetails} onDiscover={discover} />}
        {page === "Saved" && <>{!seeker && <div className="saved-opening">{rolePicker}</div>}<Saved data={data} actions={actions} onDiscover={discover} /></>}
        {page === "Profile" && <ProfilePage me={me} onSaved={() => setNotice("Profile saved")} />}
        {page === "Openings" && <Openings data={data} onDiscover={discover} onProfile={() => navigate("Profile")} />}
        {page === "Settings" && <section className="page narrow stack">
          <Appearance {...appearance} />
          <div className="surface settings-panel">
            <div className="summary-row">
              <Portrait image={me.avatar} name={me.name} />
              <div><h2>{me.name}</h2><p className="subtle">{roleLabel}{data.demo && " · Demo"}</p></div>
            </div>
            {availability}
            <button onClick={() => navigate("Profile")}><UserRound />Edit profile and preferences</button>
            {switchRole}
            {accountOptions}
          </div>
        </section>}
      </main>
      {filterOpen && <FilterDialog filters={filters} cards={data.cards} role={me.role} onClose={dismiss}
        onApply={next => { setFilters(next); dismiss(); }} />}
      {detailCard && <Details {...actions} card={detailCard} matched={"id" in detailCard} onClose={dismiss} />}
      {newMatch && <MatchDialog match={newMatch} onClose={dismiss} onMessage={() => navigate("Matches", newMatch.id)} />}
      {reset && <Modal title="Reset demo?" onClose={dismiss}>
        <p className="dialog-body">Restore the sample jobs, profiles and conversations. Your changes in this demo will be lost.</p>
        <div className="dialog-actions">
          <button className="button" onClick={dismiss}>Cancel</button>
          <button className="button primary" disabled={busy} onClick={async () => {
            if (await act({ type: "resetDemo" })) { setFilters(initialFilters); discover(); }
          }}>Reset demo</button>
        </div>
      </Modal>}
      <ErrorNotice />
      {notice && <div className="notice" role="status">{notice}</div>}
    </div>
  );
}

export default function Jobster() {
  const { data, error, busy, refresh, signedIn, signOut } = useJobster();
  if (data) return <Workspace key={data.me.id} data={data} />;
  return (
    <main className="loading">
      <Brand />
      {error ? <Empty icon={CircleAlert} title="Couldn’t open AntiJobster" text={error}>
        <button className="button" disabled={busy} onClick={refresh}>Try again</button>
        {signedIn && <button className="link" onClick={signOut}>Sign out</button>}
      </Empty> : <LoaderCircle aria-label="Loading" />}
    </main>
  );
}
