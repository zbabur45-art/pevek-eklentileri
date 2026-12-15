// JS motoru (engine.js) testi: fikstür sitesinde arama, ayrıntı, bağlantı ve Nuvio akışı.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
// PEVEK_NUVIO_CHEERIO=1: Nuvio'nun kısıtlı cheerio taklidiyle çalış
const cheerio = process.env.PEVEK_NUVIO_CHEERIO ? require('./nuvio-cheerio.cjs') : require('cheerio');
globalThis.CryptoJS = require('crypto-js'); // Nuvio bunu kendisi sağlar
const enginePath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(here, '..', 'engine', 'nuvio', 'engine.js');

const server = await startServer(0);
const BASE = 'http://127.0.0.1:' + server.address().port;
const sub = s => JSON.parse(JSON.stringify(s).split('{BASE}').join(BASE));
const recipe = sub(JSON.parse(fs.readFileSync(path.join(here, 'recipe.json'), 'utf8')));
const exp = sub(JSON.parse(fs.readFileSync(path.join(here, 'expected.json'), 'utf8')));

let failed = 0;
async function t(name, fn) {
  try { await fn(); console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + (e.message || e).split('\n').join('\n    ')); }
}

let mod;
if (process.argv[2]) {
  // Üretilmiş Nuvio sağlayıcısını Nuvio'nun yaptığı gibi sarmalayarak yükle.
  const code = fs.readFileSync(enginePath, 'utf8');
  const module = { exports: {} };
  new Function('module', 'exports', 'require', 'fetch', 'console', code)(module, module.exports, require, fetch, console);
  mod = module.exports;
  console.log('Üretilmiş sağlayıcı: ' + path.basename(enginePath));
  await t('getStreams fonksiyonu dışa aktarılıyor', () => assert.equal(typeof mod.getStreams, 'function'));
} else {
  mod = require(enginePath);
  const engine = mod.createPevekEngine(recipe, { cheerio, fetch });
  console.log('JS motoru: ' + BASE);

  await t('adres çözümleme', () => exp.abs.forEach(([b, r, want]) => assert.equal(mod.pevekAbs(b, r), want)));
  await t('arama', async () => {
    const items = await engine.search(exp.search.query);
    assert.deepEqual(items.map(i => ({ title: i.title, url: i.url, poster: i.poster, year: i.year })), exp.search.items);
  });
  await t('film ayrıntısı', async () => {
    const d = await engine.load(exp.film.url);
    assert.equal(d.title, exp.film.title);
    assert.equal(d.poster, exp.film.poster);
    assert.equal(d.plot, exp.film.plot);
    assert.equal(d.year, exp.film.year);
    assert.deepEqual(d.tags, exp.film.tags);
    assert.deepEqual(d.episodes, []);
  });
  await t('film bağlantıları', async () => {
    const r = await engine.links(exp.film.url);
    assert.deepEqual(r.streams.map(s => s.url), exp.film.streams);
    assert.deepEqual(r.embeds.map(e => e.url), exp.film.embeds);
  });
  await t('dizi bölümleri (sezon sayfaları dahil)', async () => {
    const d = await engine.load(exp.dizi.url);
    assert.equal(d.title, exp.dizi.title);
    assert.deepEqual(d.episodes.map(e => ({ season: e.season, episode: e.episode, url: e.url })), exp.dizi.episodes);
  });
  await t('bölüm bağlantıları (alternatif + iframe + kaçışlı JSON)', async () => {
    const r = await engine.links(exp.dizi.episodes[0].url);
    assert.deepEqual(r.streams.map(s => s.url), exp.dizi.episodeStreams);
    assert.deepEqual(r.embeds.map(e => e.url), exp.dizi.episodeEmbeds);
  });
  await t('AJAX oynatıcı (DooPlay)', async () => {
    const r = await engine.links(exp.ajaxFilm.url);
    assert.deepEqual(r.streams.map(s => s.url), exp.ajaxFilm.streams);
    assert.deepEqual(r.embeds.map(e => e.url), exp.ajaxFilm.embeds);
  });
  await t('base64 ile gizli oynatıcı + uzantısız akış yoklama', async () => {
    const r = await engine.links(exp.hiddenFilm.url);
    assert.deepEqual(r.streams.map(s => s.url), exp.hiddenFilm.streams);
    assert.deepEqual(r.streams.map(s => !!s.m3u8), exp.hiddenFilm.m3u8);
    assert.deepEqual(r.embeds.map(e => e.url), exp.hiddenFilm.embeds);
  });
  await t('gömülü oynatıcılar: paketli JS, AES, ok.ru, FirePlayer, oynatma API', async () => {
    const r = await engine.links(exp.labFilm.url);
    assert.deepEqual(r.streams.map(s => s.url), exp.labFilm.streams);
  });
  await t('yaygın oynatıcılar: Dood, StreamTape, Voe (yönlendirme), ContentX, \\x, Sibnet, MixDrop', async () => {
    const r = await engine.links(exp.labFilm2.url);
    assert.deepEqual(r.streams.map(s => s.url.replace(/~[A-Za-z0-9]{10}\?/, '~RANDOM10?')), exp.labFilm2.streams);
  });
  await t('zengin ayrıntı: schema.org, puan, süre, oyuncu, fragman, benzerler', async () => {
    const f = exp.richFilm, d = await engine.load(f.url);
    assert.equal(d.title, f.title); assert.equal(d.year, f.year); assert.deepEqual(d.tags, f.tags);
    assert.equal(d.plot, f.plot); assert.equal(d.duration, f.duration); assert.equal(d.rating, f.rating);
    assert.deepEqual(d.actors, f.actors); assert.equal(d.trailer, f.trailer);
    assert.deepEqual(d.recommendations.map(x => [x.title, x.url, x.poster]), f.recommendations);
  });
  for (const k of ['fetchSearch', 'jsonSearch']) {
    await t('arama: ' + (k === 'fetchSearch' ? 'özel başlık + JSON içinde HTML' : 'düz JSON API kartları'), async () => {
      const e2 = mod.createPevekEngine(Object.assign({}, recipe, { search: exp[k].rule }), { cheerio, fetch });
      assert.deepEqual(await e2.search('x'), exp[k].items);
    });
  }
  await t('base64 kaynak listesi (option value)', async () => {
    const r = await engine.links(exp.mirrorFilm.url);
    assert.deepEqual(r.embeds.map(e => e.url), exp.mirrorFilm.embeds);
  });
  await t('ayrı izleme sayfası ("Watch now" düğmesi)', async () => {
    const r = await engine.links(exp.watchFilm.url);
    assert.deepEqual(r.embeds.map(e => e.url), exp.watchFilm.embeds);
  });
  await t('süre bütçesi dolunca hata vermeden boş döner (Nuvio 60 sn sınırı)', async () => {
    const p = mod.createPevekProvider(recipe, { cheerio, fetch: fakeFetch, tmdbApiKey: 'test', budgetMs: -1 });
    const t0 = Date.now();
    const r = await p.getStreams('1399', 'tv', 1, 1);
    assert.ok(Array.isArray(r) && r.length === 0);
    assert.ok(Date.now() - t0 < 5000);
  });
  mod = mod.createPevekProvider(recipe, { cheerio, fetch: fakeFetch, tmdbApiKey: 'test' });
}

// TMDB'yi taklit eden fetch: Nuvio akışını uçtan uca dener.
function fakeFetch(url, o) {
  if (String(url).includes('themoviedb') && String(url).includes('/find/')) {
    // IMDb → TMDB çevirisi (Nuvio, Cinemeta içeriğinde "tt…" kimliği gönderir)
    const body = String(url).includes('/find/tt0000002') ? { movie_results: [], tv_results: [{ id: 2 }] } : { movie_results: [{ id: 1 }], tv_results: [] };
    return Promise.resolve({ url, json: async () => body, text: async () => JSON.stringify(body) });
  }
  if (String(url).includes('themoviedb')) {
    const isTv = String(url).includes('/tv/');
    const body = isTv
      ? { name: 'Örnek Dizi', original_name: 'Sample Show', first_air_date: '2019-04-01' }
      : { title: 'Örnek Film', original_title: 'Sample Movie', release_date: '2021-02-02' };
    return Promise.resolve({ url, json: async () => body, text: async () => JSON.stringify(body) });
  }
  return fetch(url, o);
}

if (!process.argv[2]) {
  await t('Nuvio getStreams: film', async () => {
    const s = await mod.getStreams('1', 'movie');
    assert.deepEqual(s.map(x => x.url), exp.film.streams);
    assert.equal(s[0].headers.Referer.startsWith(BASE), true);
  });
  await t('Nuvio getStreams: dizi S1E1', async () => {
    const s = await mod.getStreams('2', 'tv', 1, 1);
    assert.deepEqual(s.map(x => x.url), exp.dizi.episodeStreams);
  });
  await t('Nuvio getStreams: IMDb kimliği (tt…) ve "series" türü', async () => {
    assert.deepEqual((await mod.getStreams('tt0000001', 'movie')).map(x => x.url), exp.film.streams);
    assert.deepEqual((await mod.getStreams('tt0000002', 'series', 1, 1)).map(x => x.url), exp.dizi.episodeStreams);
  });
  await t('Nuvio getStreams: olmayan bölüm boş döner', async () => {
    assert.deepEqual(await mod.getStreams('2', 'tv', 9, 9), []);
  });
}

server.close();
if (failed) { console.log(failed + ' test başarısız'); process.exit(1); }
console.log('Tüm JS testleri geçti.');
