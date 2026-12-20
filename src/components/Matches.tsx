import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, MessageCircle, Send } from "lucide-react";
import type { Match, Role, Snapshot } from "@/lib/jobster";
import { useJobster } from "@/lib/useJobster";
import { Avatar, labelFor } from "./Cards";
import { Empty } from "./Controls";

function Conversation({ match, role, onBack, onDetails }: {
  match: Match; role: Role; onBack: () => void; onDetails: (match: Match) => void;
}) {
  const { busy, act, data } = useJobster();
  const [draft, setDraft] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const attemptedRead = useRef<string | null>(null);
  const other = role === "seeker" ? match.recruiter : match.candidate;
  const last = match.messages.at(-1);

  useEffect(() => {
    if (!match.unread) {
      attemptedRead.current = null;
      return;
    }
    // A failed read also clears busy; retry only for a different message.
    const receipt = last?.id ?? match.id;
    if (busy || attemptedRead.current === receipt) return;
    attemptedRead.current = receipt;
    void act({ type: "read", matchId: match.id });
  }, [act, busy, match.id, match.unread, last?.id]);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [last?.id]);

  return (
    <section className="conversation">
      <header>
        <button className="icon-button back-chat" aria-label="All matches" onClick={onBack}><ArrowLeft /></button>
        <button className="conversation-heading" onClick={() => onDetails(match)}>
          <Avatar card={match} role={role} />
          <div className="identity-copy">
            <strong>{other.name}{role === "seeker" && ` · ${other.company}`}</strong>
            <small>{match.job.title}</small>
          </div>
          <ChevronRight />
        </button>
      </header>
      <div className="messages" role="log" aria-label="Messages" ref={list}>
        <p>You matched on {new Date(match.matchedAt).toLocaleDateString("en-GB", { dateStyle: "medium" })}</p>
        {!last && <p>Say hello to {other.name.split(" ")[0]} to start the conversation.</p>}
        {match.messages.map(message => (
          <div key={message.id} className={message.senderId === data?.me.id ? "mine" : ""}>
            <p>{message.text}</p>
            <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
          </div>
        ))}
      </div>
      <form className="composer" onSubmit={async event => {
        event.preventDefault();
        const text = draft.trim();
        if (text && await act({ type: "message", matchId: match.id, text })) {
          setDraft(current => current === draft ? "" : current);
        }
      }}>
        <Input type="text" aria-label="Message" placeholder="Write a message…" value={draft}
          maxLength={2000} onChange={event => setDraft(event.target.value)} />
        <Button aria-label="Send message" disabled={busy || !draft.trim()} className="button primary"><Send /></Button>
      </form>
    </section>
  );
}

export function Matches({ data, current, onSelect, onDetails, onDiscover }: {
  data: Snapshot; current: string | null; onSelect: (id: string | null) => void;
  onDetails: (match: Match) => void; onDiscover: () => void;
}) {
  const { matches, me } = data;
  const selected = matches.find(match => current === match.id);
  if (!matches.length) {
    return <Empty icon={MessageCircle} title="No matches yet" text="When you’re both interested, your conversation will appear here.">
      <Button className="button primary" onClick={onDiscover}>Discover</Button>
    </Empty>;
  }
  return (
    <div className={`inbox workspace surface ${selected ? "chat-open" : ""}`}>
      <div className="threads">
        <h1>Matches</h1>
        {matches.map(match => (
          <button key={match.id} className="recent-item" aria-current={selected?.id === match.id || undefined}
            onClick={() => onSelect(match.id)}>
            <Avatar card={match} role={me.role} />
            <span className="identity-copy">
              <strong>{labelFor(match, me.role)}</strong>
              <small>{match.job.title}</small>
              {match.messages.length > 0 && <small>{match.messages.at(-1)?.text}</small>}
            </span>
            {match.unread && <span className="dot" aria-label="Unread" />}
          </button>
        ))}
      </div>
      {selected ? (
        <Conversation key={selected.id} match={selected} role={me.role} onBack={() => onSelect(null)} onDetails={onDetails} />
      ) : (
        <Empty icon={MessageCircle} title="Your conversations" text="Select a match to view your messages." />
      )}
    </div>
  );
}
