import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_LAN_PORT,
  attachLanRelay,
  getLocalNetworkAddresses,
  handleLanInfoRequest,
} from './lan-ws-core.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function parsePort() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) {
      const p = Number(args[i + 1]);
      if (Number.isInteger(p) && p > 0 && p <= 65535) return p;
    } else if (args[i].startsWith('--port=')) {
      const p = Number(args[i].split('=')[1]);
      if (Number.isInteger(p) && p > 0 && p <= 65535) return p;
    }
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0 && envPort <= 65535) {
    return envPort;
  }
  return DEFAULT_LAN_PORT;
}

const port = parsePort();
const hasDist = fs.existsSync(path.join(DIST_DIR, 'index.html'));

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  if (pathname === '/api/lan-info') {
    handleLanInfoRequest(req, res, port);
    return;
  }

  if (!hasDist) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(
      'DDChess LAN WebSocket relay is running, but dist/index.html was not found.\nRun "npm run build" first to serve the web app.\n'
    );
    return;
  }

  let relPath = '/';
  try {
    relPath = decodeURIComponent(pathname);
  } catch {
    relPath = '/';
  }

  if (relPath === '/') {
    relPath = '/index.html';
  }

  const candidate = path.resolve(DIST_DIR, '.' + relPath);
  if (!candidate.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let filePath = candidate;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500);
      res.end('Internal server error');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    res.end(data);
  });
});

const relay = attachLanRelay(server, { allowRootUpgrade: true, port });

server.listen(port, '0.0.0.0', () => {
  const addrs = getLocalNetworkAddresses();
  console.log('\n♟ DDChess LAN Server running!');
  console.log(`  Local:   http://localhost:${port}`);
  if (addrs.length > 0) {
    for (const addr of addrs) {
      console.log(`  ${addr.label.padEnd(11)} http://${addr.ip}:${port}`);
    }
  } else {
    console.log(`  Bound:   http://0.0.0.0:${port}`);
  }
  if (!hasDist) {
    console.log(
      '\n  [Note] dist/index.html missing — run "npm run build" or "npm run lan:build" to serve the web UI.'
    );
  }
  console.log('  Press Ctrl+C to stop.\n');
});

const shutdown = () => {
  relay.close();
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
