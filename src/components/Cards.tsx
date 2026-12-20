import Image from "next/image";
import {
  ArrowLeft, ArrowRight, ArrowUp, Banknote, Bookmark, BriefcaseBusiness, Building2,
  CalendarDays, Check, ChevronRight, CircleCheck, Clock3, ExternalLink, FileText,
  MapPin, Snowflake, Sparkles, X,
} from "lucide-react";
import type { Card, Match, Role } from "@/lib/jobster";
import { CompanyMark, Portrait } from "./Identity";
import { Modal } from "./Controls";

const euro = new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function salary({ salaryMin: min, salaryMax: max }: Card["job"] | Card["candidate"]) {
  if (!min && !max) return "Negotiable";
  if (!min) return `Up to ${euro.format(max)}`;
  if (!max) return `From ${euro.format(min)}`;
  return min === max ? euro.format(min) : `${euro.format(min)} – ${euro.format(max)}`;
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

function Facts({ card, role }: { card: Card; role: Role }) {
  const { job, candidate } = card;
  const jobView = role === "seeker";
  const subject = jobView ? job : candidate;
  return (
    <div className="facts">
      <div>
        {subject.location && <span><MapPin />{subject.location}</span>}
        {jobView ? <>
          <span><Building2 />{job.workMode}</span>
          <span><BriefcaseBusiness />{job.jobType}</span>
        </> : <>
          {candidate.availability && <span><CalendarDays />{candidate.availability}</span>}
          {candidate.workModes.length > 0 && <span><Building2 />{candidate.workModes.join(" · ")}</span>}
        </>}
      </div>
      <span className="pay"><Banknote />{salary(subject)}{!!(subject.salaryMin || subject.salaryMax) && " / year"}</span>
    </div>
  );
}

export type CardActions = {
  role: Role;
  busy: boolean;
  onSave: (card: Card) => void;
  onDetails: (card: Card) => void;
  onDecide: (card: Card, decision: "pass" | "interested") => void;
};

export function BookmarkButton({ card, busy, onSave }: Pick<CardActions, "onSave" | "busy"> & { card: Card }) {
  return (
    <button className="icon-button bookmark" aria-label={card.saved ? "Remove from saved" : "Save for later"}
      title={card.saved ? "Remove from saved" : "Save for later"} aria-pressed={card.saved}
      disabled={busy} onClick={() => onSave(card)}>
      <Bookmark fill={card.saved ? "currentColor" : "none"} />
    </button>
  );
}

function Decisions({ card, busy, onDetails, onDecide, inDialog }: CardActions & { card: Card; inDialog?: boolean }) {
  return (
    <div className="decisions">
      <button className="button pass" disabled={busy} onClick={() => onDecide(card, "pass")}><X />Pass</button>
      {!inDialog && <button className="button details" onClick={() => onDetails(card)}><FileText />Details</button>}
      <button className="button primary" disabled={busy} onClick={() => onDecide(card, "interested")}><Check />Interested</button>
      {!inDialog && <div className="keys" aria-hidden="true">
        <kbd><ArrowLeft /></kbd><kbd><ArrowUp /></kbd><kbd><ArrowRight /></kbd>
      </div>}
    </div>
  );
}

function skillLabel(card: Card) {
  const count = card.job.skills.length;
  return count ? `${card.sharedSkills.length} of ${count} ${count === 1 ? "skill" : "skills"} match` : "View requirements";
}

export function DiscoveryCard(props: CardActions & { card: Card; more: boolean; winter: boolean }) {
  const { role, card, onDetails, more } = props;
  const { job, candidate, recruiter } = card;
  const jobView = role === "seeker";
  const skills = jobView ? job.skills : candidate.skills;
  const description = jobView ? job.description : candidate.about;
  return (
    <>
      <div className={`deck ${more ? "stacked" : ""}`}>
        <article className="listing" key={`${job.id}-${candidate.id}`} aria-live="polite">
          <div className="cover">
            <Image src={props.winter ? "/art/winter.webp" : job.cover || "/art/hero.webp"} alt="" fill unoptimized loading="eager" />
            <BookmarkButton {...props} />
          </div>
          <div className="listing-body">
            <div className="listing-byline">
              <Avatar card={card} role={role} />
              <div className="identity-copy">
                <strong>{labelFor(card, role)}</strong>
                <small>{jobView ? recruiter.industry : candidate.level}</small>
              </div>
              {jobView && <button className="recruiter" aria-label={`Meet ${recruiter.name}`} title={`Recruiter: ${recruiter.name}`} onClick={() => onDetails(card)}>
                <Portrait name={recruiter.name} image={recruiter.avatar} />
              </button>}
            </div>
            <h2>{jobView ? job.title : candidate.headline}</h2>
            <Facts card={card} role={role} />
            {description && <div className="summary">
              <h3>{jobView ? "About the role" : "About me"}</h3>
              <p>{description}</p>
            </div>}
            {skills.length > 0 && <Tags values={skills.length > 5 ? [...skills.slice(0, 5), `+${skills.length - 5}`] : skills} />}
          </div>
          <button className="listing-foot" onClick={() => onDetails(card)}>
            <span className="row">{props.winter ? <Snowflake /> : <Sparkles />}{skillLabel(card)}<ChevronRight /></span>
            <small>{jobView ? `Posted ${new Date(job.postedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "View profile"}</small>
          </button>
        </article>
      </div>
      <Decisions {...props} />
    </>
  );
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  return items.length > 0 && <section><h3>{title}</h3><ul>{items.map(item => <li key={item}>{item}</li>)}</ul></section>;
}

export function Details(props: CardActions & { card: Card; onClose: () => void; matched?: boolean }) {
  const { card, role, onClose, matched } = props;
  const { job, candidate, recruiter, sharedSkills } = card;
  const jobView = role === "seeker";
  const missing = job.skills.filter(skill => !sharedSkills.some(s => s.toLowerCase() === skill.toLowerCase()));
  const cv = /^https:\/\//i.test(candidate.cvUrl) && candidate.cvUrl;
  return (
    <Modal variant="details-dialog" title={jobView ? "Job details" : "Candidate details"} onClose={onClose}>
      <div className="dialog-body stack">
        <div className="summary-row">
          <Avatar role={role} card={card} />
          <div>
            <h2>{jobView ? job.title : candidate.name}</h2>
            <p>{jobView ? recruiter.company : candidate.headline}</p>
          </div>
          {!matched && <BookmarkButton {...props} />}
        </div>
        <Facts card={card} role={role} />
        <div className="skill-breakdown">
          <strong className="row"><Sparkles />{skillLabel(card)}</strong>
          {!jobView && <p>For {job.title}</p>}
          {sharedSkills.length > 0 && <div className="tags">{sharedSkills.map(skill => <span key={skill}><CircleCheck />{skill}</span>)}</div>}
          {missing.length > 0 && <p>Not listed on {jobView ? "your" : "the candidate’s"} profile: {missing.join(", ")}</p>}
        </div>
        {jobView ? <>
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
          <small className="row subtle"><Clock3 />Posted {new Date(job.postedAt).toLocaleDateString("en-GB", { dateStyle: "long" })}</small>
        </> : <>
          {candidate.about && <section><h3>About me</h3><p>{candidate.about}</p></section>}
          <Tags values={candidate.skills} />
          {candidate.experience && <section><h3>Experience</h3><p>{candidate.experience}</p></section>}
          <BulletList title="Qualifications" items={candidate.qualifications} />
          <BulletList title="Achievements" items={candidate.achievements} />
          {candidate.goals && <section><h3>What’s next for me</h3><p>{candidate.goals}</p></section>}
          <section><h3>Preferences</h3><p>{[...candidate.workModes, ...candidate.jobTypes].join(" · ")}</p></section>
          {cv && <a href={cv} className="row link" target="_blank" rel="noreferrer"><FileText />Open CV<ExternalLink /></a>}
        </>}
      </div>
      {!matched && <div className="dialog-actions"><Decisions {...props} inDialog /></div>}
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
      <button className="button primary" onClick={onMessage}>Send a message<ArrowRight /></button>
      <button className="button" onClick={onClose}>Keep discovering</button>
    </Modal>
  );
}
