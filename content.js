// ============================================================
// content.js - chay trong ISOLATED WORLD cua content script
// Nhiem vu:
//   - Inject injected.js vao page context (de hook duoc API cua trang)
//   - Quet DOM, gan nut "⬇" canh moi tin nhan audio
//   - Khi bam: yeu cau page tai file -> nhan objUrl -> chrome.downloads
// ============================================================

// ---------- 1) Inject script vao page context ----------
(function injectPageScript() {
  const s = document.createElement('script');
  s.src = chrome.runtime.getURL('injected.js');
  s.onload = () => s.remove();
  (document.head || document.documentElement).appendChild(s);
})();

// ---------- 2) Cau dao tiep message voi page ----------
const pending = new Map(); // reqId -> { onProgress, resolve, reject }
let reqCounter = 0;

window.addEventListener('message', (ev) => {
  const d = ev.data;
  if (!d || d.source !== 'tele-audio-saver' || d.dir !== 'page->content') return;
  if (d.ready) return; // injected.js bao san sang
  const p = pending.get(d.reqId);
  if (!p) return;
  if (d.isProgress) { p.onProgress?.(d.progress); return; }
  if (d.done) { pending.delete(d.reqId); p.resolve(d); return; }
  if (d.ok === false) { pending.delete(d.reqId); p.reject(new Error(d.error)); return; }
});

function requestDownload(audioUrl, filename, onProgress) {
  return new Promise((resolve, reject) => {
    const reqId = ++reqCounter;
    pending.set(reqId, { onProgress, resolve, reject });
    window.postMessage(
      { source: 'tele-audio-saver', dir: 'content->page', type: 'download', reqId, audioUrl, filename },
      '*'
    );
  });
}

// ---------- 3) Tai file ve qua chrome.downloads ----------
async function saveViaBrowser(objUrl, filename) {
  // Gui sang background de goi chrome.downloads (content script khong co quyen day du)
  return chrome.runtime.sendMessage({ type: 'download', url: objUrl, filename });
}

// ---------- 4) Tim cac tin nhan audio va gan nut ----------
const BTN_CLASS = 'tas-save-btn';

// Lay ten file goi y tu DOM cua 1 tin nhan audio
function guessFilename(container) {
  // WebA thuong co .audio voi ten bai + nguoi gui
  const title =
    container.querySelector('.audio-title, .file-title, [dir]')?.textContent?.trim() || '';
  const clean = title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80);
  return clean || 'telegram-audio';
}

// Tim url progressive ngay trong tin nhan (neu the audio da ton tai)
function findUrlIn(container) {
  const media = container.querySelector('audio, video');
  const src = media && (media.currentSrc || media.src);
  return src && src.includes('/progressive/') ? src : null;
}

function makeButton(container) {
  const btn = document.createElement('button');
  btn.className = BTN_CLASS;
  btn.type = 'button';
  btn.title = 'Tai am thanh (extension)';
  btn.textContent = '⤓ Save';
  Object.assign(btn.style, {
    marginLeft: '8px', cursor: 'pointer',
    border: '1.5px solid #ff8c00', borderRadius: '6px',
    height: '24px', padding: '0 8px',
    fontSize: '12px', fontWeight: '600', lineHeight: '21px',
    background: 'rgba(255,140,0,0.12)', color: '#ff8c00',
    flex: '0 0 auto', whiteSpace: 'nowrap',
    transition: 'background 0.15s, color 0.15s',
  });
  btn.addEventListener('mouseenter', () => {
    if (btn.disabled) return;
    btn.style.background = '#ff8c00';
    btn.style.color = '#fff';
  });
  btn.addEventListener('mouseleave', () => {
    if (btn.disabled) return;
    btn.style.background = 'rgba(255,140,0,0.12)';
    btn.style.color = '#ff8c00';
  });

  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    e.preventDefault();
    const orig = btn.textContent;
    const restore = () => {
      btn.textContent = orig;
      btn.disabled = false;
      btn.style.background = 'rgba(255,140,0,0.12)';
      btn.style.color = '#ff8c00';
      btn.style.borderColor = '#ff8c00';
    };
    btn.disabled = true;
    btn.textContent = '…';
    try {
      // Neu chua phat, kich hoat play de Telegram tao the audio + set src
      const playEl = container.querySelector('.icon-play, .audio-toggle, button[aria-label*="lay" i]');
      let audioUrl = findUrlIn(container);
      if (!audioUrl && playEl) {
        playEl.click();
        // doi mot chut cho src duoc set
        await new Promise((r) => setTimeout(r, 400));
        audioUrl = findUrlIn(container);
      }

      const filename = guessFilename(container);
      const res = await requestDownload(audioUrl, filename, (pct) => {
        btn.textContent = pct + '%';
      });
      await saveViaBrowser(res.objUrl, res.filename);
      btn.textContent = '✓ Done';
      btn.style.background = '#2ea043';
      btn.style.color = '#fff';
      btn.style.borderColor = '#2ea043';
      setTimeout(restore, 1500);
    } catch (err) {
      console.warn('[tele-audio-saver] loi tai:', err);
      btn.textContent = '✕ Loi';
      btn.style.background = '#d23';
      btn.style.color = '#fff';
      btn.style.borderColor = '#d23';
      btn.title = 'Loi: ' + err.message + ' (thu phat audio truoc roi bam lai)';
      setTimeout(restore, 2000);
    }
  });
  return btn;
}

// Quet va gan nut vao cac tin nhan audio chua co nut
function scan() {
  // WebA: cac tin nhan audio thuong co class .Audio hoac chua .audio / nut play audio
  const candidates = document.querySelectorAll(
    '.Audio, .audio, [class*="Audio"], .message-content:has(audio), .media-inner:has(.audio-toggle)'
  );
  candidates.forEach((c) => {
    if (c.querySelector(':scope > .' + BTN_CLASS)) return;
    if (c.closest('.' + BTN_CLASS)) return;
    // tranh gan trung: chi gan neu co dau hieu audio
    const hasAudioUi = c.querySelector('.audio-toggle, .icon-play, audio') || /audio/i.test(c.className);
    if (!hasAudioUi) return;
    if (c.dataset.tasDone) return;
    c.dataset.tasDone = '1';
    c.appendChild(makeButton(c));
  });
}

// Quet ban dau + theo doi DOM thay doi (chuyen nhom, scroll...)
const debounced = (() => {
  let t;
  return () => { clearTimeout(t); t = setTimeout(scan, 300); };
})();

new MutationObserver(debounced).observe(document.documentElement, {
  childList: true, subtree: true,
});
window.addEventListener('load', scan);
setTimeout(scan, 1500);

console.log('[tele-audio-saver] content.js da chay');
