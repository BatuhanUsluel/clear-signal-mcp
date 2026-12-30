// Offline example. This source promises one complete page strictly after the cursor,
// oldest first. IDs use the ASCII alphabet below and never repeat in a page.
export function checkBatch(reply, cursor) {
  if (reply?.isError === true) throw new Error("MCP tool failed");
  const items = reply?.structuredContent?.meetings;
  if (!Array.isArray(items)) throw new Error("Expected a meetings array");
  if (!items.length) return { fire: false };
  const ids = new Set([cursor]);
  for (const item of items) {
    const id = item?.id;
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id) || ids.has(id)) {
      throw new Error("Bad or repeated meeting ID");
    }
    ids.add(id);
  }
  return { fire: true, state: { cursor: items.at(-1).id } };
}

if (import.meta.main) {
  const { deepStrictEqual, throws } = await import("node:assert/strict");
  const page = (...ids) => ({ structuredContent: { meetings: ids.map(id => ({ id })) } });
  const errors = [
    { isError: true },
    { ...page(), isError: true },
    { ...page("B"), isError: true },
    { content: [{ type: "text", text: "OK" }] },
    { structuredContent: {} },
    { structuredContent: { meetings: null } },
    { structuredContent: { meetings: "" } },
    { structuredContent: { meetings: [{}] } },
    page(""),
    page("B", "B"),
    page("A"),
    page("", "B"),
  ];
  for (const bad of errors) {
    throws(() => checkBatch(bad, "A"), /MCP tool failed|Expected a meetings array|Bad or repeated meeting ID/);
  }
  console.log("Failed checks caught", errors.length);
  for (const [name, reply, expected] of [
    ["No results", page(), { fire: false }],
    ["No results, explicit success", { ...page(), isError: false }, { fire: false }],
    ["One item", page("B"), { fire: true, state: { cursor: "B" } }],
    ["Two items", page("B", "C"), { fire: true, state: { cursor: "C" } }],
  ]) {
    const result = checkBatch(reply, "A");
    deepStrictEqual(result, expected);
    console.log(name, result);
  }
  // Two limits. Valid-looking data can be stale or arrive in the wrong order.
  deepStrictEqual(checkBatch(page("C", "B"), "A").state, { cursor: "B" });
  deepStrictEqual(checkBatch(page("Z"), "A").state, { cursor: "Z" });
}
