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

## Check the next release

Use a fresh profile for each run. Look for the tool by name in the `mcpServerStatus/list` response from `codex app-server`. Repeat on a test server with `initialize` disabled. Check each transport you ship. If you host the server, count how often clients still open with `initialize`.

The [52 observations](codex-discovery.csv) cover both test orders on Linux ARM64 on 29 December 2026. We used an isolated loopback network and `@modelcontextprotocol/server` 2.6.0 with `legacy` set to `serve` or `reject`. We tested discovery only. Calls, authentication and [Windows](https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/rmcp-client/src/rmcp_client.rs#L2136-L2146) need separate checks.

[Run the regression test](README.md#inspect-the-tools) to check how this repository’s handler answers the two request formats. It runs in memory without launching Codex.

You can follow the [Codex request to change the default](https://github.com/openai/codex/issues/63027). If you need to know when a stable release passes the HTTP check, [give Clear Signal that condition](https://tryclearsignal.ai/agents).

> Tell me when stable Codex CLI can list an MCP tool over Streamable HTTP by default on a server that rejects initialize. Ignore preview flags and local stdio changes.
