import { Button } from "./ui/button";
import {
  ArrowLeft, ArrowRight, Banknote, Bookmark, BriefcaseBusiness, Building2,
  CalendarDays, Check, ChevronLeft, ChevronRight, Circle, ExternalLink,
  FileText, Heart, MapPin, Maximize2, Sparkles, Undo2, X,
} from "lucide-react";
import type { Card, Match, Role } from "@/lib/jobster";
import { CompanyMark, Motif, Portrait } from "./Identity";
import { Modal } from "./Controls";

const euro = new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function salary({ salaryMin: min, salaryMax: max }: Card["job"] | Card["candidate"], compact = false) {
  const amount = (value: number) => compact && value >= 1000 && value % 1000 === 0
    ? `€${value / 1000}k` : euro.format(value);
  if (!min && !max) return "Negotiable";
  if (!min) return `Up to ${amount(max)}`;
  if (!max) return `From ${amount(min)}`;
  return min === max ? amount(min) : `${amount(min)} – ${amount(max)}`;
}

export function labelFor(card: Card, role: Role) {
  return role === "seeker" ? card.recruiter.company : card.candidate.name;
}

export function Avatar({ card, role }: { card: Card; role: Role }) {
  return role === "seeker" ? <CompanyMark company={card.recruiter.company} />
    : <Portrait name={card.candidate.name} image={card.candidate.avatar} />;
}

export function Tags({ values }: { values: string[] }) {
  return <div className="tags">{values.map(value => <span key={value}>{value}</span>)}</div>;
}

type Save = { busy: boolean; onSave: (card: Card) => void };
export type CardActions = Save & {
  onDecide: (card: Card, decision: "pass" | "interested") => void;
  onExpand?: () => void;
  onUndo?: () => void;
};

function BookmarkButton({ card, busy, onSave }: Save & { card: Card }) {
  const label = card.saved ? "Remove from saved" : "Save for later";
  return (
    <button className="icon-button bookmark" aria-label={label} title={label} aria-pressed={card.saved}
      disabled={busy} onClick={() => onSave(card)}>
      <Bookmark fill={card.saved ? "currentColor" : "none"} />
    </button>
  );
}

export function ResultRow({ card, role, selected, onSelect, ...save }: Save & {
  card: Card; role: Role; selected: boolean; onSelect: () => void;
}) {
  const { job, candidate, recruiter, sharedSkills } = card;
  const seeker = role === "seeker";
  const subject = seeker ? job : candidate;
  const total = job.skills.length;
  return (
    <li className={`result${selected ? " selected" : ""}`}>
      <button type="button" className="result-main" aria-current={selected || undefined} onClick={onSelect}>
        <Avatar card={card} role={role} />
        <span className="result-summary">
          <strong>{seeker ? job.title : candidate.name}</strong>
          <span>{seeker ? recruiter.company : candidate.headline}<i />{subject.location || "Anywhere"}</span>
        </span>
        <span className="result-meta">
          <span>{salary(subject, true)}</span>
          <span>{seeker ? job.workMode : candidate.availability}</span>
          {!!total && <span className="fit-count"><Sparkles />{sharedSkills.length}/{total} skills</span>}
        </span>
      </button>
      <BookmarkButton card={card} {...save} />
    </li>
  );
}

function SkillFit({ card, role }: { card: Card; role: Role }) {
  const { job, sharedSkills } = card;
  if (!job.skills.length) return null;
  const missing = job.skills.filter(skill => !sharedSkills.includes(skill));
  const whose = role === "seeker" ? "your" : "the candidate’s";
  return (
    <section className="skill-fit">
      <div className="fit-heading">
        <h3><Sparkles />Skill match</h3>
        <span>{sharedSkills.length} of {job.skills.length}</span>
      </div>
      <div className="tags">
        {sharedSkills.map(skill => <span className="positive" key={skill}><Check />{skill}</span>)}
        {missing.map(skill => (
          <span className="missing" title={`Not listed on ${whose} profile`} key={skill}>
            <Circle />{skill}<span className="sr-only"> not listed on {whose} profile</span>
          </span>
        ))}
      </div>
    </section>
  );
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  return items.length > 0 && <section><h3>{title}</h3><ul>{items.map(item => <li key={item}>{item}</li>)}</ul></section>;
}

function CandidateBody({ candidate, job }: Card) {
  const cv = /^https:\/\//i.test(candidate.cvUrl) && candidate.cvUrl;
  const otherSkills = candidate.skills.filter(skill =>
    !job.skills.some(required => required.toLowerCase() === skill.toLowerCase()));
  return (
    <>
      {candidate.about && <section><h3>About {candidate.name.split(" ")[0]}</h3><p>{candidate.about}</p></section>}
      {candidate.experience && <section><h3>Experience</h3><p>{candidate.experience}</p></section>}
      {!!otherSkills.length && <section><h3>Other skills</h3><Tags values={otherSkills} /></section>}
      <BulletList title="Qualifications" items={candidate.qualifications} />
      <BulletList title="Achievements" items={candidate.achievements} />
      {candidate.goals && <section><h3>What’s next for me</h3><p>{candidate.goals}</p></section>}
      <section>
        <h3>Preferences</h3>
        <p>{[...candidate.workModes, ...candidate.jobTypes].join(" · ") || "Not specified"}</p>
      </section>
      {cv && <a href={cv} className="row link" target="_blank" rel="noreferrer"><FileText />Open CV<ExternalLink /></a>}
    </>
  );
}

function RoleBody({ job, recruiter }: Card) {
  return (
    <>
      <section><h3>About the role</h3><p>{job.description}</p></section>
      <BulletList title="What you’ll need" items={job.requirements} />
      <BulletList title="Benefits" items={job.benefits} />
      <section>
        <h3>Meet the recruiter</h3>
        <div className="summary-row">
          <Portrait name={recruiter.name} image={recruiter.avatar} />
          <div><strong>{recruiter.name}</strong><p>{recruiter.headline || recruiter.company}</p></div>
        </div>
        {recruiter.about && <p>{recruiter.about}</p>}
      </section>
    </>
  );
}

function BriefHeader({ card, role }: { card: Card; role: Role }) {
  const { job, candidate, recruiter } = card;
  const seeker = role === "seeker";
  const subject = seeker ? job : candidate;
  return (
    <header className="brief-header">
      <Motif company={recruiter.company} />
      <div className="company-line">
        <Avatar card={card} role={role} />
        <div>
          <strong>{labelFor(card, role)}</strong>
          {seeker ? (
            <p>{recruiter.industry}{recruiter.industry && <i />}Posted <time dateTime={job.postedAt}>
              {new Date(job.postedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
            </time></p>
          ) : <p>{candidate.level}<i />For {job.title}</p>}
        </div>
      </div>
      <h2>{seeker ? job.title : candidate.headline}</h2>
      <div className="facts">
        {subject.location && <span><MapPin />{subject.location}</span>}
        {seeker ? <>
          <span><Building2 />{job.workMode}</span>
          <span><BriefcaseBusiness />{job.jobType}</span>
        </> : <>
          {candidate.availability && <span><CalendarDays />{candidate.availability}</span>}
          {!!candidate.workModes.length && <span><Building2 />{candidate.workModes.join(" · ")}</span>}
        </>}
        <span className="pay"><Banknote />{salary(subject)}{!!(subject.salaryMin || subject.salaryMax) && <small>/ year</small>}</span>
      </div>
    </header>
  );
}

type Back = { onBack: () => void; step: (amount: number) => void; index: number; count: number };

export function Brief({ card, role, actions, navigation }: {
  card: Card; role: Role; actions?: CardActions; navigation?: Back;
}) {
  return (
    <article className="brief" aria-label={role === "seeker" ? "Job details" : "Candidate details"}>
      {navigation && <div className="brief-back">
        <button className="row" onClick={navigation.onBack}><ArrowLeft />Back to {role === "seeker" ? "jobs" : "candidates"}</button>
        <span>{navigation.index + 1} of {navigation.count}</span>
        <button className="icon-button" aria-label="Previous" disabled={!navigation.index} onClick={() => navigation.step(-1)}><ChevronLeft /></button>
        <button className="icon-button" aria-label="Next" disabled={navigation.index + 1 === navigation.count} onClick={() => navigation.step(1)}><ChevronRight /></button>
      </div>}
      <div className="brief-scroll" tabIndex={0}>
        <BriefHeader card={card} role={role} />
        <div className="brief-body">
          <SkillFit card={card} role={role} />
          {role === "seeker" ? <RoleBody {...card} /> : <CandidateBody {...card} />}
        </div>
      </div>
      {actions && <footer className="brief-actions">
        <BookmarkButton card={card} {...actions} />
        {actions.onUndo && <button className="icon-button mobile-undo" aria-label="Undo last decision" onClick={actions.onUndo}>
          <Undo2 />
        </button>}
        {actions.onExpand && (
          <button className="icon-button expand" title="Expand details (↑)" aria-label="Expand details" onClick={actions.onExpand}><Maximize2 /></button>
        )}
        <Button variant="outline" className="button pass" disabled={actions.busy} onClick={() => actions.onDecide(card, "pass")}>
          <X />Pass<kbd><ArrowLeft /></kbd>
        </Button>
        <Button className="button primary" disabled={actions.busy} onClick={() => actions.onDecide(card, "interested")}>
          <Heart />Interested<kbd><ArrowRight /></kbd>
        </Button>
      </footer>}
    </article>
  );
}

export function Details({ card, role, onClose, actions }: {
  card: Card; role: Role; onClose: () => void; actions?: CardActions;
}) {
  return (
    <Modal variant="details-dialog" title={role === "seeker" ? "Job details" : "Candidate details"} onClose={onClose}>
      <Brief card={card} role={role} actions={actions} />
    </Modal>
  );
}

export function MatchDialog({ match, onClose, onMessage }: {
  match: Match; onClose: () => void; onMessage: () => void;
}) {
  return (
    <Modal title="It’s a match!" variant="match-dialog" onClose={onClose}>
      <div className="match-pair">
        <Portrait image={match.candidate.avatar} name={match.candidate.name} />
        <CompanyMark company={match.recruiter.company} />
        <Sparkles />
      </div>
      <p><strong>{match.candidate.name}</strong> and <strong>{match.recruiter.name}</strong> are both interested in <strong>{match.job.title}</strong> at {match.recruiter.company}.</p>
      <Button className="button primary" onClick={onMessage}>Send a message<ArrowRight /></Button>
      <Button variant="outline" className="button" onClick={onClose}>Keep discovering</Button>
    </Modal>
  );
}
