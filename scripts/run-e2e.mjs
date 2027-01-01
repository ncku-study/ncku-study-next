import { fork, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

async function isE2eServer(port) {
  try {
    const response = await fetch(`http://localhost:${port}/api/health?e2e=1`, {
      signal: AbortSignal.timeout(2500),
    });
    return response.ok && (await response.json()).e2eMock === true;
  } catch {
    return false;
  }
}

function isFree(port) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '::', () => server.close(() => resolve(true)));
  });
}

let port;
let existing = false;
for (let candidate = Number(process.env.E2E_PORT || 3000); candidate <= (process.env.E2E_PORT ? Number(process.env.E2E_PORT) : 3010); candidate++) {
  existing = await isE2eServer(candidate);
  if (existing || await isFree(candidate)) {
    port = candidate;
    break;
  }
}
if (!port) throw new Error('No available E2E port between 3000 and 3010.');

let server;
if (!existing) {
  server = fork('scripts/e2e-server.mjs', [], {
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    env: {
      ...process.env, E2E_PORT: String(port),
      NODE_ENV: 'development', NODE_OPTIONS: '--max-old-space-size=8192',
      USE_MOCK: 'true', E2E_MOCK_DATA: 'true', AUTH_SECRET: 'e2e-local-test-secret-only',
      DISCORD_WEBHOOK_MAJOR: '', DISCORD_WEBHOOK_STUDY: '',
    },
  });
  await new Promise((resolve, reject) => {
    server.once('message', resolve);
    server.once('error', reject);
    server.once('exit', (code) => reject(new Error(`E2E server exited before startup (${code})`)));
  });
}

const child = spawn(process.execPath, [require.resolve('@playwright/test/cli'), 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, E2E_PORT: String(port), E2E_MANAGED_SERVER: 'true' },
});
function stopServer() {
  if (server?.connected) {
    server.send('stop');
    const timeout = setTimeout(() => server.kill(), 5000);
    timeout.unref();
  }
}
process.on('SIGINT', () => { child.kill(); stopServer(); });
process.on('SIGTERM', () => { child.kill(); stopServer(); });
child.on('error', (error) => { console.error(error); process.exitCode = 1; stopServer(); });
child.on('exit', (code) => { process.exitCode = code ?? 1; stopServer(); });
