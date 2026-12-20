import type { ActionResult, Card, Match, Message, Opening, Profile, Snapshot } from "../lib/jobster";
import type { Sql } from "./database";
import { seedDemo } from "./demo";
import { blankProfile, checkPay, Problem, type Command } from "./model";

export type Session = { demo: true; space: string } | { demo: false; userId: string };
type Actor = { me: Profile; selected: string | null };

async function identify(sql: Sql, session: Session): Promise<Actor> {
  const space = session.demo ? session.space : "members";
  const subject = session.demo ? "preview" : session.userId;
  if (session.demo) {
    const created = await sql.query("insert into jobster.spaces (id) values ($1) on conflict do nothing returning id", [space]);
    if (created.rows.length) {
      await sql.query("delete from jobster.spaces where id <> 'members' and touched < now() - interval '1 day'");
      await seedDemo(sql, space);
    } else {
      await sql.query("update jobster.spaces set touched=now() where id=$1", [space]);
    }
  } else {
    const created = await sql.query("insert into jobster.accounts (space,subject) values ($1,$2) on conflict do nothing returning subject", [space, subject]);
    if (created.rows.length) {
      for (const role of ["seeker", "recruiter"] as const) {
        const profile = blankProfile(role);
        await sql.query("insert into jobster.profiles (space,subject,role,id,profile) values ($1,$2,$3,$4,$5)",
          [space, subject, role, profile.id, profile]);
      }
    }
  }
  // A statement that waits on the account lock can still see a pre-lock snapshot of joined rows.
  const [account] = (await sql.query<{ role: Profile["role"]; selected: string | null }>(
    "select role, selected from jobster.accounts where space=$1 and subject=$2 for update", [space, subject])).rows;
  const [active] = (await sql.query<{ profile: Profile }>(
    "select profile from jobster.profiles where space=$1 and subject=$2 and role=$3", [space, subject, account.role])).rows;
  return { me: active.profile, selected: account.selected };
}

function withSkills<T extends Omit<Card, "sharedSkills">>(card: T): T & Card {
  const skills = new Set(card.candidate.skills.map(s => s.toLowerCase()));
  return { ...card, sharedSkills: card.job.skills.filter(s => skills.has(s.toLowerCase())) };
}

// Discovery and writes must agree: a recruiter only acts through their selected open position.
function discovery({ me, selected }: Actor) {
  const seeker = me.role === "seeker";
  return {
    params: seeker ? [me.id] : [me.id, selected],
    sql: `from jobster.openings j
      join jobster.profiles r on j.recruiter_id=r.id
      join jobster.profiles c on c.space=r.space and c.role='seeker'
      left join jobster.pairs p on p.candidate_id=c.id and p.job_id=j.id
      where ${seeker ? "c.id=$1" : "r.id=$1 and j.id=$2 and c.profile->>'openToWork'='true'"}
      and (c.space <> 'members' or c.subject <> r.subject)
      and j.job->>'active'='true' and p.${me.role}_vote is null`,
  };
}

async function lastDecision(sql: Sql, { me, selected }: Actor, lockOpening = false) {
  const seeker = me.role === "seeker";
  const { rows } = await sql.query<{ job_id: string; candidate_id: string; id: string; available: boolean }>(
    `select p.job_id, p.candidate_id, p.${me.role}_order::text as id,
       (p.match_id is null and j.job->>'active'='true') as available from jobster.pairs p
     join jobster.openings j on j.id=p.job_id
     where ${seeker ? "p.candidate_id=$1" : "j.recruiter_id=$1 and j.id=$2"}
       and p.${me.role}_order is not null
     order by p.${me.role}_order desc limit 1 ${lockOpening ? "for share of j" : ""}`,
    seeker ? [me.id] : [me.id, selected]);
  const last = rows[0];
  return last?.available ? last : null;
}

async function snapshot(sql: Sql, actor: Actor, demo: boolean): Promise<Snapshot> {
  const { me, selected } = actor;
  const seeker = me.role === "seeker";
  const openings = seeker ? [] : (await sql.query<{ job: Opening }>(
    `select job from jobster.openings where recruiter_id=$1 order by job->>'postedAt' desc`, [me.id])).rows.map(r => r.job);
  const feed = discovery(actor);
  const cards = await sql.query<Omit<Card, "sharedSkills">>(`select j.job, r.profile as recruiter, c.profile as candidate,
    coalesce(p.${me.role}_saved,false) as saved ${feed.sql}
    order by j.job->>'postedAt' desc, c.profile->>'name', c.id`, feed.params);
  const matches = await sql.query<Omit<Match, "sharedSkills">>(
    `select p.match_id as id, p.matched_at as "matchedAt", p.${me.role}_unread as unread,
      j.job, r.profile as recruiter, c.profile as candidate, false as saved,
      coalesce((select jsonb_agg(message order by sequence) from jobster.messages where match_id=p.match_id),'[]'::jsonb) as messages
     from jobster.pairs p join jobster.openings j on p.job_id=j.id
     join jobster.profiles r on r.id=j.recruiter_id join jobster.profiles c on c.id=p.candidate_id
     where p.match_id is not null and ${seeker ? "c.id" : "r.id"}=$1`, [me.id]);
  const updated = (m: Match) => m.messages.at(-1)?.createdAt ?? m.matchedAt;
  const undoDecisionId = (await lastDecision(sql, actor))?.id ?? null;
  return {
    me, demo, openings, activeOpeningId: seeker ? null : selected,
    cards: cards.rows.map(withSkills).sort((a, b) => b.sharedSkills.length - a.sharedSkills.length),
    matches: matches.rows.map(withSkills).sort((a, b) => updated(b).localeCompare(updated(a))),
    canUndo: undoDecisionId !== null, undoDecisionId,
  };
}

async function choose(sql: Sql, actor: Actor, action: Extract<Command, { type: "decide" | "save" }>) {
  const { me } = actor;
  const { role } = me;
  const feed = discovery(actor);
  const keys = [action.jobId, action.candidateId];
  const available = await sql.query(`select j.id ${feed.sql}
    and j.id=$${feed.params.length + 1} and c.id=$${feed.params.length + 2} for share of j,c`,
    [...feed.params, ...keys]);
  if (!available.rows.length) throw new Problem("This card is no longer available. Refresh and try again.", 409);
  await sql.query(`insert into jobster.pairs (job_id, candidate_id) values ($1,$2) on conflict do nothing`, keys);
  if (action.type === "save") {
    await sql.query(`update jobster.pairs set ${role}_saved=$3 where job_id=$1 and candidate_id=$2`, [...keys, action.saved]);
    return;
  }
  if (role === "seeker" && action.decision === "interested" && !me.openToWork) {
    throw new Problem("Turn on Open to work before expressing interest.");
  }
  // The first update holds the pair's row lock until commit, including for simultaneous votes.
  await sql.query(`update jobster.pairs set ${role}_vote=$3, ${role}_order=nextval('jobster.decisions')
    where job_id=$1 and candidate_id=$2`, [...keys, action.decision]);
  const matchId = crypto.randomUUID();
  const created = await sql.query(`update jobster.pairs set match_id=$3, matched_at=$4,
      ${role === "seeker" ? "recruiter" : "seeker"}_unread=true
    where job_id=$1 and candidate_id=$2 and match_id is null
      and seeker_vote='interested' and recruiter_vote='interested' returning match_id`,
    [...keys, matchId, new Date().toISOString()]);
  if (created.rows.length) return matchId;
}

async function manageOpening(sql: Sql, actor: Actor, action: Extract<Command, { type: "opening" | "selectOpening" }>) {
  const { me } = actor;
  if (me.role !== "recruiter") throw new Problem("Switch to recruiting first.", 403);
  const id = action.type === "selectOpening" ? action.id : action.opening.id;
  const existing = id && (await sql.query<{ job: Opening }>(
    "select job from jobster.openings where id=$1 and recruiter_id=$2 for update", [id, me.id])).rows[0]?.job;
  if (id && !existing) throw new Problem("Opening not found.", 404);
  if (action.type === "selectOpening") {
    if (!existing || !existing.active) throw new Problem("Reopen this position first.");
    actor.selected = action.id;
  } else {
    checkPay(action.opening);
    if (!me.company) throw new Problem("Add your company in Profile before posting a position.");
    const job: Opening = {
      ...action.opening, id: id ?? crypto.randomUUID(), recruiterId: me.id,
      postedAt: existing ? existing.postedAt : new Date().toISOString(),
      cover: existing ? existing.cover : "/art/hero.webp",
    };
    if (existing) {
      await sql.query("update jobster.openings set job=$2 where id=$1", [job.id, job]);
    } else {
      await sql.query("insert into jobster.openings values ($1,$2,$3)", [job.id, me.id, job]);
    }
    if (job.active) actor.selected = job.id;
    else if (actor.selected === job.id) {
      actor.selected = (await sql.query<{ id: string }>(
        `select id from jobster.openings where recruiter_id=$1 and job->>'active'='true' order by job->>'postedAt' desc limit 1`,
        [me.id])).rows[0]?.id ?? null;
    }
  }
  await sql.query(`update jobster.accounts a set selected=$2 from jobster.profiles p
    where p.id=$1 and a.space=p.space and a.subject=p.subject`, [me.id, actor.selected]);
}

async function conversation(sql: Sql, { me }: Actor, action: Extract<Command, { type: "read" | "message" }>) {
  const seeker = me.role === "seeker";
  const result = await sql.query(`update jobster.pairs p set ${me.role}_unread=false
    ${action.type === "message" ? `, ${seeker ? "recruiter" : "seeker"}_unread=true` : ""}
    from jobster.openings j where p.job_id=j.id and p.match_id=$1
    and ${seeker ? "p.candidate_id" : "j.recruiter_id"}=$2 returning p.match_id`, [action.matchId, me.id]);
  if (!result.rows.length) throw new Problem("Conversation not found.", 404);
  if (action.type === "message") {
    const message: Message = {
      id: crypto.randomUUID(), senderId: me.id, text: action.text, createdAt: new Date().toISOString(),
    };
    await sql.query("insert into jobster.messages (match_id,message) values ($1,$2)", [action.matchId, message]);
  }
}

export async function execute(sql: Sql, session: Session, action: Command): Promise<ActionResult> {
  let actor = await identify(sql, session);
  if ("actorId" in action && action.actorId !== actor.me.id) {
    throw new Problem("Your active profile has changed. Refresh to continue.", 409);
  }
  const { me } = actor;
  let matchId: string | undefined;
  switch (action.type) {
    case "load":
      break;
    case "switchRole":
      await sql.query(`update jobster.accounts a set role=$2 from jobster.profiles p
        where p.id=$1 and a.space=p.space and a.subject=p.subject`, [me.id, action.role]);
      actor = await identify(sql, session);
      break;
    case "profile":
      Object.assign(me, action.profile);
      checkPay(me);
      if (me.role === "seeker" && me.openToWork && !me.headline) throw new Problem("Add a headline to your profile before becoming visible.");
      if (me.role === "recruiter" && !me.company) throw new Problem("Enter your company name.");
      await sql.query("update jobster.profiles set profile=$2 where id=$1", [me.id, me]);
      break;
    case "opening":
    case "selectOpening":
      await manageOpening(sql, actor, action);
      break;
    case "decide":
    case "save":
      matchId = await choose(sql, actor, action);
      break;
    case "undo": {
      const last = await lastDecision(sql, actor, true);
      if (!last || action.decisionId !== last.id) throw new Problem("That decision can no longer be undone. Refresh to continue.", 409);
      const changed = await sql.query(`update jobster.pairs set ${me.role}_vote=null, ${me.role}_order=null
        where job_id=$1 and candidate_id=$2 and ${me.role}_order=$3 and match_id is null returning job_id`,
        [last.job_id, last.candidate_id, action.decisionId]);
      if (!changed.rows.length) throw new Problem("A mutual match cannot be undone.", 409);
      break;
    }
    case "message":
    case "read":
      await conversation(sql, actor, action);
      break;
    case "resetDemo":
      if (!session.demo) throw new Problem("Not a preview.", 403);
      await sql.query("delete from jobster.spaces where id=$1", [session.space]);
      actor = await identify(sql, session);
      break;
  }
  const data = await snapshot(sql, actor, session.demo);
  return { data, match: matchId ? data.matches.find(m => m.id === matchId) : undefined };
}
