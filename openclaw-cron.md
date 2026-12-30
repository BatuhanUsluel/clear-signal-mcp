# How to stop OpenClaw cron from spending tokens when nothing changed

A job that runs every ten minutes can start the model 1,008 times a week for one alert. `NO_REPLY` suppresses delivery after the model runs. To save the model turn, give the job a [condition](https://github.com/openclaw/openclaw/blob/v2026.12.23/docs/automation/cron-jobs/schedules.md?plain=1#L224-L283) with `--trigger-script`.

A [weekly report from nine monitors](https://github.com/Nadavb77/cognition-intel/blob/03985e7ff7c8082850289633cfd7403ef32fa740/01%20-%20Weekly%20Digests/2026-08-30%20-%20Weekly%20AI%20Coding%20Agents%20Digest.md#L13-L28) shows why a failed check matters. Five monitors found nothing important. Three failed to summarize changes. One showed no completed check.

## Is the source quiet or did the read fail?

A tool can [return an error without throwing](https://github.com/openclaw/openclaw/blob/v2026.12.23/docs/tools/code-mode/output.md?plain=1#L202-L206). In the [meeting example](https://github.com/openclaw/openclaw/blob/v2026.12.23/docs/automation/cron-jobs/schedules.md?plain=1#L287-L302), an error with no data looked quiet. An error with stale data would have started the agent. We tested both with simulated replies and OpenClaw 2026.12.23’s headless script runner. In the [results](openclaw-results.csv), “admit” means the condition would start the agent.

Keep the whole reply and check it before reading the list.

```js
if (reply?.isError === true) throw new Error("MCP tool failed");
const items = reply?.structuredContent?.meetings;
if (!Array.isArray(items)) throw new Error("Expected a meetings array");
if (!items.length) return { fire: false };
```

[Try it offline](openclaw-check.mjs) with `node openclaw-check.mjs` on Node 24. It checks IDs and assumes one complete page, oldest first, after the cursor. A valid list can still be stale or out of order.

Before [editing a condition](https://github.com/openclaw/openclaw/blob/v2026.12.23/docs/automation/cron-jobs/schedules.md?plain=1#L279-L305), note your last delivered item. Changing the script resets saved state. Use `--tools` to allow only the read tools you need. A condition gets five calls and 30 seconds.

## Did my OpenClaw job run?

Set `id` to the job ID. Compare these before and after one scheduled check. Keep the output private.

```sh
openclaw automations get "$id" --json
openclaw automations runs "$id" --limit 3 --json
```

| What changed | What you know |
| --- | --- |
| `state.lastTriggerEvalAtMs` stayed the same | No new condition check recorded. |
| It advanced, `state.lastRunAtMs` didn't, and no run appeared | The condition returned quiet. Check whether it validates the source reply. |
| New error with `triggerFired: false` | Inspect the condition and its source. |
| `state.lastTriggerFireAtMs` advanced | The condition fired. Check delivery separately. |

Compare timestamps. The [evaluation count](https://github.com/openclaw/openclaw/blob/v2026.12.23/src/cron/service/timer-trigger.ts#L41-L54) moves on failures too. A quiet check [resets the error count](https://github.com/openclaw/openclaw/blob/v2026.12.23/src/cron/service/timer-outcomes.ts#L694-L708) and can leave an older error visible.

## My cursor moved but Slack got nothing

With required delivery, a failed send [holds the new cursor back](https://github.com/openclaw/openclaw/blob/v2026.12.23/src/cron/service/timer-trigger.ts#L56-L76). Intentional silence and best-effort delivery can [count as success](https://github.com/openclaw/openclaw/blob/v2026.12.23/src/cron/completion-status.ts) without a message arriving. Check the destination and the run's [`deliveryStatus` and `deliverySuppressionReason`](https://github.com/openclaw/openclaw/blob/v2026.12.23/src/cron/store/run-history-read.worker.ts#L16-L45). If the cursor passed an item, look it up in the source and confirm it's missing from the destination before retrying it once.

For a [Clear Signal feed](README.md#poll-without-a-webhook), track delivered updates in your private client. A new `last_check` alone doesn't mean there was a match. Keep the receipt key out of prompts, scripts and trigger state.
