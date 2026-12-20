"use client";

import "@fontsource-variable/manrope";
import {
  ArrowRightLeft, Bookmark, BriefcaseBusiness, ChevronDown, CircleAlert, CircleUserRound,
  Compass, LoaderCircle, LogIn, LogOut, MessagesSquare, RotateCcw, Settings, Snowflake, UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { Match, Snapshot } from "@/lib/jobster";
import { useJobster } from "@/lib/useJobster";
import { Details, MatchDialog } from "./Cards";
import { Compare } from "./Compare";
import { Empty, ErrorNotice, Modal, Switch } from "./Controls";
import { Brand, Portrait } from "./Identity";
import { Matches } from "./Matches";
import { Openings, ProfilePage } from "./Editors";
import { Appearance, useAppearance } from "./Appearance";
import { Button } from "./ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const pages = {
  Discover: Compass, Saved: Bookmark, Matches: MessagesSquare,
  Openings: BriefcaseBusiness, Profile: UserRound,
};
type Page = keyof typeof pages | "Settings";

function Workspace({ data }: { data: Snapshot }) {
  const api = useJobster();
  const { act, busy, signedIn, canSignIn } = api;
  const { me, matches } = data;
  const seeker = me.role === "seeker";
  const appearance = useAppearance(api.accountKey);
  const [page, setPage] = useState<Page>("Discover");
  const [menu, setMenu] = useState(false);
  const [reset, setReset] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const [details, setDetails] = useState<Match | null>(null);
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [notice, setNotice] = useState("");
  const unread = matches.filter(match => match.unread).length;
  const roleLabel = seeker ? "Job seeker" : "Recruiter";

  function navigate(destination: Page, matchId: string | null = null) {
    setMenu(false);
    setDetails(null);
    setNewMatch(null);
    setReset(false);
    setPage(destination);
    setCurrent(matchId);
    setNotice("");
    api.clearError();
    window.scrollTo(0, 0);
  }
  const discover = () => navigate("Discover");

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 2100);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const options = [
    { text: `Switch to ${seeker ? "recruiter" : "job seeker"}`, icon: ArrowRightLeft,
      action: () => void act({ type: "switchRole", role: seeker ? "recruiter" : "seeker" }) },
    ...(signedIn ? [
      { text: "Manage account", icon: CircleUserRound, action: api.manageAccount },
      { text: "Sign out", icon: LogOut, action: api.signOut },
    ] : []),
    ...(canSignIn && !signedIn ? [{ text: "Sign in", icon: LogIn, action: api.signIn }] : []),
    ...(data.demo ? [{ text: "Reset demo", icon: RotateCcw, action: () => setReset(true) }] : []),
  ];
  const availability = seeker && <Switch label="Open to work" checked={me.openToWork} disabled={busy}
    onChange={() => {
      if (!me.headline) navigate("Profile");
      else void act({ type: "profile", profile: { openToWork: !me.openToWork } });
    }} />;

  return (
    <div className="app" data-theme={appearance.winter ? "winter" : "standard"}>
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand-button" onClick={discover} aria-label="AntiJobster home"><Brand /></button>
          <nav className="nav" aria-label="Main navigation">
            {(Object.keys(pages) as (keyof typeof pages)[]).filter(name => name !== "Openings" || !seeker).map(name => {
              const Icon = pages[name];
              return <button key={name} aria-current={page === name ? "page" : undefined} onClick={() => navigate(name)}>
                <Icon />{name}
                {name === "Matches" && unread > 0 && <span className="badge">{unread}</span>}
              </button>;
            })}
          </nav>
          <div className="account-tools">
            {canSignIn && !signedIn && <Button className="sign-in" onClick={api.signIn}>Sign in</Button>}
            {availability}
            <Button variant="ghost" size="icon" aria-label="Settings" title="Settings"
              className="settings-button" onClick={() => navigate("Settings")}>
              {appearance.winter ? <Snowflake /> : <Settings />}
            </Button>
            <DropdownMenu open={menu} onOpenChange={setMenu}>
              <DropdownMenuTrigger className="account" aria-label={`Account menu, ${me.name}, ${roleLabel}`}>
                <Portrait name={me.name} image={me.avatar} /><ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={12} className="account-menu">
                <DropdownMenuLabel>{me.name}<small>{roleLabel}{data.demo && " · Demo"}</small></DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate("Settings")}><Settings />Settings</DropdownMenuItem>
                {options.map(({ text, icon: Icon, action }) =>
                  <DropdownMenuItem key={text} disabled={busy} onSelect={action}><Icon />{text}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main>
        {(page === "Discover" || page === "Saved") &&
          <Compare key={page} data={data} saved={page === "Saved"} menu={menu} navigate={navigate} notify={setNotice} onMatch={setNewMatch} />}
        {page === "Matches" && <Matches data={data} current={current} onSelect={setCurrent} onDetails={setDetails} onDiscover={discover} />}
        {page === "Profile" && <ProfilePage me={me} onSaved={() => setNotice("Profile saved")} />}
        {page === "Openings" && <Openings data={data} onDiscover={discover} onProfile={() => navigate("Profile")} />}
        {page === "Settings" && <section className="page narrow stack">
          <h1>Settings</h1>
          <Appearance {...appearance} />
          <div className="surface settings-panel">
            <div className="summary-row">
              <Portrait image={me.avatar} name={me.name} />
              <div><h2>{me.name}</h2><p className="subtle">{roleLabel}{data.demo && " · Demo"}</p></div>
            </div>
            {availability}
            <button onClick={() => navigate("Profile")}><UserRound />Edit profile and preferences</button>
            {options.map(({ text, icon: Icon, action }) =>
              <button key={text} disabled={busy} onClick={action}><Icon />{text}</button>)}
          </div>
        </section>}
      </main>
      {details && <Details card={details} role={me.role} onClose={() => setDetails(null)} />}
      {newMatch && <MatchDialog match={newMatch} onClose={() => setNewMatch(null)} onMessage={() => navigate("Matches", newMatch.id)} />}
      {reset && <Modal title="Reset demo?" onClose={() => setReset(false)}>
        <p className="dialog-body">Restore the sample jobs, profiles and conversations. Your changes in this demo will be lost.</p>
        <div className="dialog-actions">
          <Button variant="outline" onClick={() => setReset(false)}>Cancel</Button>
          <Button disabled={busy} onClick={async () => { if (await act({ type: "resetDemo" })) discover(); }}>Reset demo</Button>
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
        <Button variant="outline" className="button" disabled={busy} onClick={refresh}>Try again</Button>
        {signedIn && <button className="link" onClick={signOut}>Sign out</button>}
      </Empty> : <LoaderCircle aria-label="Loading" />}
    </main>
  );
}
