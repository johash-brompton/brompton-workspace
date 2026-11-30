// Review aid for the build check. Does not ship.
// Serves /api/todos from a temp folder seeded with the mockup's sample day, and passes every other /api call
// to the real dashboard server, so clicking around never touches .scratch/todos/tasks.json.
//   node shim.mjs [port=4388] [upstream=4321]
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createTodoStore } from '../../../../../todos/store.mjs';

const port = Number(process.argv[2] || 4388);
const upstream = Number(process.argv[3] || 4321);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'todo-shim-'));
const store = createTodoStore(dir);

const d = new Date();
const iso = (off) => {
  const x = new Date(d);
  x.setDate(x.getDate() + off);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const at = (h, m) => {
  const x = new Date(d);
  x.setHours(h, m, 0, 0);
  return x.toISOString();
};
const base = { notes: '', status: 'todo', createdAt: at(8, 0), updatedAt: at(8, 0), completedAt: null, origin: 'manual', time: '', durationMin: null, nextStep: '', order: null, startedAt: null };
const today = iso(0);
const tasks = [
  { id: 'm1', title: 'Daily stand-up', plannedFor: today, time: '10:00', durationMin: 15 },
  { id: 't1', title: 'Add a comment in 3799 regarding the blocker and approach BS-3799', plannedFor: today, status: 'done', completedAt: at(10, 40), order: 0 },
  { id: 't2', title: 'Conflict between 3808 and 3810', plannedFor: today, status: 'doing', startedAt: at(11, 5), order: 1, nextStep: 'Compare the cross-story contract rows in both specs', notes: 'BS-3808 and BS-3810 both change the same helper.\nDecide which story owns it before refinement.' },
  { id: 't3', title: 'Technical Analysis', plannedFor: today, order: 2, notes: 'Jira Technical Analysis field and the blueprint for BS-4055.' },
  { id: 'm2', title: 'Dev Refinement', plannedFor: today, time: '14:00', durationMin: 60, notes: 'Bring the 3808 / 3810 conflict. BS-3808 BS-3810' },
  { id: 't4', title: 'Revert the changes made to vsf language files requested by Kamil', plannedFor: iso(-3), order: 3 },
  { id: 't5', title: 'BS-1461 Store Type translations', plannedFor: today, order: 4 },
  { id: 'm3', title: 'Tech Analysis review', plannedFor: today, time: '16:30', durationMin: 30 },
  { id: 't6', title: 'Cornerstone Fix', plannedFor: today, order: 5, notes: 'Checkout script.' },
  { id: 't7', title: 'BS-1189', plannedFor: '' },
  { id: 't8', title: 'Alokai Replacement', plannedFor: '' },
  { id: 'm4', title: 'Daily stand-up', plannedFor: iso(1), time: '10:00', durationMin: 15 },
  { id: 't9', title: 'Report on Alokai Node upgrade', plannedFor: iso(3) },
].map((t) => ({ ...base, ...t }));
fs.writeFileSync(path.join(dir, 'tasks.json'), JSON.stringify({ tasks }, null, 2));

function body(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => resolve(raw ? JSON.parse(raw) : {}));
  });
}
const pick = (b) => Object.fromEntries(['title', 'notes', 'status', 'plannedFor', 'time', 'durationMin', 'nextStep', 'order'].filter((k) => k in b).map((k) => [k, b[k]]));
const send = (res, status, data) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const item = url.pathname.match(/^\/api\/todos\/([^/]+)$/);
    try {
      if (url.pathname === '/api/todos' && req.method === 'GET') return send(res, 200, { tasks: await store.listTasks() });
      if (url.pathname === '/api/todos' && req.method === 'POST') return send(res, 201, { task: await store.createTask(pick(await body(req))) });
      if (item && req.method === 'PATCH') {
        const patch = pick(await body(req));
        console.log('PATCH', item[1], JSON.stringify(patch));
        return send(res, 200, { task: await store.updateTask(decodeURIComponent(item[1]), patch) });
      }
      if (item && req.method === 'DELETE') {
        await store.deleteTask(decodeURIComponent(item[1]));
        return send(res, 200, { ok: true });
      }
    } catch (err) {
      return send(res, err.status || 500, { error: err.message });
    }
    if (req.method !== 'GET') return send(res, 403, { error: 'The shim passes GET only.' });
    const up = http.request({ host: '127.0.0.1', port: upstream, path: req.url, method: 'GET', headers: { ...req.headers, host: `127.0.0.1:${upstream}` } }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on('error', () => send(res, 502, { error: 'Upstream dashboard is not running.' }));
    up.end();
  })
  .listen(port, '127.0.0.1', () => console.log(`shim on ${port}, tasks in ${dir}, upstream ${upstream}`));
