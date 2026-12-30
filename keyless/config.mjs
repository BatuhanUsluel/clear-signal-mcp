import { readFileSync } from "node:fs";

const { checked, providers } = JSON.parse(
  readFileSync(new URL("./providers.json", import.meta.url), "utf8"),
);
const args = process.argv.slice(2);
const [client, name] = args;
const usage = "Usage: node config.mjs <url|codex|claude|vscode> <exa|firecrawl|keenable|parallel|tavily>";

if (args.length === 0) {
  console.log(`Keyless web search over MCP · checked ${checked}`);
  for (const [id, entry] of Object.entries(providers)) {
    const needs = Object.keys(entry.headers).join(", ") || "URL only";
    console.log(`${id} (${needs}) — ${entry.limit}`);
  }
  console.log(usage);
} else if (
  args.length !== 2 ||
  !["url", "codex", "claude", "vscode"].includes(client) ||
  !Object.hasOwn(providers, name)
) {
  console.error(usage);
  process.exitCode = 1;
} else {
  const { url, headers } = providers[name];
  const pairs = Object.entries(headers);
  if (client === "url") {
    if (pairs.length) {
      console.error("This provider needs a header. Choose codex, claude or vscode.");
      process.exitCode = 1;
    } else {
      console.log(url);
    }
  } else if (client === "codex") {
    console.log(`[mcp_servers.${name}]\nurl = ${JSON.stringify(url)}`);
    if (pairs.length) {
      const fields = pairs.map(([key, value]) => `${JSON.stringify(key)} = ${JSON.stringify(value)}`);
      console.log(`http_headers = { ${fields.join(", ")} }`);
    }
  } else {
    const key = client === "vscode" ? "servers" : "mcpServers";
    const server = { type: "http", url };
    if (pairs.length) server.headers = headers;
    console.log(JSON.stringify({ [key]: { [name]: server } }, null, 2));
  }
}
