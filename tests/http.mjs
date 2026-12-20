import assert from "node:assert/strict";
import { test } from "node:test";

const origin = new URL(process.env.TEST_ORIGIN ?? "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname), "Use a local server for this check.");

function browser() {
  let cookie = "";
  let actorId;
  return async (action = { type: "load" }, { path = "demo", status = 200, headers } = {}) => {
    const response = await fetch(new URL(`/api/${path}`, origin), {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie, ...headers },
      body: JSON.stringify({ actorId, ...action }),
      redirect: "error",
    });
    assert.equal(response.status, status, `Unexpected HTTP status for ${path}/${action.type}`);
    const body = await response.json();
    if (status === 200) {
      const setCookie = response.headers.get("set-cookie");
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /SameSite=strict/i);
      cookie = setCookie.split(";")[0];
      actorId = body.data.me.id;
      assert.equal(body.data.demo, true);
    } else {
      assert.ok(!body.data && body.error);
    }
    return body;
  };
}

test("signed-out account requests cannot use preview cookies or client-supplied identities", async () => {
  const client = browser();
  const { data } = await client();
  await client({ type: "load", userId: data.me.id, demo: true }, {
    path: "account", status: process.env.EXPECT_CLERK === "1" ? 401 : 503,
  });
  await client({ type: "load" }, { headers: { "Content-Type": "text/plain" }, status: 415 });
  await client({ type: "load" }, { headers: { "Sec-Fetch-Site": "cross-site" }, status: 403 });
  await client({ type: "message", text: "too long".repeat(20000) }, { status: 413 });
  await client({ type: "switchRole", role: "admin" }, { status: 400 });
});

test("the real HTTP route isolates two demos and persists a reply across a reload", async () => {
  const a = browser(), b = browser();
  const { data } = await a();
  const other = await b();
  assert.notEqual(data.me.id, other.data.me.id);
  assert.equal(data.cards[0].recruiter.company, "Forma");
  const { match } = await a({
    type: "decide", jobId: data.cards[0].job.id, candidateId: data.me.id, decision: "interested",
  });
  assert.ok(match);
  const send = { type: "message", text: "Can we discuss the opening?", matchId: match.id };
  await a(send);
  await b(send, { status: 404 });
  assert.ok(!(await b()).data.matches.some(m => m.id === match.id));
  const switched = await a({ type: "switchRole", role: "recruiter" });
  assert.equal(switched.data.matches[0].messages[0].text, send.text);
  await a({ ...send, text: "Yes, tomorrow works." });
  await a({ type: "switchRole", role: "seeker" });
  const reloaded = await a();
  assert.deepEqual(reloaded.data.matches[0].messages.map(m => m.text), [send.text, "Yes, tomorrow works."]);
});
