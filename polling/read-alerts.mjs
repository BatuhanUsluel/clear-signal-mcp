// One unfiltered Firecrawl search check with judging enabled. No checkpoint writes.
// A failed request throws. A coverage gap should accompany the alerts you deliver.
export async function readAlerts(client, monitorId, checkId, limit = 100) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new RangeError("Expected a page size from 1 to 100");
  }
  const alerts = [];
  const gaps = new Set();
  const seen = new Set();
  let skip = 0;
  let counts;
  for (;;) {
    const part = await client.getMonitorCheck(monitorId, checkId, {
      autoPaginate: false, limit, skip,
    });
    if (part.id !== checkId || part.monitorId !== monitorId) {
      throw new Error("Received the wrong check");
    }
    if (!["completed", "partial"].includes(part.status)) {
      throw new Error("Read a completed or partial check");
    }
    if (part.status === "partial" || part.error) gaps.add("Incomplete check");
    for (const target of part.targetResults ?? []) {
      if (target.type !== "search") throw new Error("Expected search targets only");
      if (target.judgeDegraded || target.searchCompleted === false) {
        gaps.add("Incomplete search or judging");
      }
    }
    const s = part.summary;
    const fields = ["totalPages", "new", "same", "changed", "removed", "error"];
    counts ??= s;
    if (fields.some(k => !Number.isSafeInteger(s[k]) || s[k] < 0 || s[k] !== counts[k])) {
      throw new Error("Missing or inconsistent summary");
    }
    if (s.error || s.changed || s.removed) gaps.add("Check needs review");
    if (!Array.isArray(part.pages)) throw new Error("Missing results");
    for (const page of part.pages) {
      if (typeof page.id !== "string" || !page.id.trim() || seen.has(page.id)) {
        throw new Error("Missing or duplicate result ID");
      }
      seen.add(page.id);
      const decision = page.metadata?.searchStatus;
      if (page.error) gaps.add("Result error");
      if (page.status === "new" && decision === "alert") {
        alerts.push(page);
      } else if (page.status !== "same" ||
                 !["already_seen", "watching", "ignored"].includes(decision)) {
        gaps.add("Unjudged or unexpected result");
      }
    }
    if (part.next == null) {
      if (seen.size !== s.totalPages || alerts.length !== s.new ||
          s.new + s.same + s.error + s.changed + s.removed !== seen.size) {
        throw new Error("Results disagree with summary");
      }
      return { alerts, gaps: [...gaps] };
    }
    // Take only the offset. Never change where the configured client sends its key.
    const offset = new URL(part.next).searchParams.get("skip");
    if (String(seen.size) !== offset || seen.size <= skip || seen.size >= s.totalPages) {
      throw new Error("Missing or inconsistent next offset");
    }
    skip = seen.size;
  }
}
