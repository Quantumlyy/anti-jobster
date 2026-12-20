import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useState } from "react";
import { Search } from "lucide-react";
import { jobTypes, workModes, type Card, type Role } from "@/lib/jobster";
import { Modal } from "./Controls";

export interface Filters {
  query: string;
  location: string;
  salary: string;
  modes: string[];
  types: string[];
}

export const initialFilters: Filters = { query: "", location: "", salary: "", modes: [], types: [] };

export function filterCards(cards: Card[], role: Role, filters: Filters) {
  const seeker = role === "seeker";
  const terms = filters.query.trim().toLowerCase().split(/\s+/);
  const location = filters.location.toLowerCase().trim();
  const accepts = (values: string[], filter: string[]) =>
    !filter.length || values.some(value => filter.includes(value));
  return cards.filter(({ job, recruiter, candidate }) => {
    const subject = seeker ? job : candidate;
    if (!subject.location.toLowerCase().includes(location)) return false;
    if (!accepts(seeker ? [job.workMode] : candidate.workModes, filters.modes)) return false;
    if (!accepts(seeker ? [job.jobType] : candidate.jobTypes, filters.types)) return false;
    if (filters.salary && (seeker ? (job.salaryMax || job.salaryMin) < Number(filters.salary) : candidate.salaryMin > Number(filters.salary))) return false;
    const fields = seeker
      ? [job.title, recruiter.company, recruiter.industry, job.description, job.workMode, job.jobType]
      : [candidate.name, candidate.headline, candidate.about, candidate.level, ...candidate.workModes];
    const searchable = [subject.location, ...subject.skills, ...fields].join(" ").toLowerCase();
    return terms.every(term => searchable.includes(term));
  });
}

export function Choices<T extends string>({ label, values, selected, onChange }: {
  label: string;
  values: readonly T[];
  selected: T[];
  onChange: (value: T[]) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="choices">
        {values.map(value => (
          <button key={value} type="button" aria-pressed={selected.includes(value)} onClick={() =>
            onChange(selected.includes(value) ? selected.filter(item => item !== value) : [...selected, value])
          }>{value}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function FilterDialog({ role, cards, filters, onApply, onClose }: {
  role: Role; cards: Card[]; filters: Filters; onApply: (filters: Filters) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState(filters);
  const total = filterCards(cards, role, draft).length;
  return (
    <Modal title="Search and filters" onClose={onClose}>
      <form onSubmit={event => { event.preventDefault(); onApply(draft); }}>
        <div className="dialog-body stack">
          <label>Search
            <span className="search-field"><Search />
              <Input type="search" placeholder={role === "seeker" ? "Job title, company or skill" : "Name, job title or skill"}
                value={draft.query} onChange={event => setDraft({ ...draft, query: event.target.value })} />
            </span>
          </label>
          <label>Location
            <Input placeholder="City or country" value={draft.location}
              onChange={event => setDraft({ ...draft, location: event.target.value })} />
          </label>
          <Choices label="Work mode" values={workModes} selected={draft.modes}
            onChange={modes => setDraft({ ...draft, modes })} />
          <Choices label="Employment type" values={jobTypes} selected={draft.types}
            onChange={types => setDraft({ ...draft, types })} />
          <label>{role === "seeker" ? "Minimum salary" : "Maximum budget"} (€/year)
            <Input type="number" min="0" max="99999999" placeholder="Any" value={draft.salary}
              onChange={event => setDraft({ ...draft, salary: event.target.value })} />
          </label>
        </div>
        <div className="dialog-actions">
          <button type="button" className="link" onClick={() => setDraft(initialFilters)}>Reset all</button>
          <Button className="button primary">Show {total} {total === 1 ? "result" : "results"}</Button>
        </div>
      </form>
    </Modal>
  );
}
