# Jira updated-time probe (read-only)

Return when each issue below was last updated. Make two calls, then output one JSON object once, nothing else.

1. `getAccessibleAtlassianResources` once, for the `cloudId`.
2. `searchJiraIssuesUsingJql` once with `jql: "key in ({{KEYS}})"`, `fields: ["updated"]`, `maxResults: 100`.
   If Jira rejects the JQL because a key does not exist, drop that key, list it under `missing`, and search once more.

Any key the search did not return goes under `missing`; never give it a null date.

Do not read comments, descriptions, or any other field. Do not write anything.

Output exactly:

{"updated":{"BS-1234":"<updated value from Jira>"},"missing":["BS-0000"]}

If a call fails, output only: {"error":"one sentence naming the failed call"}
