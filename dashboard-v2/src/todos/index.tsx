import { TaskDetail } from './TaskDetail';
import { TaskList } from './TaskList';
import { TaskRail } from './TaskRail';
import { useTodos } from './useTodos';

/** To do view (Lane E): list | task editor | linked tickets, details and history. Backed by /api/todos. */
export default function TodosView() {
  const t = useTodos();
  const selected = t.tasks.find((task) => task.id === t.selectedId) || null;

  return (
    <div className="flex min-h-0 flex-1 gap-3">
      <TaskList
        tasks={t.tasks}
        loading={t.loading}
        selectedId={t.selectedId}
        message={t.listMessage}
        onOpen={(id) => void t.openTask(id)}
        onAdd={t.addTask}
        onError={t.setListMessage}
      />
      <TaskDetail
        key={selected?.id ?? 'none'}
        task={selected}
        statusLine={t.statusLine}
        focusNotes={!!selected && t.focusNotesFor === selected.id}
        onFocusedNotes={t.clearFocusNotes}
        onEdit={t.edit}
        onStatus={t.setStatus}
        onSaveNow={() => void t.saveImmediately().catch(() => undefined)}
        onDelete={() => void t.deleteSelected()}
      />
      <TaskRail task={selected} tickets={t.tickets} />
    </div>
  );
}