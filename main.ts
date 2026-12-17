// Boost X round 8 entry (boost-x-daily-20261216-2000).
//
// The entry itself is the four quote posts listed in POSTS.json; this
// program is the deterministic checker the harness runs twice. It reads
// the list, sanity-checks every address, and mirrors the list plus a
// small summary into the output directory. Placeholder ids are a hard
// failure so a stale draft list can never be submitted by accident.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const COMPETITION = 'boost-x-daily-20261216-2000';
const PLAY_CODE = 'makefun-snorkel-loom-radish';
const EXPECTED_HANDLE = 'anhaonb66';
// Pool posts each entry post quotes, in the same order as POSTS.json:
// Nimvo, ZenMode, token launch radar winners, Swipefast.
const QUOTED_IDS = [
  '2133235348855734462',
  '2133157208041099458',
  '2132629919830274265',
  '2131609664681083027',
];
const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

interface CheckedPost {
  url: string;
  handle: string;
  id: string;
  quotedId: string;
}

function fail(message: string): never {
  console.error(`boost-x round 8: ${message}`);
  process.exit(1);
}

const parsed: unknown = JSON.parse(readFileSync(join(botDir, 'POSTS.json'), 'utf8'));
const list = (parsed as { posts?: unknown }).posts;
if (!Array.isArray(list) || list.length !== QUOTED_IDS.length) {
  fail(`POSTS.json must name exactly ${QUOTED_IDS.length} post addresses`);
}

const checked: CheckedPost[] = [];
for (const item of list) {
  if (typeof item !== 'string') fail('every post address must be a string');
  const match = /^https:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/.exec(item);
  if (!match) fail(`not an X status address: ${item}`);
  const [, handle, id] = match;
  if (/^100000000000000000[1-4]$/.test(id)) {
    fail(`post id ${id} is still a placeholder, not a published post`);
  }
  if (id.length < 18) fail(`post id ${id} is too short to be real`);
  if (handle !== EXPECTED_HANDLE) {
    fail(`posts must come from @${EXPECTED_HANDLE}, not @${handle}`);
  }
  if (checked.some((post) => post.id === id)) fail(`post id ${id} is listed twice`);
  if (checked.length > 0 && checked[0].handle !== handle) {
    fail('all posts must come from a single X account');
  }
  const previous = checked[checked.length - 1];
  if (previous && BigInt(id) <= BigInt(previous.id)) {
    fail('post ids must be listed oldest first');
  }
  checked.push({ url: item, handle, id, quotedId: QUOTED_IDS[checked.length] });
}

if (new Set(QUOTED_IDS).size !== QUOTED_IDS.length) {
  fail('each entry post must quote a different pool post');
}
const ids = checked.map((post) => BigInt(post.id));
const gapsSeconds = ids.slice(1).map((id, i) => Number((id - ids[i]) >> 22n) / 1000);
const summary = {
  competition: COMPETITION,
  playCode: PLAY_CODE,
  handle: checked[0].handle,
  count: checked.length,
  distinctQuoted: new Set(checked.map((post) => post.quotedId)).size,
  postingGapsSeconds: gapsSeconds,
  posts: checked,
};

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, 'POSTS.json'),
  JSON.stringify({ posts: checked.map((post) => post.url) }, null, 2) + '\n',
);
writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(
  `boost-x round 8: ${summary.count} published post(s) from @${summary.handle}, ` +
    `${summary.distinctQuoted} distinct quoted pool post(s), play code ${PLAY_CODE}`,
);
