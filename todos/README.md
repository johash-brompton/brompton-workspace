# Personal to-do

The dashboard To do tab stores its list in `.scratch/todos/tasks.json`. That file is created on the first save. Git tracks this folder and ignores the task file.

## Store

`store.mjs` exports `listTasks`, `createTask`, `updateTask`, and `deleteTask`. Tests call `createTodoStore(directory)` so those operations use a temporary folder.

A task has `id`, `title`, `notes`, `status`, `plannedFor`, `createdAt`, `updatedAt`, `completedAt`, and `origin`.

- `title` is required. The store trims it and keeps at most 200 characters.
- `notes` are plain text, at most 20,000 characters.
- `status` is `todo`, `doing`, or `done`.
- `plannedFor` is a real `YYYY-MM-DD` date, or empty.
- `completedAt` is set when the status becomes `done`, and cleared when the task moves back to To do or Doing.
- `origin` is `manual` when the page creates the task.

A save writes those fields and drops any other field. Writes run one at a time: the store writes a temporary file in the same folder, then renames it to `tasks.json`.

## HTTP

`routes.mjs` maps the store onto `GET /api/todos`, `POST /api/todos`, `PATCH /api/todos/:id`, and `DELETE /api/todos/:id`. A create that comes through the route always stores `origin` as `manual`. The route does not import ticket, Jira, or session modules.

The screen lives in `public/todos.js` and `public/todos.css`. The dashboard serves that folder at `/todos/`.

## Later agent hatch

A later command can call `createTask` in this process, with `origin` set to `agent` and a plain `sourceNote` string. Until that command exists, `createTask` drops `sourceNote`. A scout run can write under `.wiki/` and `.scratch/work/`. `.scratch/todos/` is outside that list until a future command includes it.
