import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { useState, type FormEvent } from "react";
import { BriefcaseBusiness, Check, MapPin, Pencil, Plus } from "lucide-react";
import { jobTypes, levels, workModes, type Opening, type OpeningInput, type Profile, type Snapshot } from "@/lib/jobster";
import { useJobster } from "@/lib/useJobster";
import { Empty, Modal, Switch } from "./Controls";
import { CompanyMark, Motif, Portrait } from "./Identity";
import { Choices } from "./Filters";
import { salary, Tags } from "./Cards";

function split(value: string, separator = ",") {
  return [...new Set(value.split(separator).map(item => item.trim()).filter(Boolean))];
}

function SalaryFields({ initial }: { initial?: Opening | Profile }) {
  return (
    <div className="two-up">
      <label>Minimum (€/year)
        <Input type="number" name="salaryMin" min="0" defaultValue={initial?.salaryMin || ""} placeholder="50,000" />
      </label>
      <label>Maximum (€/year)
        <Input type="number" name="salaryMax" min="0" defaultValue={initial?.salaryMax || ""} placeholder="75,000" />
      </label>
    </div>
  );
}

function FieldList({ name, items, label }: { name: string; items?: string[]; label: string }) {
  return (
    <label>{label}
      <Textarea rows={3} name={name} defaultValue={items?.join("\n")} placeholder="One per line" />
    </label>
  );
}

function readForm(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const text = (field: string) => String(form.get(field) ?? "").trim();
  return {
    text,
    common: {
      location: text("location"),
      skills: split(text("skills")),
      salaryMin: Number(text("salaryMin")),
      salaryMax: Number(text("salaryMax")),
    },
  };
}

export function ProfilePage({ me, onSaved }: { me: Profile; onSaved: () => void }) {
  const { act, busy } = useJobster();
  const [draft, setDraft] = useState(me);
  const [skills, setSkills] = useState(me.skills.join(", "));
  const [visibilityEdit, setVisibilityEdit] = useState<boolean>();
  const visible = visibilityEdit ?? me.openToWork;
  const seeker = me.role === "seeker";
  const field = (name: "name" | "headline" | "company" | "industry" | "location" | "about") => ({
    name, value: draft[name],
    onChange: (event: FormEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft({ ...draft, [name]: event.currentTarget.value }),
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    const { text, common } = readForm(event);
    const profile = {
      name: text("name"), headline: text("headline"), about: text("about"),
      ...(seeker ? {
        ...common,
        level: text("level") as Profile["level"], availability: text("availability"),
        workModes: draft.workModes, jobTypes: draft.jobTypes,
        ...(visibilityEdit === undefined ? {} : { openToWork: visibilityEdit }),
        experience: text("experience"), goals: text("goals"), cvUrl: text("cvUrl"),
        qualifications: split(text("qualifications"), "\n"), achievements: split(text("achievements"), "\n"),
      } : { company: text("company"), industry: text("industry"), location: common.location }),
    };
    if (await act({ type: "profile", profile })) {
      setVisibilityEdit(undefined);
      onSaved();
    }
  }

  return (
    <div className="page profile-layout">
      <form className="stack" onSubmit={submit}>
        <section className="surface stack">
          <div className="summary-row">
            <Portrait name={draft.name} image={me.avatar} />
            <div><h2>About you</h2><p className="subtle">{seeker ? "Job seeker" : "Recruiter"}</p></div>
            {seeker && <Switch checked={visible} label="Open to work" disabled={busy}
              onChange={() => setVisibilityEdit(visible === me.openToWork ? !visible : undefined)} />}
          </div>
          <label>Display name<Input {...field("name")} maxLength={80} required /></label>
          {!seeker && <>
            <label>Company<Input {...field("company")} required /></label>
            <label>Industry<Input {...field("industry")} /></label>
          </>}
          <label>Professional headline<Input {...field("headline")} required={seeker && visible} maxLength={140} /></label>
          <label>City and country<Input {...field("location")} /></label>
          <label>About me<Textarea {...field("about")} rows={4} /></label>
          {seeker && <label>Skills
            <Input name="skills" value={skills} onChange={e => setSkills(e.target.value)} placeholder="React, TypeScript, CSS" />
            <small>Separate skills with commas.</small>
          </label>}
        </section>
        {seeker && <>
          <section className="surface stack">
            <h2>Preferences</h2>
            <div className="two-up">
              <label>Experience level
                <select name="level" defaultValue={me.level}>{levels.map(level => <option key={level}>{level}</option>)}</select>
              </label>
              <label>Availability<Input name="availability" defaultValue={me.availability} placeholder="In 1 month" /></label>
            </div>
            <Choices label="Work mode" values={workModes} selected={draft.workModes}
              onChange={modes => setDraft({ ...draft, workModes: modes })} />
            <Choices label="Employment type" values={jobTypes} selected={draft.jobTypes}
              onChange={types => setDraft({ ...draft, jobTypes: types })} />
            <SalaryFields initial={me} />
          </section>
          <section className="surface stack">
            <h2>Experience and CV</h2>
            <label>Experience<Textarea rows={4} name="experience" defaultValue={me.experience} /></label>
            <FieldList label="Qualifications" name="qualifications" items={me.qualifications} />
            <FieldList label="Achievements" name="achievements" items={me.achievements} />
            <label>What’s next for me<Textarea rows={3} name="goals" defaultValue={me.goals} /></label>
            <label>CV link<Input name="cvUrl" type="url" placeholder="https://…" defaultValue={me.cvUrl} /></label>
          </section>
        </>}
        <div className="save-profile"><Button disabled={busy} className="button primary"><Check />Save profile</Button></div>
      </form>
      <aside className="preview">
        <h3>Profile preview</h3>
        <div className="surface">
          <Motif company={draft.company || "Forma"} />
          <div className="stack">
            <div className="summary-row">
              <Portrait name={draft.name} image={me.avatar} />
              <div><h3>{draft.name}</h3><span className="subtle">{seeker ? "Job seeker" : draft.company}</span></div>
            </div>
            <h2>{draft.headline}</h2>
            {draft.location && <span className="row subtle"><MapPin />{draft.location}</span>}
            <p>{draft.about}</p>
            {seeker && <Tags values={split(skills)} />}
          </div>
        </div>
        {seeker && <p>{visible ? "Recruiters can find you in Discover." : "Your profile is hidden from new recruiters."}</p>}
      </aside>
    </div>
  );
}

function OpeningDialog({ initial, onClose }: { initial?: Opening; onClose: () => void }) {
  const { act, busy } = useJobster();
  const [active, setActive] = useState(initial?.active ?? true);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const { text, common } = readForm(event);
    const opening: OpeningInput = {
      ...common,
      id: initial?.id,
      title: text("title"), description: text("description"), active,
      workMode: text("workMode") as Opening["workMode"],
      jobType: text("jobType") as Opening["jobType"],
      requirements: split(text("requirements"), "\n"),
      benefits: split(text("benefits"), "\n"),
    };
    if (await act({ type: "opening", opening })) onClose();
  }
  return (
    <Modal title={initial ? "Edit opening" : "New opening"} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="dialog-body stack">
          <label>Job title<Input name="title" required defaultValue={initial?.title} /></label>
          <label>City and country<Input name="location" required defaultValue={initial?.location} /></label>
          <div className="two-up">
            <label>Work mode
              <select name="workMode" defaultValue={initial?.workMode}>{workModes.map(value => <option key={value}>{value}</option>)}</select>
            </label>
            <label>Employment type
              <select name="jobType" defaultValue={initial?.jobType}>{jobTypes.map(value => <option key={value}>{value}</option>)}</select>
            </label>
          </div>
          <SalaryFields initial={initial} />
          <label>About the role<Textarea name="description" rows={4} required defaultValue={initial?.description} /></label>
          <label>Skills<Input name="skills" placeholder="React, TypeScript, CSS" required defaultValue={initial?.skills.join(", ")} /></label>
          <FieldList label="Requirements" name="requirements" items={initial?.requirements} />
          <FieldList label="Benefits" name="benefits" items={initial?.benefits} />
        </div>
        <div className="dialog-actions">
          <Switch checked={active} onChange={() => setActive(!active)} label="Active" />
          <Button className="button primary" disabled={busy}>Save opening</Button>
        </div>
      </form>
    </Modal>
  );
}

export function Openings({ data, onDiscover, onProfile }: { data: Snapshot; onDiscover: () => void; onProfile: () => void }) {
  const { act, busy } = useJobster();
  const [editing, setEditing] = useState<Opening | "new" | null>(null);
  if (!data.me.company) return (
    <Empty icon={BriefcaseBusiness} title="Add your company" text="Enter your company name before creating your first opening.">
      <Button className="button primary" onClick={onProfile}>Edit profile</Button>
    </Empty>
  );
  return (
    <section className="page stack narrow">
      <div className="page-heading">
        <h2>{data.me.company || "Your openings"}</h2>
        <Button className="button primary" onClick={() => setEditing("new")}><Plus />New opening</Button>
      </div>
      {!data.openings.length && <Empty icon={BriefcaseBusiness} title="Find your first candidate" text="Add an active opening to start discovering people." />}
      {data.openings.map(job => (
        <article className="surface list-row stack" key={job.id}>
          <div className="summary-row">
            <CompanyMark company={data.me.company} />
            <div>
              <h3>{job.title}</h3>
              <p>{job.location} · {job.workMode} · {job.jobType}</p>
            </div>
            <strong className={job.active ? "active-label" : "subtle"}>{job.active ? "Active" : "Paused"}</strong>
          </div>
          <p>{salary(job)}</p>
          <Tags values={job.skills} />
          <div className="page-heading">
            <Button variant="outline" className="button" onClick={() => setEditing(job)}><Pencil />Edit</Button>
            {job.active && <Button variant="outline" className="button" disabled={busy} onClick={async () => {
              if (job.id === data.activeOpeningId || await act({ type: "selectOpening", id: job.id })) onDiscover();
            }}>Find candidates</Button>}
          </div>
        </article>
      ))}
      {editing && <OpeningDialog initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}
