import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "pg";
import { execute } from "../src/server/service";

test("a visibility toggle waiting for a profile save preserves the committed bio", async () => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert.ok(connectionString, "Set TEST_DATABASE_URL to a migrated local antijobster_test database.");
  const url = new URL(connectionString);
  assert.equal(url.pathname, "/antijobster_test");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.ok(!url.searchParams.has("host") || url.searchParams.get("host")?.startsWith("/"));
  const writer = new Client({ connectionString });
  const toggle = new Client({ connectionString });
  const session = { demo: false, userId: crypto.randomUUID() } as const;
  await writer.connect();
  await toggle.connect();
  try {
    await writer.query("begin");
    const first = await execute(writer, session, { type: "load" });
    const actorId = first.data.me.id;
    await execute(writer, session, { type: "profile", actorId, profile: { headline: "Engineer", openToWork: true } });
    await writer.query("commit");
    await writer.query("begin");
    await execute(writer, session, { type: "profile", actorId, profile: { about: "A newly saved bio" } });

    await toggle.query("begin");
    const pid = (await toggle.query("select pg_backend_pid() as pid")).rows[0].pid;
    const pending = execute(toggle, session, { type: "profile", actorId, profile: { openToWork: false } });
    const deadline = Date.now() + 3000;
    // Synchronize on the conflicting account lock rather than relying on machine speed.
    while (!(await writer.query("select pg_backend_pid()=any(pg_blocking_pids($1)) as waiting", [pid])).rows[0].waiting) {
      assert.ok(Date.now() < deadline, "The second transaction did not wait on the writer.");
    }
    await writer.query("commit");
    await pending;
    await toggle.query("commit");
    const reloaded = await execute(writer, session, { type: "load" });
    assert.equal(reloaded.data.me.about, "A newly saved bio");
    assert.equal(reloaded.data.me.openToWork, false);
  } finally {
    await writer.query("rollback");
    await toggle.query("rollback");
    await writer.query("delete from jobster.accounts where space='members' and subject=$1", [session.userId]);
    await Promise.all([writer.end(), toggle.end()]);
  }
});
