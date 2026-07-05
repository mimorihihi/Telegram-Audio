// ============================================================
// injected.js - chay trong PAGE CONTEXT cua Telegram WebA
// Nhiem vu:
//   - Hook src setter cua <audio> de bat URL /progressive/
//   - Anh xa: <audio> element -> URL no dang phat
//   - Cung cap ham download (fetch co Range, gom doan 206)
//   - Lang nghe message tu content script de tai file
// ============================================================
(() => {
  if (window.__teleAudioSaverInjected) return;
  window.__teleAudioSaverInjected = true;

  // Map: element <audio> -> src progressive gan nhat
  const elToSrc = new WeakMap();
  // URL gan nhat duoc set (fallback khi khong xac dinh duoc element)
  let lastProgressiveSrc = null;

  const isProgressive = (v) =>
    typeof v === 'string' && v.includes('/progressive/');

  function remember(el, v) {
    if (!isProgressive(v)) return;
    lastProgressiveSrc = v;
    if (el) elToSrc.set(el, v);
  }

  // --- Hook HTMLMediaElement.prototype.src ---
  const proto = HTMLMediaElement.prototype;
  const desc = Object.getOwnPropertyDescriptor(proto, 'src');
  if (desc && desc.set) {
    Object.defineProperty(proto, 'src', {
      get: desc.get,
      set(v) {
        remember(this, v);
        return desc.set.call(this, v);
      },
      configurable: true,
    });
  }
  // --- Hook setAttribute('src', ...) ---
  const origSetAttr = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    if (name === 'src' && this instanceof HTMLMediaElement) remember(this, value);
    return origSetAttr.call(this, name, value);
  };

  // --- Tai toan bo file qua Range, gom cac doan 206 ---
  async function fetchFull(url, onProgress) {
    const CHUNK = 1024 * 1024;
    let offset = 0;
    let total = Infinity;
    const parts = [];
    let contentType = '';

    while (offset < total) {
      const end =
        total === Infinity ? offset + CHUNK - 1 : Math.min(offset + CHUNK - 1, total - 1);
      const res = await fetch(url, { headers: { Range: `bytes=${offset}-${end}` } });
      if (res.status !== 206 && res.status !== 200) throw new Error('HTTP ' + res.status);
      if (!contentType) contentType = res.headers.get('content-type') || '';

      const cr = res.headers.get('content-range');
      if (cr) {
        const m = cr.match(/\/(\d+)$/);
        if (m) total = parseInt(m[1], 10);
      }
      const buf = await res.arrayBuffer();
      if (buf.byteLength === 0) break;
      parts.push(buf);
      offset += buf.byteLength;
      onProgress?.(offset, total);
      if (res.status === 200) { total = offset; break; }
    }
    return new Blob(parts, { type: contentType || 'application/octet-stream' });
  }

  const extFromType = (t) =>
    /ogg/.test(t) ? 'ogg' :
    /mpeg/.test(t) ? 'mp3' :
    /mp4|m4a/.test(t) ? 'm4a' :
    /wav/.test(t) ? 'wav' :
    /webm/.test(t) ? 'webm' : 'bin';

  // --- Tim src progressive cho 1 nut Save (theo id message) ---
  // Content script gui kem 'audioUrl' neu doc duoc tu DOM; neu khong, dung lastProgressiveSrc.
  async function handleDownload(payload) {
    const { reqId, audioUrl, filename } = payload;
    const url = audioUrl && isProgressive(audioUrl) ? audioUrl : lastProgressiveSrc;
    if (!url) {
      reply(reqId, { ok: false, error: 'Chua co URL progressive. Hay phat audio truoc.' });
      return;
    }
    try {
      const blob = await fetchFull(url, (got, tot) => {
        const pct = tot === Infinity ? 0 : Math.round((got / tot) * 100);
        reply(reqId, { ok: true, progress: pct }, true);
      });
      const ext = extFromType(blob.type);
      const name = (filename || 'telegram-audio') + '.' + ext;
      // Chuyen blob ve content script qua object URL (content script se goi chrome.downloads)
      const objUrl = URL.createObjectURL(blob);
      reply(reqId, { ok: true, done: true, objUrl, filename: name, size: blob.size });
    } catch (e) {
      reply(reqId, { ok: false, error: String(e && e.message || e) });
    }
  }

  function reply(reqId, data, isProgress) {
    window.postMessage(
      { source: 'tele-audio-saver', dir: 'page->content', reqId, isProgress: !!isProgress, ...data },
      '*'
    );
  }

  // Nhan yeu cau tu content script
  window.addEventListener('message', (ev) => {
    const d = ev.data;
    if (!d || d.source !== 'tele-audio-saver' || d.dir !== 'content->page') return;
    if (d.type === 'download') handleDownload(d);
    if (d.type === 'ping') reply(d.reqId, { ok: true, pong: true, hasUrl: !!lastProgressiveSrc });
  });

  // Bao cho content script biet da san sang
  window.postMessage({ source: 'tele-audio-saver', dir: 'page->content', ready: true }, '*');
  console.log('[tele-audio-saver] injected.js da san sang');
})();
