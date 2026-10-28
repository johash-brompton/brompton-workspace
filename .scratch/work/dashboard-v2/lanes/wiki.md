# Lane: wiki

Write only `dashboard/v2/src/features/wiki/`.

```ts
export const feature = { id: 'wiki', slot: 'main', order: 30, navLabel: 'Knowledge Base', Component }
```

The shell shows this feature when `section === 'wiki'`.

List `overview.wiki.files`. Filter by `category` and by a local search on title and preview. Selecting a file calls `api.getFile(relPath)` and shows `content`. When `overlay.id === 'wiki-file'`, open `overlay.payload.relPath` the same way. When `immutable` is true, the editor is read-only and the save control is absent. Otherwise Save calls `api.putFile(relPath, content)`.

`relPath` values look like `.wiki/INDEX.md`. Do not write a path that does not start with `.wiki/`. The server rejects `.wiki/raw/`.

Show `overview.layer3.repos` as a short present / missing line under the list. Do not render the rule files.
