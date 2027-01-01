import { createServer } from 'node:http';
import next from 'next';

const port = Number(process.env.E2E_PORT);
const app = next({ dev: true, dir: process.cwd(), hostname: 'localhost', port, turbopack: true });
await app.prepare();
const server = createServer(app.getRequestHandler());
server.on('upgrade', app.getUpgradeHandler());
server.listen(port, 'localhost', () => process.send?.({ ready: true }));

process.on('message', async (message) => {
  if (message !== 'stop') return;
  server.close();
  server.closeAllConnections();
  await app.close();
  process.exit(0);
});
