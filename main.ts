// Round 8 checker: validates the four published quote posts and emits a
// deterministic summary. Placeholder ids fail loudly.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SLUG = 'boost-x-daily-20261216-2000';
const CODE = 'makefun-snorkel-loom-radish';
const HANDLE = 'anhaonb66';
const QUOTED = [
  '2133235348855734462', // Nimvo
  '2133157208041099458', // ZenMode
  '2132629919830274265', // token launch radar winners
  '2131609664681083027', // Swipefast
];
const bot = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function die(why: string): never {
  console.error(`round8: ${why}`);
  process.exit(1);
}

const raw = JSON.parse(readFileSync(join(bot, 'POSTS.json'), 'utf8')) as {
  posts?: unknown;
};
if (!Array.isArray(raw.posts)) die('POSTS.json needs a posts array');
if (raw.posts.length !== QUOTED.length) {
  die(`expected ${QUOTED.length} posts, got ${raw.posts.length}`);
}
if (new Set(QUOTED).size !== QUOTED.length) die('quoted pool posts repeat');

const rows = raw.posts.map((url, i) => {
  if (typeof url !== 'string') die(`posts[${i}] is not a string`);
  const m = /^https:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/.exec(url);
  if (!m) die(`posts[${i}] is not an X status url`);
  const [, handle, id] = m;
  if (handle !== HANDLE) die(`posts[${i}] is from @${handle}, want @${HANDLE}`);
  if (id.length < 18) die(`posts[${i}] id too short`);
  if (/^100000000000000000[1-4]$/.test(id)) die(`posts[${i}] still placeholder`);
  return { url, handle, id, quotedId: QUOTED[i] };
});

const seen = new Set<string>();
for (const row of rows) {
  if (seen.has(row.id)) die(`duplicate post ${row.id}`);
  seen.add(row.id);
}
for (let i = 1; i < rows.length; i++) {
  if (BigInt(rows[i].id) <= BigInt(rows[i - 1].id)) {
    die('posts must be oldest first');
  }
}

// Snowflake ids embed milliseconds in their high bits, so differences
// between consecutive ids give the real posting cadence.
const gaps = rows
  .slice(1)
  .map((row, i) => Number((BigInt(row.id) - BigInt(rows[i].id)) >> 22n) / 1000);

const summary = {
  competition: SLUG,
  playCode: CODE,
  handle: HANDLE,
  count: rows.length,
  distinctQuoted: new Set(rows.map((r) => r.quotedId)).size,
  postingGapsSeconds: gaps,
  posts: rows,
};

mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, 'POSTS.json'),
  JSON.stringify({ posts: rows.map((r) => r.url) }, null, 2) + '\n',
);
writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(
  `round8: ${rows.length} posts by @${HANDLE}, ` +
    `${summary.distinctQuoted} distinct quotes, code ${CODE}`,
);
