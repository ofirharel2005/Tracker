// נבנה אוטומטית פעם ביום על ידי GitHub: אוסף את הסדרות, האנימה והסרטים הקרובים ושומר ל-season.json
import { writeFileSync } from 'node:fs';
const DAY = 864e5, UA = 'TrackerSeasonBuilder/1.0 (https://github.com/ofirharel2005/Tracker)';
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function jget(url, opt = {}) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { ...opt, headers: { 'User-Agent': UA, ...(opt.headers || {}) } });
    if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue; }
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url.slice(0, 80));
    return r.json();
  }
  throw new Error('retries ' + url.slice(0, 80));
}
async function sparql(q) {
  const j = await jget('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { Accept: 'application/sparql-results+json' } });
  return (j.results && j.results.bindings) || [];
}
const HE = /[\u0590-\u05FF]/;
function isAnime(sh) {
  const g = sh.genres || [];
  if (g.includes('Anime')) return true;
  const jp = sh.language === 'Japanese' || sh.network?.country?.code === 'JP' || sh.webChannel?.country?.code === 'JP';
  return !!jp && (sh.type === 'Animation' || g.includes('Animation'));
}
async function buildTv() {
  const jobs = [], now = Date.now();
  for (let i = 0; i < 14; i++) {
    const d = ymd(new Date(now + i * DAY));
    jobs.push('/schedule?country=US&date=' + d, '/schedule/web?date=' + d, '/schedule?country=JP&date=' + d);
  }
  let eps = [], idx = 0, fails = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (idx < jobs.length) {
      const p = jobs[idx++];
      try { const a = await jget('https://api.tvmaze.com' + p); if (Array.isArray(a)) eps = eps.concat(a); } catch { fails++; }
      await sleep(150);
    }
  }));
  if (!eps.length) throw new Error('tvmaze empty, fails=' + fails);
  const by = {};
  for (const e of eps) {
    const sh = e.show || e._embedded?.show;
    if (!sh || e.number !== 1 || e.type !== 'regular') continue;
    const imdb = sh.externals?.imdb, id = imdb || 'tvm:' + sh.id, date = e.airdate || '';
    if (by[id] && by[id].date <= date) continue;
    const img = sh.image && (sh.image.medium || sh.image.original);
    by[id] = { id, title: sh.name, poster: img ? String(img).replace(/^http:/, 'https:') : '', date, season: e.season, w: sh.weight || 0, type: 'series', anime: isAnime(sh), year: (sh.premiered || '').slice(0, 4) };
  }
  const all = Object.values(by).sort((a, b) => b.w - a.w).slice(0, 150);
  const ids = all.filter(x => /^tt\d+$/.test(x.id)).map(x => '"' + x.id + '"'), sl = {};
  for (let c = 0; c < ids.length; c += 100) {
    try {
      for (const b of await sparql('SELECT ?imdb ?s WHERE { VALUES ?imdb { ' + ids.slice(c, c + 100).join(' ') + ' } ?f wdt:P345 ?imdb; wikibase:sitelinks ?s }')) {
        const n = parseInt(b.s.value, 10) || 0; if (n > (sl[b.imdb.value] || 0)) sl[b.imdb.value] = n;
      }
    } catch (e) { console.log('sitelinks failed', e.message); break; }
  }
  for (const x of all) { x.pop = sl[x.id] != null ? sl[x.id] : x.w / 5; x.src = 'tv'; }
  all.sort((a, b) => b.pop - a.pop);
  return { t: Date.now(), series: all.filter(x => !x.anime).slice(0, 60), anime: all.filter(x => x.anime).slice(0, 60) };
}
async function wikidata(kind) {
  const types = { movie: 'wd:Q11424 wd:Q202866 wd:Q24869 wd:Q20650540', series: 'wd:Q5398426 wd:Q117467246', anime: 'wd:Q63952888' };
  const a = new Date(Date.now() - 2 * DAY), z = new Date(Date.now() + 730 * DAY);
  const dateProp = kind === 'movie' ? 'wdt:P577' : 'wdt:P580|wdt:P577';
  const q = 'SELECT ?f ?imdb ?fLabel ?heL ?d ?s ?img WHERE { VALUES ?ty { ' + types[kind] + ' } ?f wdt:P31 ?ty; ' + dateProp + ' ?d; wikibase:sitelinks ?s. FILTER(?s >= 8) ' +
    'FILTER(?d >= "' + ymd(a) + 'T00:00:00Z"^^xsd:dateTime && ?d <= "' + ymd(z) + 'T00:00:00Z"^^xsd:dateTime) ' +
    (kind === 'series' ? 'MINUS { ?f wdt:P31 wd:Q63952888 } ' : '') +
    'OPTIONAL { ?f wdt:P345 ?imdb } OPTIONAL { ?f wdt:P18 ?img } OPTIONAL { ?f rdfs:label ?heL FILTER(LANG(?heL) = "he") } ' +
    'SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } ORDER BY DESC(?s) LIMIT 500';
  const by = {};
  for (const b of await sparql(q)) {
    const qid = String(b.f.value).split('/').pop();
    const imdb = b.imdb && /^tt\d+$/.test(b.imdb.value) ? b.imdb.value : '';
    const id = imdb || 'wd:' + qid, date = String(b.d.value).slice(0, 10), title = b.fLabel?.value;
    if (!title || /^Q\d+$/.test(title)) continue;
    const img = b.img?.value ? String(b.img.value).replace(/^http:/, 'https:') + (/\?/.test(b.img.value) ? '' : '?width=300') : '';
    if (by[id] && by[id].date <= date) continue;
    const s = parseInt(b.s.value, 10) || 0;
    by[id] = { id, title, he: b.heL && HE.test(b.heL.value) ? b.heL.value : '', poster: img, date, w: s, type: kind === 'movie' ? 'movie' : 'series', anime: kind === 'anime', src: 'wd', pop: s, year: date.slice(0, 4) };
  }
  return Object.values(by).sort((x, y) => y.pop - x.pop).slice(0, 150);
}
async function anilist() {
  const q = 'query($s:FuzzyDateInt,$e:FuzzyDateInt,$p:Int){Page(page:$p,perPage:50){media(type:ANIME,startDate_greater:$s,startDate_lesser:$e,sort:POPULARITY_DESC,isAdult:false,format_in:[TV,MOVIE,ONA]){id title{romaji english} format popularity coverImage{large} startDate{year month day}}}}';
  const num = d => parseInt(ymd(d).replace(/-/g, ''), 10), out = [];
  for (let p = 1; p <= 3; p++) {
    const j = await jget('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query: q, variables: { s: num(new Date(Date.now() - 2 * DAY)), e: num(new Date(Date.now() + 1095 * DAY)), p } }) });
    const list = j.data?.Page?.media || [];
    for (const m of list) {
      const sd = m.startDate || {}; if (!sd.year || (m.popularity || 0) < 3000) continue;
      const t = m.title?.english || m.title?.romaji; if (!t) continue;
      let date = sd.year + '-' + pad(sd.month || 1) + '-' + pad(sd.day || 1);
      if (!sd.month) date = sd.year + '-01-01'; else if (!sd.day) date = sd.year + '-' + pad(sd.month) + '-01';
      out.push({ id: 'al:' + m.id, title: t, poster: m.coverImage?.large || '', date, type: m.format === 'MOVIE' ? 'movie' : 'series', anime: true, src: 'al', pop: Math.min(80, (m.popularity || 0) / 3000), year: String(sd.year) });
    }
    if (list.length < 50) break;
  }
  return out;
}
const safe = async (name, fn) => { try { const r = await fn(); console.log(name, 'ok'); return r; } catch (e) { console.log(name, 'FAILED', e.message); return null; } };
const [tv, ser, ani, al, mov] = await Promise.all([safe('tvmaze', buildTv), safe('wd series', () => wikidata('series')), safe('wd anime', () => wikidata('anime')), safe('anilist', anilist), safe('wd movies', () => wikidata('movie'))]);
const out = {};
if (tv) out.tv = tv;
if (ser || ani || al) {
  const seen = {}, anime = [], norm = t => String(t).toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]/g, '');
  for (const r of [...(al || []), ...(ani || [])]) { const k = norm(r.title); if (seen[k]) continue; seen[k] = 1; anime.push(r); }
  anime.sort((a, b) => b.pop - a.pop);
  out.wd = { t: Date.now(), series: ser || [], anime: anime.slice(0, 150) };
}
if (mov && mov.length) out.mv = { t: Date.now(), movies: mov };
if (!Object.keys(out).length) { console.error('nothing built'); process.exit(1); }
writeFileSync('season.json', JSON.stringify(out));
console.log('wrote season.json', Object.keys(out).join(','), JSON.stringify(out).length, 'bytes');
