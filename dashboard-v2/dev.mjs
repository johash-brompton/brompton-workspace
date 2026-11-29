// Starts the current dashboard server and the Vite dev server together (npm run dashboard:v2 from the
// workspace root). No dependency beyond node and the vite already installed in dashboard-v2.
//   DASH_SERVER_PORT / PORT   server port (default 4321; Vite proxies /api there)
//   DASH_VITE_PORT            Vite port (default 5173)
//   DASH_V2_NO_SERVER=1       start only Vite (a server is already running)
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const serverPort = String(process.env.DASH_SERVER_PORT || process.env.PORT || 4321);
const vitePort = String(process.env.DASH_VITE_PORT || 5173);
const env = { ...process.env, PORT: serverPort, DASH_SERVER_PORT: serverPort, DASH_VITE_PORT: vitePort };

const children = [];
let stopping = false;

function run(name, cmd, args, cwd) {
  const child = spawn(cmd, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
  const tag = (line) => `[${name}] ${line}`;
  for (const [stream, out] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    let buf = '';
    stream.on('data', (d) => {
      buf += d;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const l of lines) out.write(tag(l) + '\n');
    });
  }
  child.on('exit', (code) => {
    if (stopping) return;
    console.error(`[dev] ${name} exited with code ${code}. Stopping.`);
    stop(code || 1);
  });
  children.push(child);
  return child;
}

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    try {
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
      else c.kill('SIGTERM');
    } catch {
      /* already gone */
    }
  }
  setTimeout(() => process.exit(code), 400);
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
if (process.env.DASH_V2_EXIT_AFTER_MS) setTimeout(() => stop(0), Number(process.env.DASH_V2_EXIT_AFTER_MS));

if (!process.env.DASH_V2_NO_SERVER) run('server', process.execPath, [path.join(root, 'dashboard', 'server.mjs')], root);
const viteBin = path.join(here, 'node_modules', 'vite', 'bin', 'vite.js');
run('vite', process.execPath, [viteBin, '--port', vitePort, '--strictPort'], here);

console.log(`[dev] server http://127.0.0.1:${serverPort}   v2 http://127.0.0.1:${vitePort}`);
