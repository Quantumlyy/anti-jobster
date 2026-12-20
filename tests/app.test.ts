import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { readFile } from "node:fs/promises";
import type { OpeningInput, Snapshot } from "../src/lib/jobster";
import { createPreview } from "../src/server/database";
import { commandSchema, Problem } from "../src/server/model";
import { execute, type Session } from "../src/server/service";

let db: Awaited<ReturnType<typeof createPreview>>;
before(async () => { db = await createPreview(); });
after(async () => { await db.close(); });

async function account(session: Session) {
  function run(input: object) {
    const command = commandSchema.parse(input);
    return db.transaction(sql => execute(sql, session, command));
  }
  let current: Snapshot = (await run({ type: "load" })).data;
  return {
    get data() { return current; },
    async send(action: object = { type: "load" }) {
      const result = await run({ actorId: current.me.id, decisionId: current.undoDecisionId, ...action });
      current = result.data;
      return result;
    },
  };
}

const member = (userId: string) => account({ demo: false, userId });
const fixture = () => account({ demo: true, space: crypto.randomUUID() });
const position: OpeningInput = {
  title: "Product Engineer", location: "Paris", jobType: "Full-time", workMode: "Remote",
  salaryMin: 62000, salaryMax: 80000, description: "Collaborate on the editor.", active: true,
  skills: ["React", "SQL"], benefits: ["Flex hours"], requirements: ["Experience building editors"],
};
const candidate = {
  name: "Bea", headline: "Editor engineer", openToWork: true, skills: ["react", "React", "CSS"],
  workModes: ["Remote"], cvUrl: "https://example.test/cv",
};
const recruiter = { name: "Robin", company: "Studio", headline: "Editor team" };
const useRecruiter = { type: "switchRole", role: "recruiter" };
const useSeeker = { type: "switchRole", role: "seeker" };
const forbidden = (error: unknown) => error instanceof Problem && [403, 404, 409].includes(error.status);

test("an Undo from a stale tab never reverses a decision for a different opening", async () => {
  const session: Session = { demo: true, space: crypto.randomUUID() };
  const a = await account(session);
  await a.send(useRecruiter);
  const pass = (card: Snapshot["cards"][number]) => ({
    type: "decide", decision: "pass", jobId: card.job.id, candidateId: card.candidate.id,
  });
  await a.send(pass(a.data.cards[0]));
  const originalDecision = a.data.undoDecisionId;
  assert.ok(originalDecision);
  const b = await account(session);
  await b.send({ type: "selectOpening", id: b.data.openings[1].id });
  const second = b.data.cards[0];
  await b.send(pass(second));
  assert.ok(b.data.undoDecisionId && b.data.undoDecisionId !== originalDecision);
  await assert.rejects(a.send({ type: "undo" }), forbidden);
  assert.ok(!(await b.send()).data.cards.some(c => c.candidate.id === second.candidate.id));
  await b.send({ type: "undo" });
  assert.ok(b.data.cards.some(c => c.candidate.id === second.candidate.id));
});

test("pausing the newest passed job does not retarget Undo to an earlier pass", async () => {
  const session: Session = { demo: true, space: crypto.randomUUID() };
  const a = await account(session);
  const [forma, older] = a.data.cards;
  for (const job of [older.job, forma.job]) {
    await a.send({ type: "decide", decision: "pass", jobId: job.id, candidateId: a.data.me.id });
  }
  const b = await account(session);
  await b.send(useRecruiter);
  await b.send({ type: "opening", opening: { ...forma.job, active: false } });
  await b.send(useSeeker);
  await assert.rejects(a.send({ type: "undo" }), forbidden);
  assert.equal((await a.send()).data.canUndo, false);
  assert.ok(!a.data.cards.some(c => c.job.id === older.job.id));
});

test("migration is idempotent, private and RLS enabled", async () => {
  await db.exec(await readFile("db/001_jobster.sql", "utf8"));
  const result = await db.query<{ relrowsecurity: boolean }>(`select relrowsecurity from pg_class c
    join pg_namespace n on n.oid=c.relnamespace where n.nspname='jobster' and relkind='r'`);
  assert.equal(result.rows.length, 6);
  assert.ok(result.rows.every(row => row.relrowsecurity));
  await db.exec("create role anonymous_test");
  const privs = await db.query<{ usage: boolean }>("select has_schema_privilege('anonymous_test','jobster','usage') as usage");
  assert.equal(privs.rows[0].usage, false);
});

test("fresh demo: skill fit, bookmarks, undo, a reciprocal match and an isolated conversation", async () => {
  const session: Session = { demo: true, space: crypto.randomUUID() };
  const a = await account(session);
  const b = await fixture();
  const card = a.data.cards[0];
  assert.equal(card.job.title, "Senior Frontend Developer");
  assert.equal(card.recruiter.company, "Forma");
  assert.deepEqual(card.sharedSkills, ["React", "TypeScript", "Next.js", "Tailwind CSS"]);
  assert.deepEqual(a.data.matches.map(m => m.recruiter.company), ["Orbit", "Layers", "Vertex"]);
  assert.equal(a.data.matches.filter(m => m.unread).length, 2);
  const keys = { candidateId: card.candidate.id, jobId: card.job.id };
  await a.send({ type: "save", saved: true, ...keys });
  assert.equal((await account(session)).data.cards[0].saved, true);
  assert.equal(b.data.cards[0].saved, false);
  await a.send({ type: "decide", decision: "pass", ...keys });
  assert.equal(a.data.cards.some(c => c.job.id === keys.jobId), false);
  assert.equal(a.data.canUndo, true);
  const passed = a.data.undoDecisionId;
  await a.send({ type: "undo" });
  assert.equal(a.data.cards[0].saved, true);
  const yes = { type: "decide", decision: "interested", ...keys };
  const { match } = await a.send(yes);
  assert.ok(match);
  await assert.rejects(a.send(yes), forbidden);
  await assert.rejects(a.send({ type: "undo", decisionId: passed }), forbidden);
  await assert.rejects(b.send({ type: "decide", decision: "pass", jobId: keys.jobId, candidateId: b.data.me.id }), forbidden);
  const message = { type: "message", matchId: match.id, text: "What’s the team like?" };
  await a.send(message);
  await assert.rejects(b.send(message), forbidden);
  await a.send(useRecruiter);
  assert.equal(a.data.me.name, "Nina Kovač");
  assert.equal(a.data.matches[0].unread, true);
  assert.equal(a.data.matches[0].messages[0].text, message.text);
  await a.send({ type: "read", matchId: match.id });
  assert.equal(a.data.matches[0].unread, false);
  await a.send({ ...message, text: "We are a team of six." });
  await a.send(useSeeker);
  assert.equal(a.data.matches[0].messages.length, 2);
  assert.equal(a.data.matches[0].unread, true);
  await a.send({ type: "resetDemo" });
  assert.equal(a.data.matches.length, 3);
  assert.notEqual(a.data.me.id, keys.candidateId);
  assert.equal((await b.send()).data.matches.length, 3);
});

test("three members: opt-in discovery, no self-match, both votes required, only participants can message", async () => {
  const a = await member("member-a"), b = await member("member-b"), outsider = await member("member-c");
  assert.equal(a.data.cards.length, 0);
  assert.equal(a.data.me.openToWork, false);
  await a.send({ type: "profile", profile: { ...candidate, id: outsider.data.me.id, role: "recruiter" } });
  assert.notEqual(a.data.me.id, outsider.data.me.id);
  assert.equal(a.data.me.role, "seeker");
  await b.send({ type: "profile", profile: candidate });
  await b.send(useRecruiter);
  await b.send({ type: "profile", profile: recruiter });
  await b.send({ type: "opening", opening: position });
  assert.equal(b.data.cards.length, 1);
  assert.equal(b.data.cards[0].candidate.id, a.data.me.id);
  assert.deepEqual(b.data.cards[0].sharedSkills, ["React"]);
  const jobId = b.data.openings[0].id;
  const yes = { type: "decide", jobId, candidateId: a.data.me.id, decision: "interested" };
  await a.send({ type: "profile", profile: { openToWork: false } });
  assert.equal((await b.send()).data.cards.length, 0);
  await assert.rejects(b.send(yes), forbidden);
  await a.send({ type: "profile", profile: { openToWork: true } });
  assert.equal((await a.send(yes)).match, undefined);
  assert.equal(a.data.matches.length, 0);
  await assert.rejects(outsider.send(yes), forbidden);
  await assert.rejects(outsider.send({ type: "resetDemo" }), forbidden);
  const { match } = await b.send(yes);
  assert.ok(match);
  assert.equal(match.messages.length, 0);
  const send = { type: "message", matchId: match.id, text: "Please tell me about this role." };
  await a.send({ ...send, senderId: b.data.me.id });
  await b.send({ ...send, text: "We work on an editor." });
  assert.equal(b.data.matches[0].messages[0].senderId, a.data.me.id);
  const reloaded = await member("member-a");
  assert.equal(reloaded.data.matches[0].messages.at(-1)?.text, "We work on an editor.");
  assert.equal(reloaded.data.matches[0].unread, true);
  await assert.rejects(outsider.send(send), forbidden);
  await assert.rejects(outsider.send({ type: "read", matchId: match.id }), forbidden);
  await assert.rejects(outsider.send({ ...send, actorId: a.data.me.id }), forbidden);
  await outsider.send(useRecruiter);
  await assert.rejects(outsider.send(send), forbidden);
  assert.equal(outsider.data.matches.length, 0);
  assert.ok(!JSON.stringify(outsider.data).includes("Please tell me"));
  await assert.rejects(outsider.send({ type: "selectOpening", id: jobId }), forbidden);
  await assert.rejects(outsider.send({ type: "opening", opening: { ...position, id: jobId } }), forbidden);
  await b.send({ type: "opening", opening: { ...position, id: jobId, active: false } });
  assert.equal(b.data.activeOpeningId, null);
  assert.equal(b.data.cards.length, 0);
  assert.equal(b.data.matches.length, 1);
  assert.equal((await outsider.send(useSeeker)).data.cards.length, 0);
});

test("opening selection scopes decisions, stale roles cannot mutate, validation rolls back", async () => {
  const a = await fixture();
  const stale = a.data.me.id;
  await a.send(useRecruiter);
  await assert.rejects(a.send({ actorId: stale, type: "profile", profile: { name: "Spoof" } }), forbidden);
  const first = a.data.cards[0];
  const keys = { candidateId: first.candidate.id, jobId: first.job.id };
  await a.send({ type: "opening", opening: position });
  const id = a.data.activeOpeningId;
  assert.notEqual(id, first.job.id);
  await assert.rejects(a.send({ type: "decide", decision: "pass", ...keys }), forbidden);
  await a.send({ type: "selectOpening", id: first.job.id });
  await a.send({ type: "decide", decision: "pass", ...keys });
  assert.equal(a.data.canUndo, true);
  await a.send({ type: "selectOpening", id });
  assert.equal(a.data.canUndo, false);
  await assert.rejects(a.send({ type: "opening", opening: { ...position, salaryMax: 1 } }), /Maximum salary/);
  assert.equal((await a.send()).data.openings.length, 3);
  assert.equal(a.data.me.name, "Nina Kovač");
});

test("invalid CV links, message body and role inputs are rejected", () => {
  const actorId = crypto.randomUUID();
  const parse = (value: object) => commandSchema.safeParse({ actorId, ...value }).success;
  assert.equal(parse({ type: "profile", profile: { cvUrl: "javascript:alert(1)" } }), false);
  assert.equal(parse({ type: "profile", profile: { cvUrl: "http://example.test/file" } }), false);
  assert.equal(parse({ type: "message", matchId: actorId, text: "    " }), false);
  assert.equal(parse({ type: "message", matchId: actorId, text: "a".repeat(4001) }), false);
  assert.equal(parse({ type: "switchRole", role: "admin" }), false);
});
