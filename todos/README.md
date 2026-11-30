# Personal to-do

The dashboard To do tab stores its list in `.scratch/todos/tasks.json`. That file is created on the first save. Git tracks this folder and ignores the task file.

## Store

`store.mjs` exports `listTasks`, `createTask`, `updateTask`, and `deleteTask`. Tests call `createTodoStore(directory)` so those operations use a temporary folder.

A task has `id`, `title`, `notes`, `status`, `plannedFor`, `createdAt`, `updatedAt`, `completedAt`, `origin`, `time`, `durationMin`, `nextStep`, `order`, and `startedAt`.

- `title` is required. The store trims it and keeps at most 200 characters.
- `notes` are plain text, at most 20,000 characters.
- `status` is `todo`, `doing`, or `done`.
- `plannedFor` is a real `YYYY-MM-DD` date, or empty.
- `completedAt` is set when the status becomes `done`, and cleared when the task moves back to To do or Doing.
- `origin` is `manual` when the page creates the task.
- `time` is a start time as `HH:MM` (00:00 to 23:59), or empty. A task with a time is a meeting or a fixed appointment, typed by hand.
- `durationMin` is the length of a timed item in whole minutes, 5 to 480, or `null`.
- `nextStep` is one line of plain text, at most 200 characters, saying where to pick the task up.
- `order` is any finite number, or `null`. Lists sort by it, lowest first; tasks without one follow in the order they were created.
- `startedAt` is set when the status becomes `doing`, and cleared when the task moves to To do or Done. A client cannot send it.

The last five fields are optional and additive. The V1 page (`public/todos.js`) sends only `title`, `notes`, `status`, and `plannedFor`; the store copies the stored task before applying a patch, so a V1 save leaves the other fields as they were. The store allows several `doing` tasks; the V2 view keeps only one in focus by pausing the others when a task starts.

A save writes those fields and drops any other field. Writes run one at a time: the store writes a temporary file in the same folder, then renames it to `tasks.json`.

## HTTP

`routes.mjs` maps the store onto `GET /api/todos`, `POST /api/todos`, `PATCH /api/todos/:id`, and `DELETE /api/todos/:id`. A create that comes through the route always stores `origin` as `manual`. The route does not import ticket, Jira, or session modules.

The screen lives in `public/todos.js` and `public/todos.css`. The dashboard serves that folder at `/todos/`. Dashboard V2 has its own view in `dashboard-v2/src/todos/` on the same routes.

A task write sends no `/api/events` message: the server watches `.scratch/work/`, `.wiki/` and `.cursor/rules/`, not `.scratch/todos/`. An open page picks up another tab's changes when its window regains focus.

## Later agent hatch

A later command can call `createTask` in this process, with `origin` set to `agent` and a plain `sourceNote` string. Until that command exists, `createTask` drops `sourceNote`. A scout run can write under `.wiki/` and `.scratch/work/`. `.scratch/todos/` is outside that list until a future command includes it.
