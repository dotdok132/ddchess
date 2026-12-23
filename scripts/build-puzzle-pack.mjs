import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(__dirname, '../public/puzzles/pack.json');
const DB_URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';

const THEMES = [
  'mateIn1',
  'mateIn2',
  'mateIn3',
  'fork',
  'pin',
  'skewer',
  'sacrifice',
  'discoveredAttack',
  'backRankMate',
  'smotheredMate',
  'deflection',
  'attraction',
  'trappedPiece',
  'hangingPiece',
  'endgame',
  'promotion',
];
const THEME_INDEX = new Map(THEMES.map((t, i) => [t, i]));
const MATE_THEMES = new Set(['mateIn1', 'mateIn2', 'mateIn3']);

const BUCKETS = [
  { max: 899, target: 1000, items: [] },
  { max: 1099, target: 1000, items: [] },
  { max: 1299, target: 1000, items: [] },
  { max: 1499, target: 1000, items: [] },
  { max: 1699, target: 1000, items: [] },
  { max: 1899, target: 1000, items: [] },
  { max: 2099, target: 1000, items: [] },
  { max: 2299, target: 1000, items: [] },
  { max: 2499, target: 1000, items: [] },
  { max: Infinity, target: 1000, items: [] },
];

function getBucket(rating) {
  for (const b of BUCKETS) {
    if (rating <= b.max) return b;
  }
  return BUCKETS[BUCKETS.length - 1];
}

function allBucketsFull() {
  return BUCKETS.every((b) => b.items.length >= b.target);
}

function totalCollected() {
  return BUCKETS.reduce((sum, b) => sum + b.items.length, 0);
}

function validateAndEncodePuzzle(fields) {
  // PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate
  const [id, fen, movesStr, ratingStr, rdStr, popStr, playsStr, themesStr] = fields;
  if (!id || !fen || !movesStr || !themesStr) return null;

  const rating = Number(ratingStr);
  const rd = Number(rdStr);
  const pop = Number(popStr);
  const plays = Number(playsStr);

  if (
    !Number.isFinite(rating) ||
    rating < 400 ||
    rating > 3400 ||
    !Number.isFinite(rd) ||
    rd > 95 ||
    !Number.isFinite(pop) ||
    pop < 88 ||
    !Number.isFinite(plays) ||
    plays < 300
  ) {
    return null;
  }

  const bucket = getBucket(rating);
  if (bucket.items.length >= bucket.target) {
    return null;
  }

  const rawMoves = movesStr.trim().split(/\s+/).filter(Boolean);
  if (rawMoves.length < 2) return null;
  const setupMove = rawMoves[0];
  const solution = rawMoves.slice(1);
  if (solution.length % 2 !== 1 || solution.length > 9) return null;

  const rawThemes = themesStr.trim().split(/\s+/).filter(Boolean);
  const themeIndices = [];
  let hasMateTag = false;
  for (const t of rawThemes) {
    const idx = THEME_INDEX.get(t);
    if (idx !== undefined) {
      themeIndices.push(idx);
      if (MATE_THEMES.has(t)) hasMateTag = true;
    }
  }
  if (themeIndices.length === 0) return null;

  let fenAfterSetup;
  try {
    const chess = new Chess(fen);
    const setupRes = chess.move({
      from: setupMove.slice(0, 2),
      to: setupMove.slice(2, 4),
      promotion: setupMove[4] || undefined,
    });
    if (!setupRes) return null;
    fenAfterSetup = chess.fen();

    for (const uci of solution) {
      const m = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || undefined,
      });
      if (!m) return null;
    }

    if (hasMateTag && !chess.isCheckmate()) {
      return null;
    }
  } catch {
    return null;
  }

  return {
    bucket,
    tuple: [id, fenAfterSetup, solution.join(' '), Math.round(rating), themeIndices, setupMove],
  };
}

async function main() {
  console.log(`Streaming Lichess CC0 puzzle DB from ${DB_URL}...`);
  const curl = spawn('curl', ['-sSL', DB_URL], { stdio: ['ignore', 'pipe', 'inherit'] });
  const zstd = spawn('zstdcat', [], { stdio: ['pipe', 'pipe', 'ignore'] });

  curl.stdout.pipe(zstd.stdin);

  const rl = readline.createInterface({
    input: zstd.stdout,
    crlfDelay: Infinity,
  });

  let lineCount = 0;
  let headerSeen = false;

  for await (const line of rl) {
    if (!headerSeen) {
      headerSeen = true;
      continue;
    }
    lineCount++;

    const fields = line.split(',');
    const res = validateAndEncodePuzzle(fields);
    if (res) {
      res.bucket.items.push(res.tuple);
      const count = totalCollected();
      if (count % 1000 === 0) {
        console.log(
          `Collected ${count} puzzles (scanned ${lineCount.toLocaleString()} rows):`,
          BUCKETS.map((b) => b.items.length).join('/')
        );
      }
      if (allBucketsFull()) {
        break;
      }
    }

    // Hard safety cap so streaming never hangs forever if rare bucket stays scarce
    if (lineCount >= 1_200_000) {
      console.log(`Reached scan cap (${lineCount.toLocaleString()} rows).`);
      break;
    }
  }

  curl.kill('SIGTERM');
  zstd.kill('SIGTERM');

  const puzzles = [];
  for (const b of BUCKETS) {
    puzzles.push(...b.items);
  }

  console.log('Bucket counts:', BUCKETS.map((b) => `${b.max === Infinity ? '2500+' : '<=' + b.max}:${b.items.length}`).join(', '));

  const payload = {
    version: 1,
    source: 'Lichess Open Puzzle Database (CC0)',
    themes: THEMES,
    puzzles,
  };

  await mkdir(dirname(OUT_PATH), { recursive: true });
  const json = JSON.stringify(payload);
  await writeFile(OUT_PATH, json, 'utf8');

  const sizeMb = (Buffer.byteLength(json, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`Wrote ${puzzles.length} verified puzzles to ${OUT_PATH} (${sizeMb} MB raw).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
