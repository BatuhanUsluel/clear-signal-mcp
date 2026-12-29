# How to monitor API deprecations without reading every changelog

A Shopify request can return HTTP 200 after the version you asked for has gone away. Check the `X-Shopify-API-Version` response header. If it differs from the version in your request URL, Shopify served a newer version.

For deprecated fields and calls your app still makes, start with [Shopify’s Dev Dashboard alerts](https://shopify.dev/docs/api/usage/versioning#deprecation-practices). For a **version deadline**, put a reminder on your calendar now. To find out if the date moves, watch just that version’s row.

## Set an alert for one Shopify version

These instructions use [changedetection.io 0.71.5](https://pypi.org/project/changedetection.io/0.71.5/) on your own server. We checked the English schedules on December 29, 2026.

1. Enter [Shopify’s schedule](https://shopify.dev/docs/api/usage/versioning) as the URL. Choose **Edit first, then watch**. Under **Request**, select **Basic fast Plaintext/HTTP Client**.
2. Under **Filters & Triggers**, paste this line into **CSS/JSONPath/JQ/XPath Filters**. Replace `2026-04` with your version.

   ```text
   xpath:let $r := //tr[normalize-space(*[1]) = '2026-04'] return (concat('Rows: ', count($r)), $r/*[not(normalize-space(.) = ('Latest stable', 'Stable'))])
   ```

3. If you need a new destination, set it up under **Notifications**. Click **Send test notification**, then **Add to list**. Save the watch. After the first check, open **Preview** and compare it with this example for `2026-04`.

   ```text
   Rows: 1
   2026-04
   April 1, 2026
   April 16, 2027 15:00 UTC
   ```

**Plan to finish before April 1, 2027.** The first date above is the release. The second is the end of access. The [release notes](https://shopify.dev/changelog/release-notes/2026-04) promise production availability until at least April 1, 2027 at 15:00 UTC. Don’t build the migration plan around the extra 15 days.

The filter ignores a switch from “Latest stable” to “Stable”. It still picks up “Unsupported”, a missing date or a row that disappears. If you get a fetch error, fix that first. A test notification only checks delivery.

- **Rows: 0** means no row matched. Check whether the version has aged out, then check the response header and the original table.
- **Rows: 2** means two rows matched. Look for a second table before trusting either date.

## LinkedIn Marketing API

Find the six digits in your `LinkedIn-Version` request header. Use [LinkedIn’s migration schedule](https://learn.microsoft.com/en-us/linkedin/marketing/integrations/migrations) as the URL in step 1. Replace `202604` below, keeping the space just before the closing quote. Otherwise a longer number can match too.

```text
xpath:let $r := //tr[contains(normalize-space(*[1]), 'version 202604 ')] return (concat('Rows: ', count($r)), $r)
```

Check for one row with an **April 15, 2027** sunset for `202604`. If you see [HTTP 426](https://learn.microsoft.com/en-us/linkedin/marketing/error-responses), check which version your client actually sent. In [one n8n incident](https://community.n8n.io/t/linkedin-node-fails-with-nonexistent-version-20250401-in-n8n-cloud-2-15-x/288332), the connector chose the version.

## GitHub REST API

Read your `X-GitHub-Api-Version` request header. Use [GitHub’s version table](https://docs.github.com/en/rest/about-the-rest-api/api-versions) as the URL. The example should give one row with **March 10, 2028** as the end of support. For `2026-03-10`, the table said “Not yet scheduled” when we checked.

```text
xpath:let $r := //tr[normalize-space(*[1]) = '2022-11-28'] return (concat('Rows: ', count($r)), $r)
```

A request pinned to a retired version can return HTTP 410. Without a version header, GitHub switches to the next oldest supported version. Don’t wait for a `Sunset` header to start planning. GitHub sends warnings as retirement approaches.

## What these filters miss

We ran [102 checks on saved pages](api-version-checks.csv) through changedetection.io. A filter that returned only the row raised a filter error when that row disappeared. Returning the count as well changed the snapshot to `Rows: 0` instead.

Adding tutorial text inside the row also triggered a change. A revised deadline in a paragraph outside the table went unnoticed. The CSV compares snapshot text, including cases with no matching row on the first check (“No baseline”) or on the second (“No match”). We didn’t test notification delivery.

## When there’s no shutdown date to watch yet

HubSpot’s [v4 notice](https://developers.hubspot.com/changelog/deprecating-support-for-hubspot-v4-apis) says to migrate before March 30, 2027. Its [broader migration guide](https://developers.hubspot.com/docs/api-reference/legacy/migration-guide) mentions September 2027 for legacy versions. Neither tells you when a v4 request will start failing. Use the earlier date for migration and look separately for a shutdown announcement.

> Tell me if HubSpot sets or changes a shutdown date for its v4 APIs. Ignore reminders about the end of support.

[Edit this watch](https://tryclearsignal.ai/#draft=Tell%20me%20if%20HubSpot%20sets%20or%20changes%20a%20shutdown%20date%20for%20its%20v4%20APIs.%20Ignore%20reminders%20about%20the%20end%20of%20support.) or [set it up from an agent](https://tryclearsignal.ai/agents.md). Opening the draft leaves it unsent. Our team reads the public wording and posts matches with sources to a private feed you check. Each free watch lasts 90 days. For a longer migration, set a reminder to start a new watch when this one expires.
