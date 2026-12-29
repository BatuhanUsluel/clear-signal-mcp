// Reproduce a missed alert with the real SDK and a loopback server.
// Only the HTTP responses are synthetic. No account or external requests.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import Firecrawl from "firecrawl";
import { readAlerts } from "./read-alerts.mjs";

const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const monitorId = id(1);
const checkId = id(2);
const path = "/v2/monitor/" + monitorId + "/checks/" + checkId;
const at = "2026-12-01T12:00:00Z";
const summary = { totalPages: 26, same: 25, new: 1, changed: 0, removed: 0, error: 0 };
const rows = Array.from({ length: 26 }, (_, i) => ({
  id: id(i + 10), targetId: id(3), createdAt: at,
  url: "https://example.org/notice-" + i,
  status: i === 25 ? "new" : "same",
  metadata: { searchStatus: i === 25 ? "alert" : "already_seen" },
}));

let degraded = false;
let failAt;
let statusCodes;
const server = createServer((request, response) => {
  const url = new URL(request.url, origin);
  const skip = Number(url.searchParams.get("skip") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? 25);
  const valid = request.method === "GET" && url.pathname === path &&
    limit === 25 && (skip === 0 || skip === 25);
  const status = !valid ? 400 : skip === failAt ? 503 : 200;
  statusCodes.push(status);
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(status === 200 ? {
    success: true,
    data: {
      id: checkId, monitorId, trigger: "scheduled",
      status: degraded ? "partial" : "completed",
      summary: degraded ? { ...summary, same: 24, error: 1 } : summary,
      createdAt: at, updatedAt: at, billingStatus: "confirmed",
      pages: rows.slice(skip, skip + limit),
    },
    next: skip === 0 ? origin + path + "?skip=25&limit=25" : null,
  } : { success: false, error: "Unavailable" }));
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
const client = new Firecrawl({ apiUrl: origin, apiKey: "fixture" });
try {
  for (const mode of ["default", "explicit"]) {
    for (failAt of [null, 0, 25]) {
      statusCodes = [];
      let outcome;
      try {
        if (mode === "default") {
          const check = await client.getMonitorCheck(monitorId, checkId);
          const n = check.pages.filter((p) => p.metadata.searchStatus === "alert").length;
          outcome = { status: check.status, next: check.next, rows: check.pages.length, alerts: n,
                      expected: check.summary.totalPages, new: check.summary.new };
        } else {
          const { alerts, gaps } = await readAlerts(client, monitorId, checkId, 25);
          outcome = { alerts: alerts.length, gaps };
        }
      } catch (error) {
        if (failAt === null || statusCodes.at(-1) !== 503) throw error;
        outcome = "error";
      }
      console.log(mode, statusCodes.join(" / "), JSON.stringify(outcome));
      const expected = failAt === 0 ? [503] : [200, failAt === 25 ? 503 : 200];
      assert.deepEqual(statusCodes, expected);
      if (mode === "explicit") {
        assert.deepEqual(outcome, failAt == null ? { alerts: 1, gaps: [] } : "error");
      } else if (failAt === 0) {
        assert.equal(outcome, "error");
      } else {
        const ok = failAt == null;
        assert.deepEqual(outcome, {
          status: "completed", next: null, rows: ok ? 26 : 25, alerts: ok ? 1 : 0,
          expected: 26, new: 1,
        });
      }
    }
  }
  // An unjudged result must not hide a separate, valid alert.
  degraded = true;
  failAt = null;
  statusCodes = [];
  rows[0].status = "error";
  rows[0].metadata.searchStatus = "skipped";
  const { alerts, gaps } = await readAlerts(client, monitorId, checkId, 25);
  assert.deepEqual(statusCodes, [200, 200]);
  assert.deepEqual(alerts.map(page => page.id), [rows[25].id]);
  assert.ok(gaps.length > 0);
  console.log("partial", alerts.length, "alert, gap reported");
} finally {
  server.close();
  server.closeAllConnections();
}
