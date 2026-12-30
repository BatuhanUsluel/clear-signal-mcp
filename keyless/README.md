# Which search MCP servers work without an API key?

[简体中文](README.zh-CN.md) · [Machine-readable settings and sources](providers.json) · Checked 30 December 2026

If your client accepts **only a remote URL**, you can start with Exa, Firecrawl, Keenable or Parallel. Tavily also offers keyless search if you can set one HTTP header. These are the providers’ documented entry points for light use. There is no fixed number of free searches you can count on across all five.

| Provider | URL for Streamable HTTP | What can stop a job? |
| --- | --- | --- |
| [Exa](https://exa.ai/docs/get-started/exa-mcp) | `https://mcp.exa.ai/mcp` | [Daily limits](https://exa.ai/mcp). The EU server and Exa Agents need authentication. |
| [Firecrawl](https://docs.firecrawl.dev/quickstarts/antigravity) | `https://mcp.firecrawl.dev/v2/mcp` | Only Search, Scrape and Parse. A shared IP can hit either a [daily request or credit limit](https://docs.firecrawl.dev/rate-limits). |
| [Keenable](https://docs.keenable.ai/guides/keyless-access) | `https://api.keenable.ai/mcp-public` | Search and fetch share [IP limits](https://docs.keenable.ai/rate-limits) across HTTP and MCP. There are per-second and hourly caps, plus a rolling 30-day budget. |
| [Parallel](https://docs.parallel.ai/integrations/mcp/quickstart) | `https://mcp.parallel.ai/mcp` | Search and fetch run at reduced rates. `web_research` requires sign-in or a key. |
| [Tavily](https://docs.tavily.com/documentation/keyless) | `https://mcp.tavily.com/mcp/` | For Search and Extract, include `X-Tavily-Access-Mode: keyless`. The value is public. The [1,000 monthly credits](https://help.tavily.com/articles/8298987937-billing-credits-usage-limits) are for a free account. |

## Can I use Keenable’s 100,000 requests a month without registering?

Don't plan a job around that figure. The [100,000-request offer](https://keenable.ai/pricing) and the [keyless allowance](https://docs.keenable.ai/guides/keyless-access) use different rules. Keenable checks the cost of the last 30 days of keyless use once a day. Other users on the same network can use that pool too. Waiting for the first of next month may change nothing.

If the tool returns `keyless_monthly_budget_exhausted`, save the retry time. Leave the last successful check unchanged and tell the caller which interval you missed. A failed search gives you no basis for reporting “nothing changed.”

## Print one connection

You can copy a URL above. For a client that needs JSON or TOML, run one of these from the root of this repository with Node 24. Replace the provider with any name in the table, in lowercase.

```sh
node keyless/config.mjs url keenable
node keyless/config.mjs codex tavily
node keyless/config.mjs claude exa
node keyless/config.mjs vscode firecrawl
```

[The script](config.mjs) reads only the adjacent JSON file and prints to standard output. It installs nothing, sends no queries and includes only the server you choose. The URL command refuses Tavily because the header would be lost.

Merge one entry into your existing [Codex `config.toml`](https://learn.chatgpt.com/docs/extend/mcp?surface=cli), [Claude Code `.mcp.json`](https://code.claude.com/docs/en/mcp) or [VS Code `.vscode/mcp.json`](https://code.visualstudio.com/docs/agents/reference/mcp-configuration). Check for an existing server with that name first. Claude Code can still ask you to approve a project server before using it. When you use a tool, the provider receives your query. Check its terms before sending data or scheduling repeated calls.

## Which change would make you switch?

If a provider changes a rule you rely on, where would you want the answer?

- **On GitHub.** [Ask for a public update](https://github.com/tryclearsignal/clear-signal-mcp/issues/new?template=search-access.yml). Write the future change that matters to you and subscribe to replies. Anyone can read the question.
- **In a private feed.** [Create a Clear Signal watch](https://tryclearsignal.ai/agents.md) with your own authorized description of a public change. Our team checks sources and posts matches with original links. Free for 90 days. Save the returned `receipt_token` privately.

The setup commands do neither. If you want the search provider to run a recurring check itself, see `recurring_docs` for each provider in [providers.json](providers.json). Keyless search does not imply free hosted monitoring.
