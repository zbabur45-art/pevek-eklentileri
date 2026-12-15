// Fikstür sitesi: hem JS hem Kotlin testleri bunu kullanır. Kullanım: node server.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'site');
const routes = [
  [/^\/page\/\d+\/$/, 'home.html'],
  [/^\/film\/ornek-film\/$/, 'film.html'],
  [/^\/embed\/abc$/, 'embed-abc.html'],
  [/^\/embed\/xyz$/, 'embed-xyz.html'],
  [/^\/dizi\/ornek-dizi\/$/, 'dizi.html'],
  [/^\/dizi\/ornek-dizi\/sezon-2\/$/, 'sezon2.html'],
  [/^\/dizi\/ornek-dizi\/sezon-\d+\/bolum-\d+\/$/, 'bolum.html'],
  [/^\/alt\/2\/$/, 'alt2.html'],
  [/^\/film\/ajax-film\/$/, 'ajax-film.html'],
  [/^\/film\/gizli-film\/$/, 'gizli-film.html'],
  [/^\/film\/izleme-film\/$/, 'izleme-film.html'],
  [/^\/watch\/99\/$/, 'watch-99.html'],
  [/^\/film\/lab-film\/$/, 'lab-film.html'],
  [/^\/film\/zengin-film\/$/, 'zengin-film.html'],
  [/^\/film\/ayna-film\/$/, 'ayna-film.html'],
  [/^\/embed\/packed\/$/, 'embed-packed.html'],
  [/^\/embed\/aes\/$/, 'embed-aes.html'],
  [/^\/embed\/okru\/$/, 'embed-okru.html'],
  [/^\/embed\/fire\/$/, 'embed-fire.html'],
  [/^\/embed\/api\/$/, 'embed-api.html'],
  [/^\/embed\/dood\/$/, 'embed-dood.html'],
  [/^\/embed\/tape\/$/, 'embed-tape.html'],
  [/^\/embed\/voe\/$/, 'embed-voe.html'],
  [/^\/embed\/cx\/$/, 'embed-cx.html'],
  [/^\/embed\/hex\/$/, 'embed-hex.html'],
  [/^\/embed\/sibnet\/$/, 'embed-sibnet.html'],
  [/^\/embed\/mix\/$/, 'embed-mix.html'],
  [/^\/film\/lab2-film\/$/, 'lab2-film.html'],
];

export function startServer(port = 0) {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/stream/') {
      res.writeHead(200, { 'Content-Type': 'application/vnd.apple.mpegurl' });
      res.end('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000\n/api/stream/720.m3u8\n');
      return;
    }
    if (u.pathname === '/api/videos/77/playback') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ node: 'a', url: 'https://cdn.test/api/77/master.m3u8?token=1', expires: 1 }).split('/').join('\\/'));
      return;
    }
    if (req.method === 'POST' && u.pathname === '/player/index.php' && u.searchParams.get('do') === 'getVideo') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(u.searchParams.get('data') === 'abcdef0123456789abcdef01'
        ? '{"hls":true,"videoSource":"https:\\/\\/cdn.test\\/fire\\/master.txt","securedLink":"https:\\/\\/cdn.test\\/fire\\/master.m3u8?md5=x"}'
        : '{}');
      return;
    }
    if (u.pathname.startsWith('/pass_md5/')) {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('https://cdn.test/dood/abc~');
      return;
    }
    if (u.pathname === '/source2.php' && u.searchParams.get('v') === 'cx77') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"playlist":[{"sources":[{"file":"https:\\/\\/cdn.test\\/cx\\/77.m3u8","type":"hls"}]}]}');
      return;
    }
    if (u.pathname === '/api/ara') {
      // HDFilmCehennemi gibi: başlıksız istek koruma sayfası alır, "X-Requested-With: fetch" ile JSON içinde HTML döner.
      if (req.headers['x-requested-with'] !== 'fetch') { res.writeHead(403, { 'Content-Type': 'text/html' }); res.end('<title>Just a moment...</title>cloudflare'); return; }
      const h = 'http://' + req.headers.host;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ query: '<svg viewBox="0 0 1 1"><path d="M0"/></svg>', results: [
        '<a href="' + h + '/film/ara-1/" class="search-result"><img src="https://img.test/a1.webp" alt="Ara Film"><div class="meta"><span class="year">2020</span></div></a>',
        '<a href="' + h + '/film/ara-2/" class="search-result"><img src="https://img.test/a2.webp" alt="Ara Dizi"><div class="meta"><span class="year">2018</span></div></a>',
      ] }).split('/').join('\\/'));
      return;
    }
    if (u.pathname === '/api/liste') {
      // Düz JSON API: {title,url,poster} nesneleri kartlara dönüşür.
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', data: { items: [
        { id: 1, title: 'Json Film', url: '/film/json-1/', poster: 'https://img.test/j1.jpg', year: 2021 },
        { id: 2, name: 'Json Dizi & Ötesi', link: 'https://site.test/dizi/json-2/', image: 'https://img.test/j2.jpg', release_date: '2019-05-01' },
        { id: 3, label: 'Adressiz' },
      ] } }));
      return;
    }
    if (u.pathname === '/embed/voe-yonlen/') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end("<html><body><script>window.location.href = 'http://" + req.headers.host + "/embed/voe/';</script></body></html>");
      return;
    }
    if (u.pathname === '/oynat/') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><html><body><video></video></body></html>');
      return;
    }
    if (req.method === 'POST' && u.pathname === '/wp-admin/admin-ajax.php') {
      let body = '';
      req.on('data', c => body += c);
      req.on('end', () => {
        const p = new URLSearchParams(body);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (p.get('action') !== 'doo_player_ajax' || p.get('post') !== '42') { res.end('{}'); return; }
        const n = p.get('nume');
        res.end(n === '1'
          ? JSON.stringify({ embed_url: '<iframe src="https://player.test/e/42-' + n + '" frameborder="0"></iframe>', type: 'iframe' })
          : JSON.stringify({ embed_url: 'https:\/\/cdn3.test\/hls\/42\/master.m3u8', type: 'dtshcode' }));
      });
      return;
    }
    let file = null;
    if (u.pathname === '/') file = u.searchParams.has('s') ? 'search.html' : 'home.html';
    else for (const [re, f] of routes) if (re.test(u.pathname)) { file = f; break; }
    if (!file) { res.writeHead(404); res.end('yok'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(dir, file)));
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r(server)));
}

if (process.argv[1] && process.argv[1].endsWith('server.mjs')) {
  const s = await startServer(Number(process.argv[2] || 8765));
  console.log('Fikstür sitesi: http://127.0.0.1:' + s.address().port);
}
