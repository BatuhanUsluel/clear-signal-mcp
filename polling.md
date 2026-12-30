# Can you use Parallel, Firecrawl or Exa without a webhook?

**Yes for Parallel and Firecrawl. Exa’s standalone `POST /monitors` requires one at creation.** All three let an agent read earlier results over HTTPS. A laptop can catch up after days offline.

Say you need to catch the next change to editing rights on a free plan. The first notice might appear on a pricing page, a forum or a help site.

## Which API should I use?

| Need | How to start | How to catch up |
| --- | --- | --- |
| Describe a change and get an event ID per detection | [Parallel](https://docs.parallel.ai/api-reference/monitor/create-monitor) · `POST /v1/monitors` with `type: "event_stream"`, `frequency` and `settings.query` | [List events](https://docs.parallel.ai/api-reference/monitor/list-monitor-events) with `GET /v1/monitors/{id}/events?include_completions=true`. Follow `next_cursor` as `cursor`. |
| Choose the searches and decide what counts | [Firecrawl](https://docs.firecrawl.dev/api-reference/endpoint/monitor-create) · `POST /v2/monitor` with a name, schedule and search target. Set the queries and a goal for judging results. | [List checks](https://docs.firecrawl.dev/api-reference/endpoint/monitor-checks-list) with `GET /v2/monitor/{id}/checks`. Page with `offset`. [Read each check](https://docs.firecrawl.dev/api-reference/endpoint/monitor-check-get) at `/v2/monitor/{id}/checks/{checkId}` using `skip`. |
| Read an existing Exa monitor | [Exa](https://exa.ai/docs/reference/monitors/create-a-monitor) · `POST /monitors` requires a public HTTPS webhook for both search and URL monitors | [List runs](https://exa.ai/docs/reference/monitors/runs/list-runs) with `GET /monitors/{id}/runs`. While `hasMore` is true, pass `nextCursor` as `cursor`. |

Exa has a separate [Websets API](https://exa.ai/docs/websets/api/monitors/create-a-monitor). If you’re maintaining a collection of results, you can schedule a search on an existing Webset and [poll its runs](https://exa.ai/docs/websets/api/monitors/runs/list-monitor-runs) without a webhook.

At [Clear Signal](https://tryclearsignal.ai/agents) we check by hand whether a change meets your rule. A watch is free for 90 days and has no fixed check schedule. Send a public `query` to `POST /api/v1/watches`. Use the returned bearer token privately with `GET /api/v1/watches/receipt`. If `last_check` is null, there’s no check on record.

## Can I deduplicate by URL?

No. GitHub [announced a fee for self-hosted runners](https://blog.github.com/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/) and posted the postponement on the same page. Send a correction to anyone who got the original alert. A new subscriber needs only the [current rule](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

A team planning runner capacity may want GitHub’s June 2026 proposals for [tracking peak usage](https://github.com/github/roadmap/issues/1246) and [limiting concurrent jobs](https://github.com/github/roadmap/issues/1248). Both mention future pricing. Neither sets a price or date, so a watch for a confirmed charge should stay quiet.

Keep a checkpoint per monitor. Work back to it, deliver new results oldest first and record each successful handoff. Flag a gap if you can’t reach it. Revisit pending runs.

- **Parallel** · Send `x-api-key`. Deduplicate by `event_id`. [Completions](https://docs.parallel.ai/monitor-api/monitor-events) mean no detection. Errors and completions have no event ID. Check warnings. History covers roughly 300 executions.
- **Firecrawl** · Use a bearer API key. Keep check and page IDs. [Search](https://docs.firecrawl.dev/features/monitoring-web-scale) finds new URLs. Use a scrape or crawl target to catch edits on known pages. Default retention is 30 days.
- **Exa** · Use a bearer API key. Save run IDs and [check each status](https://exa.ai/docs/reference/monitors/runs/get-a-run) before relying on the output. For [URL monitors](https://exa.ai/docs/monitors/url-monitors), the list embeds only 25 results per run. While `output.hasMore`, use `output.nextCursor` as `cursor` on `GET /monitors/{id}/runs/{runId}`. Leave `hasChange` unset throughout so you see errors. Check each `error.tag` even on completed runs. A diff-limit error advances the baseline.
- **Clear Signal** · [Compare time, source and change together](README.md#poll-without-a-webhook). [Try it on Postman’s plan change](README.md#how-to-track-competitor-pricing-changes).

## Can a feed return HTTP 200 and still miss a change?

Yes. GitHub moved its Packages billing document twice. On December 29, 2026, the [first](https://github.com/github/docs/commits/main/content/billing/managing-billing-for-your-products/managing-billing-for-github-packages/about-billing-for-github-packages.md.atom), [second](https://github.com/github/docs/commits/main/content/billing/managing-billing-for-your-products/about-billing-for-github-packages.md.atom) and [current](https://github.com/github/docs/commits/main/content/billing/concepts/product-billing/github-packages.md.atom) Atom feeds all returned HTTP 200 with the same title. Only the current one included the [restored notice about free container storage](https://github.com/github/docs/commit/3152e017397df2529eb94cf36fcc17893636f310). Filtering titles for `GHCR` would have missed it too.

Check that the feed still points to the right file. On [GitHub Docs](https://docs.github.com/en/billing/concepts/product-billing/github-packages#free-use-of-github-packages), follow **Make a contribution**. Compare the path after `blob/main/` with the one after `commits/main/` in the feed. If it changed, replace the path, keep the `.atom` suffix and review the missing period.

GitHub [considers these Atom feeds unsupported](https://github.com/github/docs/issues/38439#issuecomment-2936837334). For a scheduled check, fetch the **article** with `Accept: text/markdown` and follow redirects. Both old addresses returned the current terms that way. [Try the oldest one](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-packages/about-billing-for-github-packages).

[Save the OPML file](https://raw.githubusercontent.com/tryclearsignal/clear-signal-mcp/main/polling/github-billing.opml) for GHCR and self-hosted runners. Give each feed a name in your reader. To track just a fee or usage limit, [edit this GHCR watch in Clear Signal](https://tryclearsignal.ai/#draft=Tell%20me%20if%20GitHub%20announces%20a%20charge%20or%20a%20new%20limit%20for%20storing%20private%20images%20on%20GHCR%20or%20pulling%20them%20outside%20GitHub%20Actions.%20Include%20the%20start%20date%20if%20known.%20Ignore%20other%20packages%20and%20Actions%20artifacts.).

## Why did Firecrawl return 25 of 26 results with `next: null`?

A completed check can be partly downloaded. We simulated a judged search with `maxResults: 30`. The default is 10. The first 25 rows were repeats. The only alert was on the second page.

| Local HTTP responses | Default SDK call | Explicit pagination |
| --- | --- | --- |
| 200, 200 | 26 rows, one alert | 26 rows, one alert |
| 503 on page one | Error | Error |
| 200, then 503 | 25 rows, zero alerts, no next page | Error |

In the last case, `summary.totalPages` was 26 and `summary.new` was 1. Both [JavaScript 4.61.0](https://cdn.jsdelivr.net/npm/firecrawl@4.61.0/package.json) and [synchronous Python 4.63.0](https://pypi.org/project/firecrawl-py/4.63.0/) returned the partial data. In the [JavaScript client](https://cdn.jsdelivr.net/npm/firecrawl@4.61.0/dist/index.js), `followPages` can stop after an error and `getMonitorCheck` clears `next`. Other causes are possible. See the [proposed Python fix](https://github.com/firecrawl/firecrawl/pull/6435) and a [related Elixir report](https://github.com/firecrawl/firecrawl/issues/6189).

One search target returns at most 50 results. Use `limit: 100` and follow `skip` from each `next`, including when multiple targets share a check. In Python, pass `pagination_config=PaginationConfig(auto_paginate=False)`.

```js
const part = await client.getMonitorCheck(monitorId, checkId, {
  autoPaginate: false, skip: 0, limit: 100,
});
```

The [full reader](polling/read-alerts.mjs) checks IDs, offsets and totals for an unfiltered, judged search check. On a temporary read failure, keep the checkpoint and retry with backoff. Review inconsistent data before advancing. If the check itself was partial or a result was [skipped](https://docs.firecrawl.dev/features/monitoring-web-scale#statuses-and-dedup), deliver the alerts you have and record the gap separately. Repeatedly downloading that check won’t fill the gap.

## Reproduce the failure

Run either test from the repository root. We used published clients and a loopback server with synthetic responses on 29 December 2026. Only the dependency install needs network access. We checked the API references without running paid monitors.

[JavaScript](polling/check-26.mjs) with Node 24 and npm

```sh
scratch=$(mktemp -d) &&
cp polling/check-26.mjs polling/read-alerts.mjs "$scratch/" &&
(
  cd "$scratch" &&
  npm --prefix . install --ignore-scripts --no-audit --no-fund --no-save firecrawl@4.61.0 &&
  NO_PROXY=127.0.0.1 node check-26.mjs
)
```

[Python](polling/check-26.py) with uv

```sh
NO_PROXY=127.0.0.1 uv run --no-project --python 3.12 --with firecrawl-py==4.63.0 python -I polling/check-26.py
```
