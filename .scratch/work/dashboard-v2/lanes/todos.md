# Lane: todos

Write only `dashboard/v2/src/features/todos/`.

```ts
export const feature = { id: 'todos', slot: 'main', order: 40, navLabel: 'To do', Component }
```

The shell shows this feature when `section === 'todos'`. On mount call `api.listTodos()`.

A task has `title`, `notes`, `status` (`todo`, `doing`, `done`), and `plannedFor` (`YYYY-MM-DD` or empty). Create with `api.createTodo`. Edit with `api.patchTodo`. Remove with `api.deleteTodo`.

Group the list into To do, Doing, and Done. The nav does not need a count from you; if you have a count handy, ignore the shell badge for this pass.

Saving a task must not wipe the other fields. Send only the fields the person changed.
