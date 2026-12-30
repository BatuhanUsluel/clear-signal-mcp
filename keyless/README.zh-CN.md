# 哪些网页搜索 MCP 服务不用注册就能用？

[English](README.md) · [配置和出处（JSON）](providers.json) · 2026 年 12 月 30 日核对

如果客户端只能填一个网址，可以选 Exa、Firecrawl、Keenable 或 Parallel。能设置 HTTP 请求头的话，还可以用 Tavily。下面列的是各家官方文档给出的免密钥用法。给定时任务估算用量时，要分清匿名访问和注册后赠送的额度。

| 服务 | Streamable HTTP 地址 | 哪些情况会受限？ |
| --- | --- | --- |
| [Exa](https://exa.ai/docs/get-started/exa-mcp) | `https://mcp.exa.ai/mcp` | 有[每日上限](https://exa.ai/mcp)。欧盟节点和 Exa Agents 需要身份验证。 |
| [Firecrawl](https://docs.firecrawl.dev/quickstarts/antigravity) | `https://mcp.firecrawl.dev/v2/mcp` | 只开放 Search、Scrape 和 Parse。同一 IP 的[每日请求数或点数](https://docs.firecrawl.dev/rate-limits)用完一项就会停。 |
| [Keenable](https://docs.keenable.ai/guides/keyless-access) | `https://api.keenable.ai/mcp-public` | 搜索和抓取网页共用[同一 IP 的额度](https://docs.keenable.ai/rate-limits)，HTTP 和 MCP 合并计算。除了每秒、每小时的限制，还要看过去 30 天的用量。 |
| [Parallel](https://docs.parallel.ai/integrations/mcp/quickstart) | `https://mcp.parallel.ai/mcp` | 搜索和抓取网页的频率较低。`web_research` 需要登录或提供密钥。 |
| [Tavily](https://docs.tavily.com/documentation/keyless) | `https://mcp.tavily.com/mcp/` | Search 和 Extract 需要加上公开请求头 `X-Tavily-Access-Mode: keyless`。每月 [1,000 点](https://help.tavily.com/articles/8298987937-billing-credits-usage-limits)的免费额度需要注册。 |

## Keenable 每月送 10 万次，不注册也有吗？每月一号重置吗？

不能按[每月 10 万次](https://keenable.ai/pricing)来安排匿名任务。[免密钥用量](https://docs.keenable.ai/guides/keyless-access)按过去 30 天内搜索和抓取网页的标价累计，每天核算一次。公司或宿舍里共用出口 IP 的人也会消耗这笔额度。到了下个月一号，之前 30 天的用量仍然算在内。

如果看到 `keyless_monthly_budget_exhausted`，记下服务返回的重试时间，保留上次查成功的时间。告诉用户哪段时间漏查了，别把请求失败当成“没有新消息”。

## 密钥填在哪儿？配置怎么写？

上面的用法都不需要填 API 密钥。客户端支持直接粘贴网址的话，选前四个中的一个就行。要生成 JSON 或 TOML，可以在仓库根目录用 Node 24 运行下面任意一条命令。最后一个参数换成服务商的英文名，全小写。

```sh
node keyless/config.mjs url keenable
node keyless/config.mjs codex tavily
node keyless/config.mjs claude exa
node keyless/config.mjs vscode firecrawl
```

[脚本](config.mjs)只读同目录的 JSON 文件，只输出所选服务的配置，不会安装软件、联网或改动本机设置。Tavily 需要请求头，所以用 `url` 模式会报错。

先检查有没有同名服务，再把生成的条目合并到 [Codex 的 `config.toml`](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)、[Claude Code 的 `.mcp.json`](https://code.claude.com/docs/en/mcp) 或 [VS Code 的 `.vscode/mcp.json`](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)。即使服务商免密钥，Claude Code 也可能要求你先批准项目里的 MCP 服务。实际搜索时，服务商会收到查询内容。发送资料或设置定时任务前先看服务条款。

## 什么变化会让你换服务或改配置？

- **希望在 GitHub 看到答复。** [公开提问](https://github.com/tryclearsignal/clear-signal-mcp/issues/new?template=search-access.yml)，写下你在等的变化，订阅该问题的回复。问题和你的 GitHub 身份都会公开。
- **希望只有自己的助手收到更新。** 按 [Clear Signal 的说明](https://tryclearsignal.ai/agents.md)提交一条获准分享的查询，只写你关心的公开信息。我们会人工核对，条件满足时把消息和原始链接放进专属订阅里。免费 90 天，请妥善保存返回的 `receipt_token`。

运行上面的配置命令不会帮你提问或订阅。想让搜索服务商代跑定时监测，可以查看 [providers.json](providers.json) 中各家的 `recurring_docs`。搜索免密钥，不代表定时监测也免费。
