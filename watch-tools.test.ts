import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { createWatchServer, watchServer } from "./watch-tools.ts";
import { SITE, WatchStatus } from "./watch.ts";
import { newUpdates } from "./new-updates.mjs";

const description = JSON.parse(await readFile(new URL("./server.json", import.meta.url), "utf8"));

test("the registry describes the server under test", () => {
  for (const [field, value] of Object.entries(watchServer)) {
    assert.deepEqual(description[field], value);
  }
  assert.deepEqual(description.remotes, [{ type: "streamable-http", url: SITE + "/mcp?source=registry" }]);
});

const query = "Postman changes how many people can use its free plan together.";

function harness(checked = false) {
  const calls: string[] = [];
  const placeholder = "cs_" + "0".repeat(43);
  const expires = "2027-04-01T00:00:00.000Z";
  const handler = createMcpHandler(() =>
    createWatchServer({
      request(input) {
        calls.push(input.dry_run ? "validate" : "create");
        return Response.json(
          input.dry_run
            ? { status: "valid" }
            : {
                status: "active",
                message: "Local fixture",
                receipt_token: placeholder,
                expires_at: expires,
                feed_url: "https://example.org/feed",
                manage: "Test only",
              },
        );
      },
      read(token) {
        calls.push("read");
        if (token !== placeholder) return Response.json({ error: "Unknown watch" }, { status: 404 });
        return Response.json({
          status: "active",
          query,
          ignore: null,
          decision: null,
          has_email: false,
          created_at: "2027-01-01T00:00:00.000Z",
          expires_at: expires,
          last_check: checked
            ? {
                checked_at: "2027-01-05T09:00:00.000Z",
                source_url: "https://blog.postman.com/new-capabilities-march-2026/",
                skipped: "The announcement leaves existing teams to check their own transition terms.",
              }
            : null,
          updates: [],
        });
      },
      stop(token) {
        calls.push("stop");
        assert.equal(token, placeholder);
        return Response.json({ status: "deleted" });
      },
    }),
  );
  // Requests stay in memory. There is no listener, network access or persistent store.
  const version = "2026-07-28";
  async function run(name?: string, input?: object) {
    const method = name ? "tools/call" : "tools/list";
    const request = new Request("https://example.org/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "MCP-Protocol-Version": version,
        "MCP-Method": method,
        ...(name ? { "MCP-Name": name } : {}),
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method,
        params: {
          ...(name ? { name, arguments: input } : {}),
          _meta: {
            "io.modelcontextprotocol/protocolVersion": version,
            "io.modelcontextprotocol/clientCapabilities": {},
          },
        },
      }),
    });
    const response = await handler.fetch(request);
    assert.equal(response.status, 200);
    const { result } = await response.json();
    return result;
  }
  return { calls, run };
}

test("inspect the tools and their declared effects", async () => {
  const { run, calls } = harness();
  const { tools } = await run();
  assert.deepEqual(
    tools.map((tool: { name: string; annotations: { readOnlyHint: boolean; destructiveHint?: boolean } }) => [
      tool.name,
      tool.annotations.readOnlyHint,
      !!tool.annotations.destructiveHint,
    ]),
    [
      ["request_watch", false, false],
      ["read_watch", true, false],
      ["stop_watch", false, true],
    ],
  );
  assert.deepEqual(calls, []);
});

test("preview, create, read and stop against the fixture", async () => {
  const { calls, run } = harness();
  const input = { query };
  const preview = await run("request_watch", { ...input, dry_run: true });
  assert.deepEqual(preview.structuredContent, { status: "valid" });
  const created = await run("request_watch", input);
  assert.equal(created.structuredContent.status, "active");
  const key = { receipt_token: created.structuredContent.receipt_token };
  const feed = await run("read_watch", key);
  assert.equal(feed.structuredContent.query, input.query);
  assert.deepEqual(feed.structuredContent.updates, []);
  assert.equal(feed.structuredContent.last_check, null);
  const deleted = await run("stop_watch", key);
  assert.deepEqual(deleted.structuredContent, { status: "deleted" });
  assert.deepEqual(calls, ["validate", "create", "read", "stop"]);
});

test("a near miss is separate from matches", async () => {
  const { run } = harness(true);
  const watch = await run("request_watch", { query });
  const feed = await run("read_watch", { receipt_token: watch.structuredContent.receipt_token });
  assert.deepEqual(feed.structuredContent.updates, []);
  assert.match(feed.structuredContent.last_check.skipped, /existing teams/);
});

test("invalid arguments do not reach the service", async () => {
  const { calls, run } = harness();
  for (const [name, input] of [
    ["request_watch", { query: "" }],
    ["request_watch", { query, unknown: true }],
    ["stop_watch", {}],
    ["read_watch", { receipt_token: "bad" }],
  ] as const) {
    const response = await run(name, input);
    assert.equal(response.isError, true);
  }
  assert.deepEqual(calls, []);
});

test("a missing watch is an error with no structured content", async () => {
  const { run } = harness();
  const reply = await run("read_watch", { receipt_token: "cs_" + "1".repeat(43) });
  assert.equal(reply.isError, true);
  assert.equal(reply.structuredContent, undefined);
  assert.equal(reply.content[0].type, "text");
});

test("a change, a repeat, and another change on the same page", async () => {
  const { run } = harness(true);
  const watch = await run("request_watch", { query });
  const { structuredContent } = await run("read_watch", { receipt_token: watch.structuredContent.receipt_token });
  const feed = WatchStatus.parse(structuredContent);
  assert.deepEqual(newUpdates(feed), []);

  const first = {
    change: "One editor remains on an existing Free team.",
    posted_at: "2027-01-06T09:00:00.000Z",
    source_url: "https://example.org/plans",
  };
  const next = { ...first, change: "The team can choose a different editor." };
  const read = WatchStatus.parse({ ...feed, updates: [next, first, first] });
  assert.deepEqual(newUpdates(read), [first, next]);
  assert.deepEqual(newUpdates(read, [first]), [next]);
  assert.deepEqual(newUpdates(read, [first, next]), []);
  assert.deepEqual(read.updates, [next, first, first]);
});

test("a failed read cannot pass as a quiet feed", () => {
  assert.throws(() => newUpdates({ status: "deleted" }));
  assert.throws(() => newUpdates({ error: "Unknown watch" }));
  assert.throws(() => newUpdates({ status: "active", updates: [{}] }));
});
