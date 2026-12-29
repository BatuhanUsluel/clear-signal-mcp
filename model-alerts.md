# How to monitor LLM API price changes and model retirements

**Check the models you use before you subscribe to a feed.** On December 29, 2026, we checked 109 entries in [AI Token Cost](https://aitokencost.dev/ai-api-price-changes/feed.xml) and 50 in [AI Deprecations](https://aideprecations.com/atom.xml). Both feeds mentioned `gpt-4o-mini`. Neither mentioned `gpt-4o-mini-tts`, the one with the earlier deadline.

| OpenAI API model | Notice | Scheduled shutdown |
| --- | --- | --- |
| `gpt-4o-mini-tts` | October 1, 2026 | January 6, 2027 |
| `gpt-4o-mini` | October 14, 2026 | January 14, 2027 |

[OpenAI’s table](https://developers.openai.com/api/docs/deprecations) lists the affected snapshots too. The oldest entry in that day’s AI Deprecations feed was dated October 10. Its [full inventory](https://aideprecations.com/data.json) still listed both models. Using January 14 for both would leave a voice client eight days late.

## Check your own model IDs

Start with the host that actually serves the request. A self-hosted speech server can also accept `tts-1`. OpenAI’s deadline applies only to calls covered by its notice.

Save [AI Deprecations’ data.json](https://aideprecations.com/data.json) as `data.json`. With [jq](https://jqlang.org/), match the provider and exact model ID locally.

```sh
jq --arg host openai --arg id gpt-4o-mini-tts '
  [.models[] | select(.provider == $host and .model_id == $id)
   | {announced, shutdown, source_url}]
' data.json
```

Check the original notice before acting. An empty array means this file has no exact match. If several rows match, check which region, endpoint and operation each covers. Keep private deployment names and usage logs on your side.

## Track the price you pay

On December 29, Google listed these prices for `gemini-3.6-flash` on the [Gemini Developer API](https://aistudio.google.com/docs/pricing#gemini-3.6-flash), in US dollars per million uncached input tokens.

| Tier | Through Dec 31, 2026 | From Jan 1, 2027 |
| --- | ---: | ---: |
| Standard | $0.75 | $1.50 |
| Batch | $0.375 | $0.75 |

The new Batch rate equals the old Standard rate. Comparing those two cells hides a doubling in both tiers.

You can price an old run again without sending any prompts. Say a Batch job used 4 million uncached input tokens and 400,000 output tokens, including thinking. The listed output rate goes from $1.875 to $3.75 per million.

- December 31 costs `4 × $0.375 + 0.4 × $1.875` = **$2.25**.
- January 1 costs `4 × $0.75 + 0.4 × $3.75` = **$4.50**.

Use the same counts both times. Include caching or tool charges separately if they apply.

## Follow future changes

1. Add the [price feed](https://aitokencost.dev/ai-api-price-changes/feed.xml) and [deprecation feed](https://aideprecations.com/atom.xml) to an Atom reader. Both are public. Keep checking the providers’ tables, especially after adding a model or missing a run.
2. Separate when you saw a notice from when it takes effect. Compare entry IDs and contents. The price feed’s `updated` field said December 25. Three entries inside it had `updated` dates of December 29.
3. Send one alert per confirmed change to a model you use. Include the source, the affected plan and the effective date. Keep a record so a second feed stays quiet. Check again if the provider edits or withdraws the notice.

For a single price table, a scheduled check may be enough. A postponement can appear in a changelog or a support article first. Here’s a rule for your own agent or [a Clear Signal watch](README.md#create-read-and-stop-a-watch).

> Tell me if OpenAI moves or cancels the January 6, 2027 shutdown of `gpt-4o-mini-tts`. Include the original notice and the update. Ignore changes to the text model and reminders that repeat the same date.

Sources checked December 29, 2026. Inventory by [AI Deprecations](https://aideprecations.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
