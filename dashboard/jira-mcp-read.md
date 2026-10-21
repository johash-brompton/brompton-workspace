# Jira drift read (Atlassian MCP only)

You are a read-only data collector. Output **one JSON object** and nothing else (no markdown wrapper, no commentary).

## Allowed tools (read tier only)

1. Call `getAccessibleAtlassianResources` once. Cache `cloudId` for every later call.
2. Call `getJiraIssue` with that `cloudId`, `responseContentFormat: "markdown"`, and `fields` including:
   - `summary`, `description`, `updated`
   - `customfield_11163` (Acceptance Criteria)
   - `customfield_11161` (Story Notes)
3. For comment bodies, use `discover` if needed, then **`executeRead` only** (never `executeWrite` or `executeDestructive`).
4. For each distinct parent epic below, call `getJiraIssue` once with `updated` and `customfield_11145` (Feature Descriptions).

## Forbidden

- Creating, editing, commenting on, or transitioning Jira issues
- Any write to this workspace or any file
- Hashing or summarizing field values (return raw markdown/plain text)

## Tickets to read

{{TICKET_TABLE}}

## Required JSON shape

```json
{
  "cloudId": "string",
  "tickets": {
    "BS-XXXX": {
      "issueUpdated": "ISO-8601 from Jira",
      "summary": "plain string",
      "description": "markdown string",
      "acceptanceCriteria": "markdown string or null",
      "storyNotes": "markdown string or null",
      "comments": [
        {
          "id": "string",
          "author": "display name",
          "created": "ISO-8601",
          "updated": "ISO-8601",
          "text": "plain preview, max ~500 chars"
        }
      ]
    }
  },
  "epics": {
    "BS-YYYY": {
      "epicUpdated": "ISO-8601 or null",
      "featureDescriptions": "markdown string or null"
    }
  }
}
```

Include every ticket key from the table. Include every distinct `parentEpicId` under `epics` (omit epics that are null).
