import { createTask, deleteTask, listTasks, updateTask } from './store.mjs';

const MAX_BODY = 300000;

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      if (error) reject(error);
      else resolve(value);
    };
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        finish(fail('That task is too large to save.', 413));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) {
        finish(null, {});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          finish(fail('Send the task as a JSON object.', 400));
          return;
        }
        finish(null, parsed);
      } catch {
        finish(fail('Send the task as JSON.', 400));
      }
    });
    req.on('error', () => finish(fail('The task could not be read from that request.', 400)));
  });
}

function normalizePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname;
}

export async function handleTodoApi(req, res, pathname) {
  const normalized = normalizePath(pathname);
  const isList = normalized === '/api/todos';
  const item = normalized.match(/^\/api\/todos\/([^/]+)$/);
  if (!isList && !item) {
    sendJson(res, 404, { error: 'Not Found' });
    return true;
  }

  try {
    if (req.method === 'GET' && isList) {
      sendJson(res, 200, { tasks: await listTasks() });
      return true;
    }
    if (req.method === 'POST' && isList) {
      const body = await readBody(req);
      const input = { origin: 'manual' };
      if (hasOwn(body, 'title')) input.title = body.title;
      if (hasOwn(body, 'notes')) input.notes = body.notes;
      if (hasOwn(body, 'status')) input.status = body.status;
      if (hasOwn(body, 'plannedFor')) input.plannedFor = body.plannedFor;
      sendJson(res, 201, { task: await createTask(input) });
      return true;
    }
    if (item && req.method === 'PATCH') {
      let id;
      try {
        id = decodeURIComponent(item[1]);
      } catch {
        sendJson(res, 400, { error: 'That task address is not valid.' });
        return true;
      }
      const body = await readBody(req);
      const patch = {};
      if (hasOwn(body, 'title')) patch.title = body.title;
      if (hasOwn(body, 'notes')) patch.notes = body.notes;
      if (hasOwn(body, 'status')) patch.status = body.status;
      if (hasOwn(body, 'plannedFor')) patch.plannedFor = body.plannedFor;
      sendJson(res, 200, { task: await updateTask(id, patch) });
      return true;
    }
    if (item && req.method === 'DELETE') {
      let id;
      try {
        id = decodeURIComponent(item[1]);
      } catch {
        sendJson(res, 400, { error: 'That task address is not valid.' });
        return true;
      }
      await deleteTask(id);
      sendJson(res, 200, { ok: true });
      return true;
    }
    sendJson(res, 405, { error: 'That method is not available for tasks.' });
    return true;
  } catch (err) {
    if (res.headersSent || res.writableEnded) return true;
    const status = Number(err.status) || 500;
    sendJson(res, status, { error: err.message || 'The task list could not be saved.' });
    return true;
  }
}
