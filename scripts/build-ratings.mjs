// נבנה אוטומטית כל לילה: קורא את קבצי הדירוגים של IMDb ושומר ep-ratings.json
// פורמט: { "<tt של הסדרה>": [[עונה, פרק, דירוג*10], ...] }
import { createReadStream, createWriteStream, mkdirSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const OUT = process.argv[2] || 'ep-ratings.json';
const BASE = 'https://datasets.imdbws.com/';
const UA = 'TrackerRatingsBuilder/1.0 (https://github.com/ofirharel2005/Tracker)';

async function lines(name, onLine) {
  const r = await fetch(BASE + name, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + name);
  const rl = createInterface({ input: Readable.fromWeb(r.body).pipe(createGunzip()), crlfDelay: Infinity });
  let first = true;
  for await (const line of rl) {
    if (first) { first = false; continue; }
    onLine(line.split('\t'));
  }
}

const rat = new Map();
await lines('title.ratings.tsv.gz', ([tt, avg]) => { const v = parseFloat(avg); if (v > 0) rat.set(tt, Math.round(v * 10)); });
console.log('ratings:', rat.size);

const out = {};
await lines('title.episode.tsv.gz', ([tt, parent, s, e]) => {
  if (!rat.has(tt) || s === '\\N' || e === '\\N') return;
  (out[parent] || (out[parent] = [])).push([+s, +e, rat.get(tt)]);
});
let series = 0, rows = 0;
for (const k of Object.keys(out)) { out[k].sort((a, b) => a[0] - b[0] || a[1] - b[1]); series++; rows += out[k].length; }
console.log('series:', series, 'rated episodes:', rows);
if (series < 40000) throw new Error('too few series, not writing');
mkdirSync('.', { recursive: true });
const ws = createWriteStream(OUT);
ws.write(JSON.stringify(out));
ws.end();
await once(ws, 'finish');
console.log('wrote', OUT);
