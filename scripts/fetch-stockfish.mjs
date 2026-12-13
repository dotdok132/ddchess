import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const engineDir = path.resolve(__dirname, '../public/engine');

const FILES = [
  {
    name: 'stockfish-19-lite-single.js',
    url: 'https://github.com/nmrugg/stockfish.js/releases/download/v19.0.2/stockfish-19-lite-single.js',
  },
  {
    name: 'stockfish-19-lite-single.wasm',
    url: 'https://github.com/nmrugg/stockfish.js/releases/download/v19.0.2/stockfish-19-lite-single.wasm',
  },
];

async function fileExistsWithData(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.size > 1024;
  } catch {
    return false;
  }
}

async function downloadFile(url, destPath) {
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while downloading ${url}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(destPath, buffer);
  return buffer.byteLength;
}

async function main() {
  await fs.mkdir(engineDir, { recursive: true });

  for (const file of FILES) {
    const destPath = path.join(engineDir, file.name);
    if (await fileExistsWithData(destPath)) {
      const stat = await fs.stat(destPath);
      console.log(`[fetch-stockfish] Already present: ${file.name} (${stat.size} bytes)`);
      continue;
    }

    console.log(`[fetch-stockfish] Downloading ${file.name}...`);
    const bytes = await downloadFile(file.url, destPath);
    console.log(`[fetch-stockfish] Saved ${file.name} (${bytes} bytes)`);
  }
}

main().catch((err) => {
  console.error('[fetch-stockfish] Failed:', err);
  process.exit(1);
});
