/* Kanal D — Pêvek ile üretildi. Kaynak: sites/kanald.json */
var PEVEK_RECIPE = {"schema":1,"id":"kanald","name":"Kanal D","mainUrl":"https://www.kanald.com.tr","lang":"tr","types":["Movie","TvSeries","Documentary","Anime","Live","Music"],"iconUrl":"","version":10,"headers":{},"search":{"url":"{mainUrl}/arama?q={query}","method":"GET","body":null,"item":"div.item","title":"h3@text || .title@text || [class*=title]@text","href":"a@href","poster":"img@data-src || img@src","year":null,"headers":null},"mainPage":[{"name":"Son Eklenenler","url":"{mainUrl}/","item":"div.swiper-slide.visible"},{"name":"Yepyeni Fragmanlar","url":"{mainUrl}/","item":"div.container-fluid.section-story-container div.swiper-slide.visible"},{"name":"Taptaze Bölümler","url":"{mainUrl}/","item":"div.container-fluid.section-story div.swiper-slide.visible"},{"name":"shorts","url":"{mainUrl}/","item":"div.d-shorts-container div.swiper-slide.visible"},{"name":"Foto Galeri","url":"{mainUrl}/foto-galeri/?page={page}","item":"div.item"},{"name":"Sinemalar","url":"{mainUrl}/sinemalar/?page={page}","item":"div.item"},{"name":"Retro Diziler","url":"{mainUrl}/retro-d/","item":"div.swiper-slide"},{"name":"CANLI","url":"{mainUrl}/canli-yayin","item":null}],"load":{"title":"h1@text || meta[property=og:title]@content || title@text","poster":"meta[property=og:image]@content","plot":"meta[property=og:description]@content || meta[name=description]@content","year":null,"tags":null,"episodes":null,"rating":null,"duration":null,"actors":null,"trailer":null,"background":null,"recommendations":null},"links":{"iframe":"iframe@src || iframe@data-src || iframe@data-lazy-src","alternatives":null,"videoRegex":["(https?://[^\"'\\s<>]+?\\.m3u8[^\"'\\s<>]*)","(https?://[^\"'\\s<>]+?\\.mp4[^\"'\\s<>]*)","(?:^|[^\\w-])[\"']?file[\"']?\\s*:\\s*[\"']([^\"'\\s]+)[\"']","(?:^|[^\\w-])[\"']?(?:streamUrl|stream_url|hls|hlsUrl|hls_url|hlsSrc|videoUrl|video_url|videoSrc|m3u8|playlistUrl|wurl)[\"']?\\s*[:=]\\s*[\"']([^\"'\\s]+)[\"']","(?:^|[^\\w-])[\"']?src[\"']?\\s*:\\s*[\"']([^\"'\\s]+\\.(?:m3u8|mp4)(?:\\?[^\"'\\s]*)?)[\"']","fetch\\(\\s*[\"']([^\"']*(?:playback|play|video|stream|source|hls|m3u8|media)[^\"']*)[\"']"],"followDepth":2,"referer":null,"useExtractors":true,"capturedHosts":["kanaldvod.duhnet.tv","static.kanald.com.tr","dmxleo.dailymotion.com","cdndirector.dailymotion.com","vod3.cf.dmcdn.net","fonts.googleapis.com","geo.dailymotion.com","dailymotion.com","kanald-tr.2cnt.net"],"ajax":[]},"nuvio":{"enabled":true},"liveUrl":"{mainUrl}/canli-yayin"};
var PEVEK_TMDB_KEY = "";
/*
 * Pêvek Nuvio motoru (docs/TARIF.md, şema 1).
 * RecipeEngine.kt ile aynı algoritma. async/await kullanılmaz: eski Hermes ve yeni QuickJS
 * çalışma ortamlarının ikisinde de çalışsın diye yalnız Promise zinciri vardır.
 * Gerekenler: fetch, require('cheerio-without-node-native') (Nuvio sağlar).
 */
var PEVEK_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
var PEVEK_IFRAME = 'iframe@src || iframe@data-src || iframe@data-lazy-src';
var PEVEK_VIDEO_RE = [
  '(https?://[^"\'\\s<>]+?\\.m3u8[^"\'\\s<>]*)',
  '(https?://[^"\'\\s<>]+?\\.mp4[^"\'\\s<>]*)',
  '(?:^|[^\\w-])["\']?file["\']?\\s*:\\s*["\']([^"\'\\s]+)["\']',
  '(?:^|[^\\w-])["\']?(?:streamUrl|stream_url|hls|hlsUrl|hls_url|hlsSrc|videoUrl|video_url|videoSrc|m3u8|playlistUrl|wurl)["\']?\\s*[:=]\\s*["\']([^"\'\\s]+)["\']',
  '(?:^|[^\\w-])["\']?src["\']?\\s*:\\s*["\']([^"\'\\s]+\\.(?:m3u8|mp4)(?:\\?[^"\'\\s]*)?)["\']',
  'fetch\\(\\s*["\']([^"\']*(?:playback|play|video|stream|source|hls|m3u8|media)[^"\']*)["\']'
];
var PEVEK_LOAD_TITLE = 'h1@text || meta[property=og:title]@content || title@text';
var PEVEK_JUNK = ['googletagmanager', 'google-analytics', 'doubleclick', 'facebook.com/plugins', 'disqus',
  'youtube.com/subscribe', 'recaptcha', '/ads/', 'adservice', 'histats', 'yandex.ru/metrika', 'twitter.com/intent'];
var PEVEK_NOT_MEDIA = /\.(js|css|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|json)(\?|$)/i;
var PEVEK_VIDEO = /\.(m3u8|mp4|mkv|webm|mpd)(\?|#|$)|\/(hls|playlist|master)[^\/]*\.m3u8|\.m3u8/i;
var PEVEK_URL_ATTRS = ['href', 'src', 'data-src', 'data-lazy-src', 'data-original', 'poster', 'data-href', 'data-url', 'data-link', 'data-video', 'data-embed'];

var PEVEK_WATCH_WORDS = ["watch", "watch now", "watch online", "izle", "hemen izle", "şimdi izle", "filmi izle", "play", "oynat", "ansehen", "jetzt ansehen", "stream", "guarda", "guarda ora", "ver", "ver ahora", "ver online", "regarder", "assistir", "مشاهدة", "شاهد", "مشاهدة الآن", "شاهد الآن", "смотреть", "xem", "tonton"];
var PEVEK_WATCH_PATH = /^https?:\/\/[^\/]+(\/[^?#]*)?\/(watch|izle|play|player|oynat|ansehen|guarda|regarder|assistir|watching)(\/|\?|$)/i;

function pevekWatchLinks($, loc) {
  var host = pevekHost(loc), out = [];
  $('a[href]').each(function (i, el) {
    if (out.length > 2) return false;
    var a = $(el), href = pevekAbs(loc, a.attr('href') || '');
    if (!/^http/.test(href) || pevekHost(href) !== host || href.split('#')[0] === loc.split('#')[0] || href.indexOf('#') >= 0) return;
    var text = String(a.text() || '').trim().toLowerCase().replace(/[▶►▷\s]+/g, ' ').trim();
    var byText = text.length >= 2 && text.length <= 40 && PEVEK_WATCH_WORDS.some(function (w) {
      return text === w || text.indexOf(w + ' ') === 0;
    });
    if ((byText || PEVEK_WATCH_PATH.test(href)) && out.indexOf(href) < 0) out.push(href);
  });
  // İkiden çok "İzle" bağlantısı: bu bir izle düğmesi değil, başka içeriklere giden liste (TV kanalı portalları)
  return out.length > 2 ? [] : out;
}

var PEVEK_JS_FRAME_SRC = /(?:(?:player|iframe|frame|video|embed|oynatici)[\w"'()\]\[.]{0,40}\.src\s*=|setAttribute\(\s*["']src["']\s*,)\s*["']((?:https?:)?\/[^"'\s]{2,300})["']/i;
var PEVEK_PLAYER_JSON_SRC = /"(src|file|source|stream|hls|playlist)"\s*:\s*"((?:https?:)?(?:\\?\/)[^"\s]*?(?:\.php|\/player|\/embed|\/live|\/stream|\/hls|\/play)[^"\s]{0,300})"/i;
var PEVEK_EMBED_JSON = /"(embedUrl|embed_url|iframeSrc|iframe_url|playerUrl|player_url|iframe|src)"\s*:\s*"((?:https?:)?\\?\/\\?\/[^"\s]{4,400})"/;
var PEVEK_EMBED_JSON_SRC_HINT = /iframe|embed|player|\/play|\/e\/|\/v\/|\.php/i;
var PEVEK_INLINE_POST = /\$\.post\(\s*["']([^"'\s]{2,200})["']\s*,\s*\{([^{}]{0,300})\}/;
var PEVEK_INLINE_POST_HINT = /stream|source|player|video|embed|play|watch|link/i;
var PEVEK_JS_FRAME_NOT = /\.(js|css|png|jpe?g|gif|webp|svg|ico|woff2?)(\?|$)/i;
var PEVEK_LIVE_OUT_TEXT = /(canl[ıiIİ] ?([iİI]zle|yay[ıiIİ]n)|watch live|live stream|canl[ıiIİ] tv)/i;
var PEVEK_LIVE_OUT_PATH = /(canl[ıi]|live|yayin|stream|\/tv)/i;
function pevekLiveOutLinks($, loc) {
  var host = pevekHost(loc), out = [];
  $('a[href]').each(function (i, el) {
    var a = $(el), href = pevekAbs(loc, a.attr('href') || '');
    if (!/^http/.test(href) || pevekHost(href) === host || !PEVEK_LIVE_OUT_PATH.test(href)) return;
    if (PEVEK_LIVE_OUT_TEXT.test(String(a.text() || '') + ' ' + (a.attr('title') || '')) && out.indexOf(href) < 0) out.push(href);
  });
  return out.length > 2 ? [] : out;
}

// ---- Ayrıntı sayfası varsayılanları (Recipe.kt Defaults ile aynı) ----
var PEVEK_LOAD_RATING = '[itemprop=ratingValue]@content || [itemprop=ratingValue]@text';
var PEVEK_LOAD_DURATION = '[itemprop=duration]@content || [itemprop=duration]@text';
var PEVEK_LOAD_ACTORS = "[itemprop=actor] [itemprop=name]@text || [itemprop=actor]@text || a[href*='/oyuncu/']@text || a[href*='/oyuncular/']@text || a[href*='/cast/']@text || a[href*='/actor/']@text || a[href*='/actors/']@text || a[href*='/star/']@text";
var PEVEK_LOAD_TRAILER = "iframe[src*='youtube.com/embed']@src || iframe[data-src*='youtube.com/embed']@data-src || [data-trailer*=youtu]@data-trailer || a[href*='youtube.com/watch']@href || a[href*='youtu.be/']@href";
var PEVEK_CARD_TITLE = 'a@title || img@alt || h2@text || h3@text || a@text || @text';
var PEVEK_CARD_HREF = 'a@href || @href';
var PEVEK_CARD_POSTER = 'img@data-src || img@data-lazy-src || img@src';

/** "7.8", "78" (100 üzerinden), "4,2" (best=5) → 10 üzerinden puan (Meta.rating ile aynı). */
function pevekRating(value, best) {
  var m = value != null ? /\d+(?:[.,]\d+)?/.exec(String(value)) : null;
  if (!m) return null;
  var v = parseFloat(m[0].replace(',', '.'));
  var bm = best != null ? /\d+(?:[.,]\d+)?/.exec(String(best)) : null;
  var b = bm ? parseFloat(bm[0].replace(',', '.')) : null;
  var r = (b && b > 0) ? v / b * 10 : ((v > 10 && v <= 100) ? v / 10 : v);
  return (r > 0 && r <= 10) ? Math.round(r * 10) / 10 : null;
}

/** "PT1H30M", "120 dk", "1 sa 45 dk" → dakika (Meta.duration ile aynı). */
function pevekDuration(text) {
  var t = String(text || '').trim();
  var iso = /^P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(t);
  if (iso) { var tot = (parseInt(iso[1] || '0', 10) * 60) + parseInt(iso[2] || '0', 10); return tot > 0 ? tot : null; }
  var hm = /(\d+)\s*(?:h|sa|saat|hour|std|ساعة)/i.exec(t), mm = /(\d+)\s*(?:m|dk|dak|min|мин|دقيقة)/i.exec(t);
  var h = hm ? parseInt(hm[1], 10) : 0;
  if (h > 0 || mm) { var d = h * 60 + (mm ? parseInt(mm[1], 10) : 0); return (d >= 1 && d <= 900) ? d : null; }
  var only = /^\d{2,3}$/.exec(t);
  if (only) { var n = parseInt(only[0], 10); return (n >= 10 && n <= 900) ? n : null; }
  return null;
}

/** schema.org (JSON-LD) verisi (Meta.ld ile aynı). */
var PEVEK_HTML_FRAG = /<(a|div|li|article|img|span|ul|section)[\s>]/i;
var PEVEK_JSON_URL = ['url', 'link', 'href', 'permalink', 'page_url', 'watch_url'];
var PEVEK_JSON_TITLE = ['title', 'name', 'baslik', 'original_title', 'label', 'post_title'];
var PEVEK_JSON_POSTER = ['poster', 'poster_url', 'image', 'img', 'thumbnail', 'thumb', 'cover', 'featured_image', 'poster_path'];
var PEVEK_JSON_YEAR = ['year', 'yil', 'release_date', 'first_air_date', 'date'];
var PEVEK_JSON_TYPE = ['type', 'media_type', 'tur'];

/** JSON yanıtını aranabilir HTML'e çevirir; JSON değilse null (Kotlin Meta.jsonToHtml ile aynı). */
function pevekJsonToHtml(body) {
  var t = String(body || '').replace(/^\s+/, '').replace(/^\uFEFF/, '');
  if (!(t[0] === '{' || t[0] === '[')) return null;
  var root;
  try { root = JSON.parse(t); } catch (e) { return null; }
  var sb = [];
  function esc(x) { return String(x).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function str(m, keys) {
    for (var i = 0; i < keys.length; i++) {
      var v = m[keys[i]];
      if (typeof v === 'string' && v.trim()) return v;
      if (typeof v === 'number') return pevekNum(v);
    }
    return null;
  }
  function walk(v, depth) {
    if (depth > 8 || v == null) return;
    if (typeof v === 'string') { if (PEVEK_HTML_FRAG.test(v)) sb.push(v + '\n'); return; }
    if (Array.isArray(v)) { v.forEach(function (x) { walk(x, depth + 1); }); return; }
    if (typeof v === 'object') {
      var url = str(v, PEVEK_JSON_URL), title = str(v, PEVEK_JSON_TITLE);
      if (url != null && title != null && !PEVEK_HTML_FRAG.test(title)) {
        var h = '<div class="pevek-item"><a href="' + esc(url) + '" title="' + esc(title) + '">' + esc(title) + '</a>';
        var po = str(v, PEVEK_JSON_POSTER); if (po != null) h += '<img src="' + esc(po) + '" alt="' + esc(title) + '">';
        var y = str(v, PEVEK_JSON_YEAR); if (y != null) h += '<span class="year">' + esc(y) + '</span>';
        var ty = str(v, PEVEK_JSON_TYPE); if (ty != null) h += '<span class="type">' + esc(ty) + '</span>';
        sb.push(h + '</div>\n');
      }
      Object.keys(v).forEach(function (k) { walk(v[k], depth + 1); });
    }
  }
  walk(root, 0);
  return '<html><body>' + sb.join('') + '</body></html>';
}
// Kotlin Number.toString() ile aynı: tam sayı "2021", kesirli "8.5"
function pevekNum(n) { return String(n); }

function pevekOrigin(u) { var m = /^(https?:\/\/[^\/?#]+)/i.exec(String(u || '')); return m ? m[1] : ''; }

function pevekLd(scripts) {
  var TYPES = /^(Movie|TVSeries|TVSeason|TVEpisode|Episode|VideoObject|CreativeWork|CreativeWorkSeries)$/i;
  function find(n, depth) {
    if (depth > 4 || n == null) return null;
    if (Array.isArray(n)) { for (var i = 0; i < n.length; i++) { var f = find(n[i], depth + 1); if (f) return f; } return null; }
    if (typeof n !== 'object') return null;
    var t = n['@type'], types = Array.isArray(t) ? t : (t != null ? [t] : []);
    for (var j = 0; j < types.length; j++) if (TYPES.test(String(types[j]))) return n;
    if (Array.isArray(n['@graph'])) { var g = find(n['@graph'], depth + 1); if (g) return g; }
    if (n.mainEntity) { var me = find(n.mainEntity, depth + 1); if (me) return me; }
    return null;
  }
  function str(v) { if (typeof v === 'string') { v = v.trim(); return v || null; } if (typeof v === 'number') return String(v); return null; }
  function strings(v) {
    if (Array.isArray(v)) return v.map(str).filter(Boolean);
    var s = str(v); return s ? s.split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [];
  }
  function names(v) {
    if (Array.isArray(v)) { var o = []; v.forEach(function (x) { o = o.concat(names(x)); }); return o; }
    if (v && typeof v === 'object') { var nm = str(v.name); return nm ? [nm] : []; }
    return strings(v);
  }
  function image(v) {
    if (typeof v === 'string') return (/^https?:/.test(v) || v.charAt(0) === '/') ? v : null;
    if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) { var x = image(v[i]); if (x) return x; } return null; }
    if (v && typeof v === 'object') return str(v.url) || str(v.contentUrl);
    return null;
  }
  for (var i = 0; i < scripts.length; i++) {
    var root; try { root = JSON.parse(String(scripts[i]).trim()); } catch (e) { continue; }
    var o = find(root, 0);
    if (!o) continue;
    var year = null;
    ['datePublished', 'dateCreated', 'startDate', 'uploadDate'].forEach(function (k) {
      if (year == null) { var s = str(o[k]); var m = s ? /(19|20)\d{2}/.exec(s) : null; if (m) year = parseInt(m[0], 10); }
    });
    var ar = o.aggregateRating && typeof o.aggregateRating === 'object' ? o.aggregateRating : null;
    var tr = o.trailer;
    return {
      title: str(o.name), poster: image(o.image) || image(o.thumbnailUrl), plot: str(o.description), year: year,
      tags: strings(o.genre).slice(0, 12), actors: names(o.actor || o.actors).slice(0, 20),
      rating: ar ? pevekRating(str(ar.ratingValue), str(ar.bestRating)) : null,
      duration: str(o.duration) ? pevekDuration(str(o.duration)) : null,
      trailer: (tr && typeof tr === 'object') ? (str(tr.embedUrl) || str(tr.url)) : str(tr)
    };
  }
  return null;
}

function pevekYoutubeWatch(u) {
  var m = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(String(u || ''));
  return m ? 'https://www.youtube.com/watch?v=' + m[1] : null;
}

/** JSON/HTML kaçış kodlarını temizler (\/, \u0026, &quot; …). */
function pevekClean(t) {
  return String(t).split('&quot;').join('"').split('&#34;').join('"').split('&#39;').join("'").split('&#039;').join("'").split('&amp;').join('&')
    .split('\\"').join('"').split('\\/').join('/').split('\\u0026').join('&').split('\\u003d').join('=').split('\\u003D').join('=');
}

/** Dean Edwards paketleyicisini (eval(function(p,a,c,k,e,d)…)) açar. */
function pevekUnpack(src) {
  var out = [], re = /\}\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\('\|'\)/g, m, n = 0;
  while ((m = re.exec(src)) !== null && n++ < 5) {
    try {
      var p = m[1], a = parseInt(m[2], 10), c = parseInt(m[3], 10), k = m[4].split('|');
      var e = function (x) { return (x < a ? '' : e(Math.floor(x / a))) + ((x = x % a) > 35 ? String.fromCharCode(x + 29) : x.toString(36)); };
      var dict = {};
      while (c-- > 0) { var key = e(c); dict[key] = k[c] ? k[c] : key; }
      out.push(p.replace(/\b\w+\b/g, function (w) { return Object.prototype.hasOwnProperty.call(dict, w) ? dict[w] : w; }).split("\\'").join("'"));
    } catch (err) { }
  }
  return out;
}

// ---- Yaygın oynatıcılar (Players.kt ile aynı mantık; CloudStream'in açık kaynak çözücülerinden) ----
var PEVEK_DOOD = /\/pass_md5\/[^'"\s<>]+/;
var PEVEK_TAPE = /botlink'\)\.innerHTML\s*=\s*([^;\n]+)/;
var PEVEK_VOE = /type=["']application\/json["'][^>]*>\s*\[\s*"([^"]{20,})"/;
var PEVEK_OPEN_PLAYER = /window\.openPlayer\(\s*'([^']+)'/;
var PEVEK_DM = /dailymotion\.com\/(?:embed\/)?video\/([kx][A-Za-z0-9]+)|geo\.dailymotion\.com\/player[^?]*\?(?:[^#]*&)?video=([kx][A-Za-z0-9]+)/;
var PEVEK_REDIRECT = /window\.location(?:\.href)?\s*=\s*["'](https?:\/\/[^"']+)["']|http-equiv=["']refresh["'][^>]*url=([^"'>\s]+)/i;

/** StreamTape'in dize birleştirmesini hesaplar. */
function pevekEvalConcat(expr) {
  var re = /\(?\s*['"]([^'"]*)['"]\s*\)?((?:\.substring\(\s*\d+\s*(?:,\s*\d+\s*)?\))*)/g, m, out = '', any = false;
  while ((m = re.exec(expr)) !== null) {
    if (m[0] === '') { re.lastIndex++; continue; }
    var str = m[1], sre = /\.substring\(\s*(\d+)\s*(?:,\s*(\d+)\s*)?\)/g, c;
    while ((c = sre.exec(m[2])) !== null) {
      var a = Math.min(parseInt(c[1], 10), str.length);
      str = c[2] ? str.substring(a, Math.max(a, Math.min(parseInt(c[2], 10), str.length))) : str.substring(a);
    }
    out += str; any = true;
  }
  return (any && out.indexOf('//') === 0) ? out : null;
}

/** Voe şifresi: rot13 → işaretleri at → base64 → karakter kaydır (-3) → ters çevir → base64 → JSON */
function pevekVoe(p) {
  try {
    var r = p.replace(/[A-Za-z]/g, function (c) {
      var b = c <= 'Z' ? 65 : 97;
      return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b);
    });
    ['@$', '^^', '~@', '%?', '*~', '!!', '#&'].forEach(function (pat) { r = r.split(pat).join('_'); });
    r = r.split('_').join('');
    var a = pevekB64(r); if (!a) return null;
    var sh = '';
    for (var i = 0; i < a.length; i++) sh += String.fromCharCode(a.charCodeAt(i) - 3);
    var j = pevekB64(sh.split('').reverse().join(''));
    return j ? JSON.parse(j) : null;
  } catch (e) { return null; }
}

/** \x68\x74… biçimindeki kaçışları çözer. Değişmezse null. */
function pevekUnhex(t) {
  if (String(t).indexOf('\\x') < 0) return null;
  var o = String(t).replace(/\\{1,2}x([0-9a-fA-F]{2})/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); });
  return o !== t ? o : null;
}

function pevekRandomToken() {
  var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', o = '';
  for (var i = 0; i < 10; i++) o += A.charAt(Math.floor(Math.random() * A.length));
  return o;
}

/** CryptoJS.AES.decrypt("şifreli", "parola") — Nuvio crypto-js sağlar. */
function pevekAes(ct, pass) {
  try {
    var C = (typeof CryptoJS !== 'undefined' && CryptoJS.AES) ? CryptoJS : require('crypto-js');
    return C.AES.decrypt(ct, pass).toString(C.enc.Utf8) || null;
  } catch (e) { return null; }
}

/** Gizlenmiş metinleri ortaya çıkarır: atob, paketlenmiş JS, CryptoJS şifresi. */
function pevekRevealed(body) {
  var out = [body], m, n = 0;
  var atobRe = /atob\(\s*["']([A-Za-z0-9+\/=_\\-]{16,})["']\s*\)/g;
  while ((m = atobRe.exec(body)) !== null && n++ < 20) { var d = pevekB64(m[1].replace(/\\/g, '')); if (d) out.push(d); }
  // Değişkene verilen base64 metin: window._vs = 'W3si…'; sonra JSON.parse(atob(window._vs))
  var avRe = /([A-Za-z_$][\w$.]*)\s*=\s*["']([A-Za-z0-9+\/=_-]{24,})["']/g; n = 0;
  while ((m = avRe.exec(body)) !== null && n++ < 20) {
    if (body.indexOf('atob(' + m[1]) >= 0) { var dv = pevekB64(m[2]); if (dv) out.push(dv); }
  }
  var packed = pevekUnpack(body);
  out = out.concat(packed);
  packed.forEach(function (x) { out = out.concat(pevekUnpack(x)); }); // iç içe paketlenmiş (RapidVid, VidMoxy)
  var aesRe = /AES\.decrypt\(\s*["']([A-Za-z0-9+\/=]{24,})["']\s*,\s*["']([^"']{1,200})["']/g; n = 0;
  while ((m = aesRe.exec(body)) !== null && n++ < 5) {
    var pt = pevekAes(m[1], m[2]);
    if (pt) { out.push(pt); out = out.concat(pevekUnpack(pt)); }
  }
  // \x68\x74… kaçışları
  out.slice().forEach(function (t) { var h = pevekUnhex(t); if (h) out.push(h); });
  return out;
}

function pevekB64(s) {
  var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var c = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  var bytes = [], buf = 0, bits = 0;
  for (var i = 0; i < c.length; i++) {
    var v = A.indexOf(c.charAt(i));
    if (v < 0) return null;
    buf = ((buf << 6) | v) & 0xFFFFFF; bits += 6;
    if (bits >= 8) { bits -= 8; bytes.push((buf >> bits) & 0xFF); }
  }
  var out = '';
  for (var j = 0; j < bytes.length; j++) out += String.fromCharCode(bytes[j]);
  try { return decodeURIComponent(escape(out)); } catch (e) { return out; }
}

function pevekCheerio() {
  try { return require('cheerio-without-node-native'); } catch (e) { }
  try { return require('cheerio'); } catch (e2) { }
  throw new Error('cheerio bulunamadı');
}

// ---------------- adres yardımcıları ----------------

function pevekNormalizePath(p) {
  var qi = p.indexOf('?');
  var query = qi >= 0 ? p.substring(qi) : '';
  var path = qi >= 0 ? p.substring(0, qi) : p;
  var parts = path.split('/');
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var seg = parts[i];
    if (seg === '.') { if (i === parts.length - 1) out.push(''); }
    else if (seg === '..') { if (out.length > 1) out.pop(); if (i === parts.length - 1) out.push(''); }
    else out.push(seg);
  }
  var joined = out.join('/');
  return (joined.charAt(0) === '/' ? joined : '/' + joined) + query;
}

function pevekAbs(base, raw) {
  var v = String(raw).trim().replace(/&amp;/g, '&');
  if (/^https?:\/\//.test(v)) return v;
  if (v.indexOf('//') === 0) return 'https:' + v;
  if (/^(data:|javascript:|#)/.test(v)) return v;
  var clean = String(base).split('#')[0];
  var om = /^(https?:\/\/[^\/?#]+)/.exec(clean);
  if (!om) return v;
  var origin = om[1];
  if (v.charAt(0) === '/') return origin + pevekNormalizePath(v);
  if (v.charAt(0) === '?') return clean.split('?')[0] + v;
  var path = clean.split('?')[0].substring(origin.length);
  var dir = path === '' ? '/' : (path.substring(0, path.lastIndexOf('/') + 1) || '/');
  return origin + pevekNormalizePath(dir + v);
}

function pevekCleanTitle(s) {
  return String(s).replace(/\s+/g, ' ').replace(/\s*(izle|türkçe dublaj|türkçe altyazılı|full hd|hd izle)\s*$/i, '').trim();
}

function pevekHost(u) {
  var m = /^https?:\/\/([^\/:?#]+)/.exec(u);
  return m ? m[1].replace(/^www\./, '') : '';
}

function pevekIsJunk(u) {
  var l = u.toLowerCase();
  for (var i = 0; i < PEVEK_JUNK.length; i++) if (l.indexOf(PEVEK_JUNK[i]) >= 0) return true;
  return false;
}

function pevekQuality(u) {
  var l = u.toLowerCase();
  if (l.indexOf('2160') >= 0 || l.indexOf('4k') >= 0) return '4K';
  var m = /(1080|720|480|360)p?/.exec(l);
  return m ? m[1] + 'p' : 'Auto';
}

// ---------------- seçici mini dili ----------------

var pevekSelCache = {};

function pevekParseSel(expr) {
  if (pevekSelCache[expr]) return pevekSelCache[expr];
  var alts = [];
  var parts = expr.split(' || ');
  for (var i = 0; i < parts.length; i++) {
    var raw = parts[i].trim();
    if (!raw) continue;
    var left = raw, regex = null;
    var r = raw.indexOf('~~');
    if (r >= 0) { left = raw.substring(0, r); regex = new RegExp(raw.substring(r + 2)); }
    left = left.trim();
    var css = left, attr = 'text';
    var at = left.lastIndexOf('@');
    if (at >= 0) {
      var cand = left.substring(at + 1).trim();
      if (/^[A-Za-z_][A-Za-z0-9_:-]*$/.test(cand)) { attr = cand; css = left.substring(0, at).trim(); }
    }
    alts.push({ css: css, attr: attr, regex: regex });
  }
  pevekSelCache[expr] = alts;
  return alts;
}

function pevekElements($, root, css) {
  if (!css) return [root];
  try {
    var found = root ? $(root).find(css) : $(css);
    var arr = [];
    for (var i = 0; i < found.length; i++) arr.push(found.eq(i));
    return arr;
  } catch (e) { return []; }
}

function pevekIsUrlAttr(attr, v) {
  var a = attr.toLowerCase();
  if (PEVEK_URL_ATTRS.indexOf(a) >= 0 || a.indexOf('url') >= 0) return true;
  if (a === 'content') return /^(https?:|\/)/.test(v);
  return false;
}

function pevekValue(el, alt, baseUrl) {
  var v;
  if (alt.attr === 'text' || alt.attr === 'ownText') v = (el.text() || '').replace(/\s+/g, ' ').trim();
  else if (alt.attr === 'html') v = el.html() || '';
  else v = (el.attr(alt.attr) || '').trim();
  if (!v) return null;
  if (pevekIsUrlAttr(alt.attr, v)) v = pevekAbs(baseUrl, v);
  if (!alt.regex) return v;
  var m = alt.regex.exec(v);
  if (!m) return null;
  var g = (m.length > 1 ? m[1] : m[0]);
  return g ? String(g).trim() || null : null;
}

function pevekFirst($, root, expr, baseUrl) {
  if (!expr) return null;
  var alts = pevekParseSel(expr);
  for (var i = 0; i < alts.length; i++) {
    var els = pevekElements($, root, alts[i].css);
    for (var j = 0; j < els.length; j++) {
      var v = pevekValue(els[j], alts[i], baseUrl);
      if (v) return v;
    }
  }
  return null;
}

function pevekAll($, root, expr, baseUrl) {
  var out = [];
  if (!expr) return out;
  var alts = pevekParseSel(expr);
  for (var i = 0; i < alts.length; i++) {
    var els = pevekElements($, root, alts[i].css);
    for (var j = 0; j < els.length; j++) {
      var v = pevekValue(els[j], alts[i], baseUrl);
      if (v && out.indexOf(v) < 0) out.push(v);
    }
  }
  return out;
}

// ---------------- başlık eşleştirme ----------------

function pevekNorm(s) {
  var map = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u', 'é': 'e', 'è': 'e', 'á': 'a', 'à': 'a', 'ñ': 'n' };
  var l = String(s || '').toLowerCase();
  var out = '';
  for (var i = 0; i < l.length; i++) { var c = l.charAt(i); out += map[c] !== undefined ? map[c] : c; }
  return out
    .replace(/\b(izle|full|hd|turkce|dublaj|altyazili|altyazi|film|dizi|online|watch|free|the)\b/g, ' ')
    .replace(/\(\d{4}\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function pevekScore(candidate, wanted) {
  var a = pevekNorm(candidate), b = pevekNorm(wanted);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.indexOf(b) === 0 || b.indexOf(a) === 0) return 0.85;
  var ta = a.split(' '), tb = b.split(' '), hit = 0;
  for (var i = 0; i < tb.length; i++) if (ta.indexOf(tb[i]) >= 0) hit++;
  return hit / Math.max(ta.length, tb.length) * 0.8;
}

// ---------------- motor ----------------

function createPevekEngine(recipe, opts) {
  opts = opts || {};
  var cheerio = opts.cheerio || pevekCheerio();
  var rawFetch = opts.fetch || fetch;
  // Nuvio eklentiyi 60 sn'de keser ve o ana kadar bulunanlar da kaybolur. Süre bütçesi dolunca yeni istek
  // atılmaz (hatayla döner, döngüler elindekiyle biter); tek bir istek de en çok 15 sn bekletilir.
  var doFetch = function (url, o) {
    var b = opts.budget;
    if (b && b.until && Date.now() > b.until) return Promise.reject(new Error('süre doldu'));
    var p = rawFetch(url, o);
    if (typeof setTimeout === 'undefined') return p;
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('zaman aşımı: ' + url)); }, (b && b.perRequest) || 15000);
      p.then(function (r) { clearTimeout(t); resolve(r); }, function (e) { clearTimeout(t); reject(e); });
    });
  };
  var base = String(recipe.mainUrl).trim().replace(/\/+$/, '');
  var search = recipe.search || {};
  var load = recipe.load || {};
  var links = recipe.links || {};
  var linkIframe = links.iframe || PEVEK_IFRAME;
  // Tarifteki kalıplar + güncel varsayılanlar (eski tarifler de yeni kalıplardan yararlansın)
  var videoRe = (links.videoRegex || []).concat(PEVEK_VIDEO_RE.filter(function (p) { return (links.videoRegex || []).indexOf(p) < 0; }));
  var followDepth = Math.max(0, Math.min(4, links.followDepth == null ? 2 : links.followDepth));
  var captured = links.capturedHosts || [];
  var log = opts.log || function () { };

  function fill(t, query, page) {
    var s = String(t).split('{mainUrl}').join(base);
    if (query != null) s = s.split('{query}').join(encodeURIComponent(query)).split('{queryRaw}').join(query);
    if (page != null) s = s.split('{page}').join(String(page));
    return s;
  }

  function headers(referer) {
    var h = { 'User-Agent': PEVEK_UA, 'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8' };
    var rh = recipe.headers || {};
    for (var k in rh) if (Object.prototype.hasOwnProperty.call(rh, k)) h[k] = rh[k];
    if (referer) h['Referer'] = referer;
    return h;
  }

  function get(url, referer, method, body, extra) {
    var h = headers(referer || base + '/');
    var o = { method: method || 'GET', headers: h };
    if (method === 'POST') {
      h['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
      h['X-Requested-With'] = 'XMLHttpRequest';
      o.body = body || '';
    }
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return doFetch(url, o).then(function (res) {
      return res.text().then(function (text) { return { url: res.url || url, body: text }; });
    });
  }

  // HTML ya da JSON yanıtı: JSON API'ler de aynı seçicilerle okunur (pevekJsonToHtml).
  function page(body) { return cheerio.load(pevekJsonToHtml(body) || body); }

  function parseItems($, item, loc, rule) {
    rule = rule || search;
    var out = [], seen = {};
    var els = pevekElements($, null, item);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var u = pevekFirst($, el, rule.href, loc);
      var t = pevekFirst($, el, rule.title, loc);
      if (!u || !t || !/^http/.test(u) || seen[u]) continue;
      seen[u] = 1;
      var y = pevekFirst($, el, rule.year, loc);
      var ym = y ? /(19|20)\d{2}/.exec(y) : null;
      var po = pevekFirst($, el, rule.poster, loc);
      out.push({ title: pevekCleanTitle(t), url: u, poster: (po && /^http/.test(po)) ? po : null, year: ym ? parseInt(ym[0], 10) : null });
    }
    return out;
  }

  function doSearch(query) {
    // Arama adresinde {query} yoksa: liste sayfaları ("a || b") taranır, adlar kelimeyle süzülür
    if (String(search.url).indexOf('{query}') < 0 && String(search.body || '').indexOf('{query}') < 0) {
      var words = pevekNorm(query).split(' ').filter(function (w) { return w; });
      var urls = String(search.url).split('||').map(function (x) { return x.trim(); }).filter(function (x) { return x; }).slice(0, 8);
      var all = [], seenU = {};
      var chain = Promise.resolve();
      urls.forEach(function (u) {
        chain = chain.then(function () {
          return get(fill(u, query), null, 'GET', null, search.headers).then(function (r) {
            parseItems(page(r.body), search.item, r.url).forEach(function (it) {
              if (seenU[it.url]) return; seenU[it.url] = 1;
              var t = pevekNorm(it.title);
              if (words.every(function (w) { return t.indexOf(w) >= 0; })) all.push(it);
            });
          }).catch(function () { });
        });
      });
      return chain.then(function () { return all; });
    }
    var isPost = String(search.method || 'GET').toUpperCase() === 'POST';
    var url = fill(search.url, query);
    return get(url, null, isPost ? 'POST' : 'GET', isPost ? fill(search.body || '', query) : null, search.headers).then(function (r) {
      return parseItems(page(r.body), search.item, r.url);
    });
  }

  function guess(res, s) {
    for (var i = 0; i < res.length; i++) { var m = res[i].exec(s); if (m) return parseInt(m[1], 10); }
    return null;
  }
  // Türkçede sayı önce gelir ("1-sezon-2-bolum", "1. Sezon"); İngilizcede sonra ("season-3").
  var SEASON_RES = [/(\d+)[-_\s.]*sezon/i, /(\d+)\s*\.?\s*season/i, /(?:sezon|season|staffel|temporada)[-_\s]*(\d+)/i, /\bs(\d{1,2})[-_\s]?e\d{1,3}\b/i];
  var EPISODE_RES = [/(\d+)[-_\s.]*b[öo]l[üu]m/i, /(\d+)\s*\.?\s*episode/i, /(?:b[öo]l[üu]m|episode|ep|folge|cap[ií]tulo)[-_\s.]*(\d+)/i, /\bs\d{1,2}[-_\s]?e(\d{1,3})\b/i];

  function episodesFrom($, loc, rule, counterBox, seen, out) {
    var els = pevekElements($, null, rule.item);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var href = pevekFirst($, el, rule.href || '@href || a@href', loc);
      // value/data-* gibi niteliklerden gelen göreli yol da tamamlanır (<option value="/dizi/1-bolum">)
      if (href && /^\.?\//.test(href)) href = pevekAbs(loc, href);
      if (!href || !/^http/.test(href) || seen[href]) continue;
      seen[href] = 1;
      counterBox.n++;
      var name = pevekFirst($, el, rule.name || '@text', loc);
      var hint = (name || '') + ' ' + href;
      var sv = pevekFirst($, el, rule.season, loc);
      var ev = pevekFirst($, el, rule.episode, loc);
      var season = (sv && /\d+/.exec(sv)) ? parseInt(/\d+/.exec(sv)[0], 10) : (guess(SEASON_RES, hint) || 1);
      var episode = (ev && /\d+/.exec(ev)) ? parseInt(/\d+/.exec(ev)[0], 10) : (guess(EPISODE_RES, hint) || counterBox.n);
      out.push({ name: name, url: href, season: season, episode: episode, poster: pevekFirst($, el, rule.poster, loc), plot: pevekFirst($, el, rule.plot, loc) });
    }
  }

  function doLoad(url) {
    return get(url).then(function (r) {
      var $ = page(r.body);
      var loc = r.url;
      var t0 = pevekFirst($, null, load.title || PEVEK_LOAD_TITLE, loc);
      var yv = pevekFirst($, null, load.year, loc);
      // schema.org verisi: seçicinin bulamadığı alanlar için yedek
      var ldTexts = [];
      $('script[type="application/ld+json"]').each(function (i, el) { ldTexts.push($(el).html() || ''); });
      var ld = pevekLd(ldTexts) || {};
      var tags = pevekAll($, null, load.tags, loc).slice(0, 12);
      var rv = pevekFirst($, null, load.rating || PEVEK_LOAD_RATING, loc);
      var dv = pevekFirst($, null, load.duration || PEVEK_LOAD_DURATION, loc);
      var actors = [];
      pevekAll($, null, load.actors || PEVEK_LOAD_ACTORS, loc).forEach(function (a) {
        a = String(a).trim();
        if (a.length >= 2 && a.length <= 60 && actors.indexOf(a) < 0 && actors.length < 20) actors.push(a);
      });
      var trRaw = pevekFirst($, null, load.trailer || PEVEK_LOAD_TRAILER, loc) || ld.trailer;
      var rec = load.recommendations;
      var info = {
        title: t0 ? pevekCleanTitle(t0) : (ld.title || url), url: url, episodes: [],
        poster: pevekFirst($, null, load.poster || 'meta[property=og:image]@content || img[itemprop=image]@src', loc) || (ld.poster ? pevekAbs(loc, ld.poster) : null),
        plot: pevekFirst($, null, load.plot || 'meta[property=og:description]@content || meta[name=description]@content', loc) || ld.plot || null,
        year: (yv && /(19|20)\d{2}/.exec(yv)) ? parseInt(/(19|20)\d{2}/.exec(yv)[0], 10) : (ld.year || null),
        tags: tags.length ? tags : (ld.tags || []),
        rating: (rv != null ? pevekRating(rv) : null) || (ld.rating || null),
        duration: (dv != null ? pevekDuration(dv) : null) || (ld.duration || null),
        actors: actors.length ? actors : (ld.actors || []),
        trailer: trRaw ? pevekYoutubeWatch(trRaw) : null,
        background: pevekFirst($, null, load.background, loc),
        recommendations: []
      };
      if (rec && rec.item) {
        var rseen = {};
        info.recommendations = parseItems($, rec.item, loc, {
          title: rec.title || PEVEK_CARD_TITLE, href: rec.href || PEVEK_CARD_HREF, poster: rec.poster || PEVEK_CARD_POSTER, year: null
        }).filter(function (x) {
          if (x.url.replace(/\/+$/, '') === url.replace(/\/+$/, '') || rseen[x.url]) return false;
          rseen[x.url] = 1; return true;
        }).slice(0, 20);
      }
      var rule = load.episodes;
      if (!rule || !rule.item) return info;
      var seen = {}, box = { n: 0 };
      episodesFrom($, loc, rule, box, seen, info.episodes);
      var extra = rule.seasonPages ? pevekAll($, null, rule.seasonPages, loc).filter(function (u) { return /^http/.test(u) && u !== loc; }).slice(0, 40) : [];
      var chain = Promise.resolve();
      extra.forEach(function (u) {
        chain = chain.then(function () {
          return get(u, loc).then(function (r2) { episodesFrom(page(r2.body), r2.url, rule, box, seen, info.episodes); })
            .catch(function () { });
        });
      });
      return chain.then(function () {
        info.episodes.sort(function (a, b) { return a.season - b.season || a.episode - b.episode; });
        return info;
      });
    });
  }

  function findVideoUrls(body, $, loc) {
    var out = [];
    function add(u) { if (out.indexOf(u) < 0) out.push(u); }
    var texts = [];
    pevekRevealed(body).forEach(function (t) { texts.push(t); texts.push(pevekClean(t)); });
    for (var p = 0; p < videoRe.length; p++) {
      var re;
      try { re = new RegExp(videoRe[p], 'g'); } catch (e) { continue; }
      for (var t = 0; t < texts.length; t++) {
        re.lastIndex = 0;
        var m;
        while ((m = re.exec(texts[t])) !== null) {
          if (m[0] === '') { re.lastIndex++; continue; }
          var raw = m.length > 1 ? m[1] : m[0];
          if (!raw || raw.indexOf('\\') >= 0 || !/^(https?:|\/)\S*$/.test(raw.trim())) continue;
          var u = pevekAbs(loc, raw.trim()).split('#')[0];
          if (/^http/.test(u) && !pevekIsJunk(u) && !PEVEK_NOT_MEDIA.test(u)) add(u);
        }
      }
    }
    if ($) pevekAll($, null, 'video source@src || video@src || source[type*=mpegurl]@src', loc).forEach(function (u) { if (/^http/.test(u)) add(u); });
    for (var h = 0; h < captured.length; h++) {
      var esc = captured[h].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var cre = new RegExp('https?://[^"\'\\s<>]*' + esc + '[^"\'\\s<>]*', 'g');
      var cm;
      while ((cm = cre.exec(texts[1])) !== null) if (PEVEK_VIDEO.test(cm[0])) add(cm[0]);
    }
    return out;
  }

  /** FirePlayer (Türk sitelerinde yaygın): kimlikten akış adresini API ile alır. */
  function firePlayer(body, loc) {
    var ids = [];
    pevekRevealed(body).forEach(function (t) {
      var re = /FirePlayer\(\s*["']([A-Za-z0-9]{16,64})["']/g, m;
      while ((m = re.exec(t)) !== null) if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
    });
    var origin = (/^https?:\/\/[^\/]+/.exec(loc) || [])[0];
    var out = [];
    if (!origin || !ids.length) return Promise.resolve(out);
    var chain = Promise.resolve();
    ids.slice(0, 3).forEach(function (id) {
      chain = chain.then(function () {
        var h = headers(loc);
        h['X-Requested-With'] = 'XMLHttpRequest';
        h['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
        return doFetch(origin + '/player/index.php?data=' + id + '&do=getVideo', { method: 'POST', headers: h, body: 'hash=' + id + '&r=' + encodeURIComponent(loc) })
          .then(function (res) { return res.text(); }).then(function (t) {
            var j = JSON.parse(t);
            var u = (j.securedLink && /^http/.test(j.securedLink)) ? j.securedLink : ((j.videoSource && /^http/.test(j.videoSource)) ? j.videoSource : null);
            if (u) out.push({ url: u, referer: loc, quality: pevekQuality(u), m3u8: j.hls === true || /\.m3u8/i.test(u) });
          }).catch(function () { });
      });
    });
    return chain.then(function () { return out; });
  }

  /** Yaygın oynatıcılar: sayfadaki izden tanınır (Kotlin knownPlayers ile aynı). */
  function knownPlayers(body, loc, referer) {
    var out = [];
    var origin = (/^https?:\/\/[^\/]+/.exec(loc) || [])[0];
    function add(u, ref, m3u8) {
      if (/^http/.test(u) && !out.some(function (x) { return x.url === u; })) out.push({ url: u, referer: ref, quality: pevekQuality(u), m3u8: m3u8 });
    }
    function text(u, ref) {
      return doFetch(u, { method: 'GET', headers: headers(ref) }).then(function (res) {
        if (res.status >= 400) return null;
        return res.text();
      }).catch(function () { return null; });
    }
    var tasks = [function () { return firePlayer(body, loc).then(function (l) { l.forEach(function (f) { add(f.url, f.referer, f.m3u8); }); }); }];
    if (origin) {
      var d = PEVEK_DOOD.exec(body);
      if (d) tasks.push(function () {
        var md5 = origin + d[0];
        return text(md5, loc).then(function (t) {
          t = String(t || '').trim();
          if (/^http/.test(t)) add(t + pevekRandomToken() + '?token=' + md5.substring(md5.lastIndexOf('/') + 1), origin + '/', false);
        });
      });
      tasks.push(function () {
        var tre = new RegExp(PEVEK_TAPE.source, 'g'), tp, tu = null;
        while (!tu && (tp = tre.exec(body)) !== null) tu = pevekEvalConcat(tp[1]);
        if (tu) add('https:' + tu + '&stream=1', loc, false);
        var vo = PEVEK_VOE.exec(body);
        if (vo) {
          var j = pevekVoe(vo[1]);
          if (j && j.source) add(j.source, origin + '/', true);
          if (j && j.direct_access_url) add(j.direct_access_url, origin + '/', false);
        }
      });
      // Tau Video: tau-video.xyz/embed/KİMLİK ya da sitenin çözücüsünden dönen {"id":"KİMLİK"} → herkese açık API'de MP4 kaliteleri
      var tau = /tau-video\.[a-z]+\/(?:embed|e|v)\/([0-9a-f]{24})/.exec(loc) || (/resolve/.test(loc) ? /^\s*\{\s*"id"\s*:\s*"([0-9a-f]{24})"\s*\}\s*$/.exec(body) : null);
      if (tau) tasks.push(function () {
        return text('https://tau-video.xyz/api/video/' + tau[1], 'https://tau-video.xyz/').then(function (t) {
          var re = /"url"\s*:\s*"(https?:[^"]+\.(?:mp4|m3u8)[^"]*)"/g, m;
          while ((m = re.exec(String(t || ''))) !== null) add(m[1].replace(/\\\//g, '/'), 'https://tau-video.xyz/', m[1].indexOf('.m3u8') >= 0);
        });
      });
      // Gizli kimlikli oynatıcı: <div data-pv="KİMLİK"> + <script src="https://SUNUCU/assets/js/core.js"> (ya da /e/c.js)
      var pvs = /data-pv=["']([A-Za-z0-9_-]{8,64})["']/.exec(body);
      var pvh = /<script[^>]+src=["'](https?:\/\/[^\/"']+)\/(?:assets\/js\/core|e\/c)\.js/.exec(body);
      if (pvs && pvh) tasks.push(function () {
        return text(pvh[1] + '/assets/js/s.php?s=' + pvs[1], loc).then(function (t) {
          var sm = /"stream"\s*:\s*"(https?:[^"]+)"/.exec(String(t || ''));
          if (sm) add(sm[1].replace(/\\\//g, '/').replace(/\\u0026/g, '&'), pvh[1] + '/', true);
        });
      });
      // Demirören siteleri (Kanal D, CNN Türk, teve2…): <body data-content-id> → /actions/media?id= JSON'unda yayın adresi
      var dmr = /data-content-id=["']([0-9a-f]{24})["']/.exec(body);
      if (dmr) tasks.push(function () {
        return text(origin + '/actions/media?id=' + dmr[1] + '&p=1&pc=1&isAMP=false', loc).then(function (t) {
          try {
            var l = JSON.parse(t).data.media.link, p = l.securePath || '';
            if (!p) return;
            var u = /^http/.test(p) ? p : (l.serviceUrl ? l.serviceUrl.replace(/\/+$/, '') + '/' + p.replace(/^\/+/, '') : origin + '/' + p.replace(/^\/+/, ''));
            add(u, loc, u.indexOf('.m3u8') >= 0);
          } catch (e) { }
        });
      });
      var op = PEVEK_OPEN_PLAYER.exec(body);
      if (op) tasks.push(function () {
        return text(origin + '/source2.php?v=' + op[1], referer).then(function (t) {
          if (t) findVideoUrls(String(t), null, loc).forEach(function (u) { add(u, loc, true); });
        });
      });
      var dm = PEVEK_DM.exec(loc);
      if (dm) tasks.push(function () {
        return text('https://www.dailymotion.com/player/metadata/video/' + (dm[1] || dm[2]), loc).then(function (t) {
          try {
            var q = JSON.parse(t).qualities.auto || [];
            q.forEach(function (x) { if (x && x.url && x.url.indexOf('.m3u8') >= 0) add(x.url, loc, true); });
          } catch (e) { }
        });
      });
    }
    var chain = Promise.resolve();
    tasks.forEach(function (t) { chain = chain.then(t).catch(function () { }); });
    return chain.then(function () { return out; });
  }

  function runAjax($, pageUrl) {
    var rules = links.ajax || [];
    var out = [];
    function add(u) { if (u && out.indexOf(u) < 0) out.push(u); }
    var jobs = [];
    rules.forEach(function (rule) {
      if (!rule || !rule.item || !rule.url) return;
      pevekElements($, null, rule.item).slice(0, 10).forEach(function (el) {
        function fa(t, encode) {
          return fill(t).split('{pageUrl}').join(pageUrl).replace(/\{@([A-Za-z0-9_:-]+)\}/g, function (_, a) {
            var v = el.attr(a) || '';
            return encode ? encodeURIComponent(v) : v;
          });
        }
        var url = pevekAbs(pageUrl, fa(rule.url, false));
        var method = String(rule.method || 'POST').toUpperCase();
        var h = headers(pageUrl);
        h['X-Requested-With'] = 'XMLHttpRequest';
        h['Accept'] = 'application/json, text/javascript, */*; q=0.01';
        var o = { method: method, headers: h };
        if (method === 'POST') {
          h['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
          o.body = fa(rule.body || '', true);
        }
        jobs.push(function () {
          return doFetch(url, o).then(function (res) { return res.text(); }).then(function (body) {
            var value = body;
            if (rule.result) {
              try {
                var cur = JSON.parse(body);
                rule.result.split('.').forEach(function (k) { cur = cur == null ? null : cur[k]; });
                value = typeof cur === 'string' ? cur : null;
              } catch (e) { value = null; }
            }
            var v = value ? String(value).trim() : '';
            if (v) {
              var src = null;
              if (/<iframe/i.test(v)) {
                try { var $i = cheerio.load(v); src = $i('iframe').attr('src') || $i('iframe').attr('data-src') || null; } catch (e2) { }
              } else if (v.length < 2000 && v.charAt(0) !== '<') src = v;
              if (src) {
                var abs = pevekAbs(pageUrl, src);
                if (/^http/.test(abs) && !pevekIsJunk(abs)) add(abs);
              }
            }
            findVideoUrls(body, null, pageUrl).forEach(add);
          }).catch(function () { });
        });
      });
    });
    var chain = Promise.resolve();
    jobs.forEach(function (j) { chain = chain.then(j); });
    return chain.then(function () { return out; });
  }

  // Sayfa betiği sabit değerlerle oynatma adresi istiyorsa ($.post('/ajax/stream', {video_id: 12})) aynı isteği yapar.
  // Yalnız adı oynatmaya benzeyen ve değişkensiz istekler denenir.
  function inlinePosts(body, loc) {
    var out = [], jobs = [], m, n = 0;
    var re = new RegExp(PEVEK_INLINE_POST.source, 'g');
    while ((m = re.exec(body)) !== null && n++ < 3) {
      (function (path, obj) {
        if (!PEVEK_INLINE_POST_HINT.test(path)) return;
        var pre = /([A-Za-z_]\w*)\s*:\s*(\d+|"[^"]*"|'[^']*')/g, pm, pairs = [];
        while ((pm = pre.exec(obj)) !== null) pairs.push(pm[1] + '=' + encodeURIComponent(pm[2].replace(/^["']|["']$/g, '')));
        var count = obj.split(',').filter(function (x) { return x.replace(/\s/g, ''); }).length;
        // Değişkenli değer varsa (id: videoId) alan sayısı eşleşmez; atla
        if (!pairs.length || pairs.length !== count) return;
        var h = headers(loc);
        h['X-Requested-With'] = 'XMLHttpRequest';
        h['Accept'] = 'application/json, text/javascript, */*; q=0.01';
        h['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
        jobs.push(function () {
          return doFetch(pevekAbs(loc, path), { method: 'POST', headers: h, body: pairs.join('&') }).then(function (res) {
            if (res.status >= 400) return;
            return res.text().then(function (t) {
              findVideoUrls(t.replace(/\\\//g, '/').replace(/\\u0026/g, '&'), null, loc).forEach(function (u) { if (out.indexOf(u) < 0) out.push(u); });
              try {
                var j = JSON.parse(t);
                ['video_url', 'videoUrl', 'stream_url', 'streamUrl', 'embed_url', 'embedUrl', 'iframe', 'url', 'src', 'source', 'file'].forEach(function (k) {
                  var v = j && typeof j[k] === 'string' ? j[k].trim() : '';
                  if (/^http/.test(v) && !pevekIsJunk(v) && !PEVEK_NOT_MEDIA.test(v) && out.indexOf(v) < 0) out.push(v);
                });
              } catch (e) { }
            });
          }).catch(function () { });
        });
      })(m[1], m[2]);
    }
    var chain = Promise.resolve();
    jobs.forEach(function (j) { chain = chain.then(j); });
    return chain.then(function () { return out; });
  }

  function doLinks(pageUrl, maxPages) {
    maxPages = maxPages || 16;
    var streams = [], embeds = [], visited = [];
    var firstRef = links.referer ? fill(links.referer) : base + '/';
    var queue = [{ url: pageUrl, referer: firstRef, depth: 0 }];
    var altsAdded = false;

    function step() {
      if (!queue.length || visited.length >= maxPages) return Promise.resolve();
      var job = queue.shift();
      if (visited.indexOf(job.url) >= 0) return step();
      visited.push(job.url);
      return get(job.url, job.referer).then(function (r) {
        var loc = r.url || job.url;
        // Açılan adres yayının kendisi (sitenin vekil/proxy betiği HLS listesi döndürüyor); kısa klip denetimi aşağıda
        if (/^\s*#EXTM3U/.test(r.body || '')) {
          if (!streams.some(function (s) { return s.url === loc; })) streams.push({ url: loc, referer: job.referer, quality: pevekQuality(loc) });
          return;
        }
        var $ = null;
        try { $ = cheerio.load(r.body); } catch (e) { }
        if ($ && !altsAdded && links.alternatives) {
          altsAdded = true;
          pevekAll($, null, links.alternatives, loc).filter(function (u) { return /^http/.test(u); }).slice(0, 12)
            .forEach(function (u) { queue.push({ url: u, referer: loc, depth: 0 }); });
        }
        // "İzle / Watch / مشاهدة" düğmesi ayrı bir izleme sayfasına gidiyorsa o sayfayı da tara
        if ($ && job.url === pageUrl && job.depth === 0) {
          pevekWatchLinks($, loc).forEach(function (u) { if (visited.indexOf(u) < 0) queue.push({ url: u, referer: loc, depth: 0 }); });
          // Kanal listesi siteleri yayını kanalın kendi sitesine bağlar ("Canlı İzle"): o sayfa gömülü oynatıcı sayılır
          pevekLiveOutLinks($, loc).forEach(function (u) {
            if (!embeds.some(function (e) { return e.url === u; })) embeds.push({ url: u, referer: loc });
            if (visited.indexOf(u) < 0) queue.push({ url: u, referer: loc, depth: 0 });
          });
        }
        findVideoUrls(r.body, $, loc).forEach(function (u) {
          if (!streams.some(function (s) { return s.url === u; })) streams.push({ url: u, referer: loc, quality: pevekQuality(u) });
        });
        // Oynatıcı sayfası başka adrese yönleniyorsa (Voe vb.) oraya da git
        var rd = job.depth > 0 ? PEVEK_REDIRECT.exec(r.body) : null;
        if (rd) {
          var to = rd[1] || rd[2];
          if (/^http/.test(to) && visited.indexOf(to) < 0 && !pevekIsJunk(to)) queue.unshift({ url: to, referer: job.referer, depth: job.depth });
        }
        var fireP = knownPlayers(r.body, loc, job.referer).then(function (list) {
          list.forEach(function (f) { if (!streams.some(function (s) { return s.url === f.url; })) streams.push(f); });
        });
        var frames = $ ? pevekAll($, null, linkIframe, loc).filter(function (u) { return /^http/.test(u); }) : [];
        // YouTube'a kimlikle gömülü videolar (data-yt-id="…")
        if ($) $('[data-yt-id], [data-youtube-id], [data-ytid]').each(function (i, el) {
          var e = $(el), id = e.attr('data-yt-id') || e.attr('data-youtube-id') || e.attr('data-ytid') || '';
          var yu = 'https://www.youtube.com/watch?v=' + id;
          if (/^[A-Za-z0-9_-]{11}$/.test(id) && frames.indexOf(yu) < 0) frames.push(yu);
        });
        // Kaynak listesi base64 ile saklı: <option value="PGlmcmFtZS…"> (AnimeStream teması vb.)
        if ($) {
          var b64n = 0;
          $('option[value], [data-em]').each(function (i, el) {
            if (b64n++ >= 30) return;
            var e = $(el), v = String(e.attr('value') || e.attr('data-em') || '').trim();
            if (!/^[A-Za-z0-9+\/=_-]{24,}$/.test(v)) return;
            var d = pevekB64(v); if (!d) return;
            var m = /<iframe[^>]+src=["']([^"']+)/i.exec(d);
            var src = m ? m[1] : ((/^http/.test(d.trim()) && !/\s/.test(d.trim())) ? d.trim() : null);
            if (src) { src = pevekAbs(loc, src); if (/^http/.test(src) && frames.indexOf(src) < 0) frames.push(src); }
          });
        }
        // Kaynak listesi base64 JSON içinde: JSON.parse(atob("…")) → [{"src":"/oynat/…"}] (ÇizgiMax vb.)
        pevekRevealed(r.body).slice(1).forEach(function (t) {
          var jre = /"(src|url|file|embed|embedUrl|embed_url|iframe|playerUrl|player_url|fallbackSrc|resolveUrl)"\s*:\s*"([^"]{2,400})"/g, jm, jn = 0;
          while ((jm = jre.exec(t)) !== null && jn++ < 16) {
            var jv = jm[2].replace(/\\\//g, '/');
            if (!/^(https?:)?\//.test(jv)) continue;
            jv = pevekAbs(loc, jv);
            if (/^http/.test(jv) && frames.indexOf(jv) < 0) frames.push(jv);
          }
        });
        // Oynatıcı ayarı JSON'u: {"src":"/modul/vekil.php?k=99\u0026u=…","hls":true} (yayın sitenin kendi vekilinden)
        var pre = new RegExp(PEVEK_PLAYER_JSON_SRC.source, 'gi'), pm, pn = 0;
        while ((pm = pre.exec(r.body)) !== null && pn++ < 8) {
          var pv = pm[2].replace(/\\\//g, '/').replace(/\\u0026/g, '&').replace(/&amp;/g, '&');
          if (PEVEK_JS_FRAME_NOT.test(pv)) continue;
          pv = pevekAbs(loc, pv);
          if (/^http/.test(pv) && frames.indexOf(pv) < 0) frames.push(pv);
        }
        // Gömülü JSON'daki oynatıcı adresi: "embedUrl":"https://…" (JSON-LD), "src":"…/iframe.php?v=…" (Next.js akış verisi)
        var ere = new RegExp(PEVEK_EMBED_JSON.source, 'g'), em, en = 0, ebody = r.body.replace(/\\"/g, '"');
        while ((em = ere.exec(ebody)) !== null && en++ < 12) {
          var ev = em[2].replace(/\\\//g, '/').replace(/\\u0026/g, '&').replace(/&amp;/g, '&');
          if (em[1] === 'src' && !PEVEK_EMBED_JSON_SRC_HINT.test(ev)) continue;
          if (PEVEK_JS_FRAME_NOT.test(ev)) continue;
          ev = pevekAbs(loc, ev);
          if (/^http/.test(ev) && frames.indexOf(ev) < 0) frames.push(ev);
        }
        if ($) $('meta[itemprop=embedUrl], link[itemprop=embedUrl], meta[property="og:video:url"], meta[property="og:video:secure_url"]').each(function (i, el) {
          if (i >= 4) return;
          var e = $(el), mv = pevekAbs(loc, String(e.attr('content') || e.attr('href') || '').trim());
          if (/^http/.test(mv) && frames.indexOf(mv) < 0) frames.push(mv);
        });
        // Betik içinde yazılan çerçeve: el.innerHTML = '<iframe src="https://…">'
        var sre = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, sm, scn = 0;
        while ((sm = sre.exec(r.body)) !== null && scn++ < 60) {
          var ire = /<iframe[^>]+src=\\?["']([^"'\\]+)/gi, im, imn = 0;
          while ((im = ire.exec(sm[1])) !== null && imn++ < 4) {
            var iv = pevekAbs(loc, im[1]);
            if (/^http/.test(iv) && frames.indexOf(iv) < 0) frames.push(iv);
          }
        }
        // Oynatıcı çerçevesinin adresi betikle veriliyor: getElementById("Player").src = "/player/index.php?id=4"
        var fre = new RegExp(PEVEK_JS_FRAME_SRC.source, 'gi'), fm, fn = 0;
        while ((fm = fre.exec(r.body)) !== null && fn++ < 8) {
          var fv = fm[1].replace(/\\\//g, '/');
          if (PEVEK_JS_FRAME_NOT.test(fv)) continue;
          fv = pevekAbs(loc, fv);
          if (/^http/.test(fv) && frames.indexOf(fv) < 0) frames.push(fv);
        }
        var ajaxP = ($ && job.depth === 0 && links.ajax && links.ajax.length) ? runAjax($, loc) : Promise.resolve([]);
        var postP = (job.depth === 0 && job.url === pageUrl) ? inlinePosts(r.body, loc) : Promise.resolve([]);
        return fireP.then(function () { return ajaxP; }).then(function (extra) {
          return postP.then(function (more) { return extra.concat(more); });
        }).then(function (extra) {
          extra.forEach(function (u) {
            if (PEVEK_VIDEO.test(u)) {
              if (!streams.some(function (s) { return s.url === u; })) streams.push({ url: u, referer: loc, quality: pevekQuality(u) });
            } else if (frames.indexOf(u) < 0) frames.push(u);
          });
          if (captured.length) frames.sort(function (a, b) {
            var pa = captured.some(function (h) { return a.indexOf(h) >= 0; }) ? 0 : 1;
            var pb = captured.some(function (h) { return b.indexOf(h) >= 0; }) ? 0 : 1;
            return pa - pb;
          });
          frames.forEach(function (f) {
            if (PEVEK_VIDEO.test(f) || (captured.indexOf(pevekHost(f)) >= 0 && !PEVEK_NOT_MEDIA.test(f))) {
              if (!streams.some(function (s) { return s.url === f; })) streams.push({ url: f, referer: loc, quality: pevekQuality(f) });
              return;
            }
            if (pevekIsJunk(f) || PEVEK_NOT_MEDIA.test(f)) return;
            if (!embeds.some(function (e) { return e.url === f; })) embeds.push({ url: f, referer: loc });
            if (job.depth < followDepth && !/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(f)) queue.push({ url: f, referer: loc, depth: job.depth + 1 });
          });
        });
      }).catch(function (e) { log('Sayfa alınamadı: ' + job.url + ' ' + (e && e.message)); }).then(step);
    }
    function probe() {
      var todo = streams.filter(function (s) { return !PEVEK_VIDEO.test(s.url); }).slice(0, 6);
      var chain = Promise.resolve();
      todo.forEach(function (s) {
        chain = chain.then(function () {
          var h = headers(s.referer || base + '/');
          h['Range'] = 'bytes=0-2047';
          return doFetch(s.url, { method: 'GET', headers: h }).then(function (res) {
            return res.text().then(function (t) {
              var head = String(t || '').substring(0, 400).replace(/^\s+/, '');
              if (head.indexOf('#EXTM3U') === 0) {
                // Biten ve 30 sn'den kısa liste: reklam/ön gösterim klibi, yayın değil
                var full = String(t || '');
                if (full.indexOf('#EXT-X-ENDLIST') >= 0 && full.indexOf('#EXT-X-STREAM-INF') < 0) {
                  var tot = 0, xm, xre = /#EXTINF:\s*([0-9.]+)/g;
                  while ((xm = xre.exec(full)) !== null) tot += parseFloat(xm[1]) || 0;
                  if (tot > 0 && tot < 30) { streams.splice(streams.indexOf(s), 1); return; }
                }
                s.m3u8 = true; return;
              }
              if (head.charAt(0) === '{' || head.charAt(0) === '[') {
                // Oynatma API'si: JSON içindeki video adreslerini al
                streams.splice(streams.indexOf(s), 1);
                return doFetch(s.url, { method: 'GET', headers: headers(s.referer || base + '/') }).then(function (r2) { return r2.text(); })
                  .catch(function () { return t; }).then(function (full) {
                    findVideoUrls(String(full || ''), null, s.url).forEach(function (u) {
                      if (u !== s.url && PEVEK_VIDEO.test(u) && !streams.some(function (x) { return x.url === u; }))
                        streams.push({ url: u, referer: s.referer, quality: pevekQuality(u), m3u8: /\.m3u8/i.test(u) });
                    });
                  });
              }
              if (head.charAt(0) === '<' || res.status >= 400) {
                streams.splice(streams.indexOf(s), 1);
                if (head.charAt(0) === '<' && !embeds.some(function (e) { return e.url === s.url; })) embeds.push({ url: s.url, referer: s.referer || base + '/' });
              }
            });
          }).catch(function () { });
        });
      });
      return chain;
    }
    return step().then(probe).then(function () { return { streams: streams, embeds: embeds, visited: visited }; });
  }

  return { recipe: recipe, fill: fill, search: doSearch, load: doLoad, links: doLinks, findVideoUrls: findVideoUrls };
}

// ---------------- Nuvio sağlayıcısı ----------------

function pevekTmdbTitles(tmdbId, mediaType, doFetch, cheerio, givenKey) {
  var kind = (mediaType === 'tv' || mediaType === 'series') ? 'tv' : 'movie';
  var key = givenKey || ((typeof TMDB_API_KEY !== 'undefined' && TMDB_API_KEY) ? TMDB_API_KEY : (typeof PEVEK_TMDB_KEY !== 'undefined' ? PEVEK_TMDB_KEY : ''));
  function uniq(list) { var o = []; list.forEach(function (x) { if (x && o.indexOf(x) < 0) o.push(x); }); return o; }
  // Nuvio kimliği: TMDB numarası ya da (Cinemeta kataloğundan gelen içerikte) IMDb kimliği "tt1234567".
  var id = String(tmdbId == null ? '' : tmdbId).trim().replace(/^tmdb[:\/]/, '');
  var imdb = /^tt\d{5,10}$/.test(id) ? id : null;
  if (key) {
    var api = 'https://api.themoviedb.org/3/';
    function details(tid, k) {
      return doFetch(api + k + '/' + tid + '?api_key=' + key + '&language=tr-TR&append_to_response=alternative_titles,translations')
        .then(function (r) { return r.json(); }).then(function (d) {
          var date = d.release_date || d.first_air_date || '';
          var list = [d.title, d.name, d.original_title, d.original_name];
          // İngilizce ad (yabancı içerikte sitelerin çoğu bunu kullanır) ve Türkçe alternatif adlar
          ((d.translations && d.translations.translations) || []).forEach(function (t) {
            if (t && (t.iso_639_1 === 'en' || t.iso_639_1 === 'tr') && t.data) list.push(t.data.title || t.data.name);
          });
          var alts = (d.alternative_titles && (d.alternative_titles.titles || d.alternative_titles.results)) || [];
          alts.forEach(function (t) { if (t && (t.iso_3166_1 === 'TR' || t.iso_3166_1 === 'US')) list.push(t.title); });
          return { titles: uniq(list).slice(0, 8), year: date ? parseInt(date.substring(0, 4), 10) : null };
        });
    }
    if (imdb) {
      return doFetch(api + 'find/' + imdb + '?api_key=' + key + '&external_source=imdb_id')
        .then(function (r) { return r.json(); }).then(function (f) {
          var hit = ((kind === 'tv' ? f.tv_results : f.movie_results) || [])[0] || (f.tv_results || [])[0] || (f.movie_results || [])[0];
          if (!hit) return { titles: [], year: null };
          return details(hit.id, hit.media_type === 'movie' || (f.movie_results || [])[0] === hit ? 'movie' : 'tv');
        }).catch(function () { return { titles: [], year: null }; });
    }
    return details(id, kind).catch(function () { return { titles: [], year: null }; });
  }
  // Anahtar yoksa: Wikidata (ücretsiz, anahtarsız) TMDB numarasından Türkçe ve İngilizce adları verir.
  // (TMDB'nin web sayfası Cloudflare korumalı olduğundan artık kullanılamıyor.)
  var prop = imdb ? 'P345' : (kind === 'tv' ? 'P4983' : 'P4947');
  var wd = 'https://www.wikidata.org/w/api.php?format=json&action=query&list=search&srsearch=haswbstatement:' + prop + '%3D' + encodeURIComponent(id);
  var wh = { headers: { 'User-Agent': 'Pevek/1.0 (Nuvio provider)' } };
  return doFetch(wd, wh).then(function (r) { return r.json(); }).then(function (d) {
    var hit = d && d.query && d.query.search && d.query.search[0];
    if (!hit) return { titles: [], year: null };
    var eu = 'https://www.wikidata.org/w/api.php?format=json&action=wbgetentities&props=labels%7Caliases&languages=tr%7Cen&ids=' + hit.title;
    return doFetch(eu, wh).then(function (r) { return r.json(); }).then(function (e) {
      var ent = e && e.entities && e.entities[hit.title];
      if (!ent) return { titles: [], year: null };
      var list = [];
      ['tr', 'en'].forEach(function (lang) {
        if (ent.labels && ent.labels[lang]) list.push(ent.labels[lang].value);
        ((ent.aliases && ent.aliases[lang]) || []).slice(0, 3).forEach(function (a) { list.push(a.value); });
      });
      return { titles: uniq(list), year: null };
    });
  }).catch(function () { return { titles: [], year: null }; });
}

function createPevekProvider(recipe, opts) {
  opts = opts || {};
  opts.budget = opts.budget || { until: 0 };
  var engine = createPevekEngine(recipe, opts);
  var doFetch = opts.fetch || (typeof fetch !== 'undefined' ? fetch : null);
  var cheerio = opts.cheerio || pevekCheerio();
  var tag = '[' + recipe.name + ']';

  function pick(results, titles, year) {
    var best = null, bestScore = 0;
    results.forEach(function (r) {
      var s = 0;
      titles.forEach(function (t) { s = Math.max(s, pevekScore(r.title, t)); });
      if (year && r.year) s += (r.year === year ? 0.15 : -0.2);
      if (s > bestScore) { bestScore = s; best = r; }
    });
    return bestScore >= 0.5 ? best : null;
  }

  function getStreams(tmdbId, mediaType, season, episode) {
    var isTv = mediaType === 'tv' || mediaType === 'series';
    opts.budget.until = Date.now() + (opts.budgetMs || 45000);
    return pevekTmdbTitles(tmdbId, mediaType, doFetch, cheerio, opts.tmdbApiKey).then(function (meta) {
      var titles = meta.titles;
      if (!titles.length) return [];
      var i = 0;
      function tryNext() {
        if (i >= titles.length) return Promise.resolve(null);
        var q = titles[i++];
        return engine.search(q).then(function (res) { return pick(res, titles, meta.year) || tryNext(); })
          .catch(function () { return tryNext(); });
      }
      return tryNext().then(function (hit) {
        if (!hit) { console.log(tag + ' eşleşme yok: ' + titles.join(' / ')); return []; }
        return engine.load(hit.url).then(function (info) {
          var target = hit.url;
          if (isTv) {
            var s = season || 1, e = episode || 1;
            var ep = null;
            info.episodes.forEach(function (x) { if (!ep && x.season === s && x.episode === e) ep = x; });
            if (!ep) { console.log(tag + ' bölüm bulunamadı S' + s + 'E' + e); return []; }
            target = ep.url;
          }
          return engine.links(target).then(function (res) {
            return res.streams.map(function (st) {
              var ref = st.referer || String(recipe.mainUrl).trim().replace(/\/+$/, '') + '/';
              var h = { 'Referer': ref, 'Origin': pevekOrigin(ref), 'User-Agent': PEVEK_UA };
              return {
                name: recipe.name,
                title: info.title + (isTv ? ' S' + (season || 1) + 'E' + (episode || 1) : '') + '\n' + pevekHost(st.url) + ' • ' + st.quality,
                url: st.url,
                quality: st.quality,
                provider: recipe.id,
                headers: h,
                // Nuvio'nun oynatıcısı başlıkları buradan alır (Referer olmadan çoğu sunucu 403 verir).
                behaviorHints: { notWebReady: true, proxyHeaders: { request: h } }
              };
            });
          });
        });
      });
    }).catch(function (err) {
      console.log(tag + ' hata: ' + (err && err.message ? err.message : err));
      return [];
    });
  }

  return { getStreams: getStreams, engine: engine };
}

if (typeof module !== 'undefined' && module.exports && typeof PEVEK_RECIPE === 'undefined') {
  module.exports = { createPevekEngine: createPevekEngine, createPevekProvider: createPevekProvider, pevekAbs: pevekAbs, pevekParseSel: pevekParseSel, pevekScore: pevekScore };
}

var __pevekProvider = null;
module.exports = {
  getStreams: function (tmdbId, mediaType, season, episode) {
    if (!__pevekProvider) __pevekProvider = createPevekProvider(PEVEK_RECIPE);
    return __pevekProvider.getStreams(tmdbId, mediaType, season, episode);
  }
};
