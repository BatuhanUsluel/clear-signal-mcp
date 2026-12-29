# Does Codex CLI use MCP 2026-07-28 by default?

**Keep accepting `initialize` over Streamable HTTP.** On Linux ARM64, Codex CLI 0.180.0 could still find a tool after we disabled `initialize` on a local stdio server. Over HTTP the tool disappeared unless we opted in to the newer protocol.

## What broke

We ran each release against a server that accepts both handshakes and a second that requires [MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning). Every client listed the tool on the first server. Here’s what Codex listed on the second, using its default settings.

| Codex CLI | Local process (stdio) | Streamable HTTP |
| --- | --- | --- |
| 0.172.0 | No tool | No tool |
| 0.173.0 | `read_sample` | No tool |
| 0.180.0 | `read_sample` | No tool |

A **405 on GET** appeared even on successful HTTP connections. Check the first JSON-RPC POST. With default settings, Codex requested 2025-06-18 in the `initialize` body, without an `MCP-Protocol-Version` header. With both handshakes enabled, we saw `notifications/initialized` and `tools/list` next. On the stricter server the POST returned HTTP 400 with JSON-RPC error `-32022`.

## Why a local test can pass

Connection sharing turned on by default between [0.172.0](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/features/src/lib.rs#L1819-L1825) and [0.173.0](https://github.com/openai/codex/blob/rust-v0.173.0/codex-rs/features/src/lib.rs#L1816-L1821). [Eligible local servers](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/codex-mcp/src/connection_manager.rs#L757-L763) can start with `server/discover`. With `mcp_connection_sharing = false` in 0.180.0, the local tool disappeared too.

Setting [`mcp_2026_07_28 = true`](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/features/src/lib.rs#L2122-L2149) under `[features]` made HTTP work. With sharing off, the local server still needed [`CODEX_MCP_PROTOCOL_VERSION = "2026-07-28"`](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/rmcp-client/src/protocol_mode.rs#L37-L59) in its configured environment.

## Codex lists the server but shows no tools

**Check the first POST.** If you see `initialize`, check its response as above. If you see no POST, look for spaces in the local server name.

[add-mcp](https://www.npmjs.com/package/add-mcp/v/2.8.0) can [use the catalog title as the name](https://github.com/neon-solutions/add-mcp/blob/36b2c27ec7048d7410f9825d8bdfe25422254885/src/find.ts#L345-L349). TOML allows spaces inside quotes. [Codex CLI rejects them](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/cli/src/mcp_cmd.rs#L1172-L1183). This can also affect [settings shared across editors](https://github.com/dyoshikawa/rulesync/issues/2215).

We installed the same URL under three names. Codex listed all three in separate sessions.

| Name in `config.toml` | First POST | Tools in Codex |
| --- | --- | --- |
| `clear signal web monitoring` | None | 0 |
| `clear-signal-web-monitoring` | `initialize` | 3 |
| `clear-signal` | `initialize` | 3 |

For this server, rename `[mcp_servers."clear signal web monitoring"]` to `[mcp_servers.clear-signal]` if the name is free. Keep its URL and settings together. Review rules that reference the old name. Start a new session and check the tools again. For a fresh install, `add-mcp find` accepts `--name clear-signal`.

[All 18 runs](codex-names.csv) used add-mcp 2.8.0 with Codex CLI 0.172.0, 0.173.0 and 0.180.0 on Linux ARM64. We served one example listing and our MCP handler on an isolated network, used fresh profiles and checked `mcpServerStatus/list` in both test orders. The last column records a separate `codex mcp add` in an empty profile.

In [one registry snapshot](https://github.com/neon-solutions/add-mcp/blob/36b2c27ec7048d7410f9825d8bdfe25422254885/registry.json), 506 of 1,389 Streamable HTTP entries produced names outside the CLI’s allowed character set. We checked those names locally. We didn’t connect to those servers.

## Check the next release

Use a fresh profile for each run. Look for the tool by name in the `mcpServerStatus/list` response from `codex app-server`. Repeat on a test server with `initialize` disabled. Check each transport you ship. If you host the server, count how often clients still open with `initialize`.

The [52 observations](codex-discovery.csv) cover both test orders on Linux ARM64 on 29 December 2026. We used an isolated loopback network and `@modelcontextprotocol/server` 2.6.0 with `legacy` set to `serve` or `reject`. We tested discovery only. Calls, authentication and [Windows](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/rmcp-client/src/rmcp_client.rs#L2136-L2146) need separate checks.

[Run the regression test](README.md#inspect-the-tools) to check how this repository’s handler answers the two request formats. It runs in memory without launching Codex.

You can follow the [Codex request to change the default](https://github.com/openai/codex/issues/63027). If you need to know when a stable release passes the HTTP check, [give Clear Signal that condition](https://tryclearsignal.ai/agents).

> Tell me when stable Codex CLI can list an MCP tool over Streamable HTTP by default on a server that rejects initialize. Ignore preview flags and local stdio changes.
