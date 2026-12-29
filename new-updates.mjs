// Pass a successful read_watch result (structuredContent) or an HTTP feed.
// The feed is newest first. Return pending changes in the order they were posted.
export function newUpdates(feed, delivered = []) {
  if (feed?.status !== "active" || !Array.isArray(feed.updates)) {
    throw new Error("Expected an active watch feed");
  }
  const key = ({ posted_at, source_url, change }) => {
    if (![posted_at, source_url, change].every((s) => typeof s === "string" && s.length)) {
      throw new Error("Incomplete update");
    }
    return JSON.stringify([posted_at, source_url, change]);
  };
  const seen = new Set(delivered.map(key));
  return feed.updates.toReversed().filter((update) => {
    const id = key(update);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

if (import.meta.main) {
  // Historical Postman example. These are simulated checks and delivery times.
  const announcement = {
    checked_at: "2026-01-31T12:00:00Z",
    source_url: "https://blog.postman.com/new-capabilities-march-2026/",
    skipped: "The announcement does not settle who keeps edit access on existing Free teams.",
  };
  const match = {
    posted_at: "2026-04-01T12:00:00Z",
    source_url: "https://learning.postman.com/docs/administration/free-and-solo",
    change: "On an existing multi-person Free team, one admin keeps Editor access to shared workspaces. The other members have read-only access.",
  };
  const feed = { status: "active", last_check: announcement, updates: [] };
  const delivered = [];
  console.log("Announcement", newUpdates(feed, delivered));
  console.log("Last check", feed.last_check.skipped);
  feed.last_check = { checked_at: match.posted_at, source_url: match.source_url };
  feed.updates.push(match);
  const pending = newUpdates(feed, delivered);
  console.log("Confirmed change", pending);
  // Simulate successful delivery. In a real client, save only after each handoff succeeds.
  delivered.push(...pending);
  console.log("Same feed next week", newUpdates(feed, delivered));
}
