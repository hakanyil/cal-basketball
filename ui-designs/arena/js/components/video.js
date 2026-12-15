// Gömülü YouTube oynatıcısı. YouTube'a ancak kullanıcı oynatmak isteyince bağlanılır.

import { html, mount } from '../html.js';
import { clock } from '../format.js';
import { clipRanges, LEAD_SEC } from '../stats/clips.js';
import { playIcon } from './bits.js';

let apiPromise = null;

function loadApi() {
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.onerror = () => {
        apiPromise = null;
        script.remove();
        reject(new Error('YouTube oynatıcısı yüklenemedi.'));
      };
      document.head.append(script);
    });
  }
  return apiPromise;
}

/** markers: [{ time, label }]; duration: zaman çizgisindeki yerler için tahmini süre. */
export function createVideo(root, { videoId, markers = [], duration = 1 }) {
  if (!videoId) {
    mount(root, html`<div class="screen"><p class="novideo">Bu maça video eklenmemiş.</p></div>`);
    return { seek() {}, playClips() {}, prepare() {} };
  }

  mount(
    root,
    html`
      <div class="screen">
        <div class="frame"></div>
        <span class="chip-label" hidden></span>
        <button type="button" class="big-play" aria-label="Videoyu oynat">
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M6 3v16l13-8z" style="fill:var(--on-accent)"></path></svg>
        </button>
        <div class="timeline">
          ${markers.map((m) => html`<span style="left:${Math.min(99, (100 * m.time) / duration)}%" title="${m.label}"></span>`)}
        </div>
      </div>
      <div class="queue" hidden>
        <span class="queue-text" aria-live="polite"></span>
        <button type="button" data-queue="next">Sonraki ${playIcon(10)}</button>
        <button type="button" data-queue="stop">Durdur</button>
      </div>`,
  );

  const host = root.closest('section') ?? root;
  const screen = root.querySelector('.screen');
  const frame = root.querySelector('.frame');
  const chip = root.querySelector('.chip-label');
  const bigPlay = root.querySelector('.big-play');
  const queue = root.querySelector('.queue');
  const queueText = root.querySelector('.queue-text');

  let player = null;
  let ready = null;
  let timer = null;
  let ranges = [];
  let index = 0;
  let pending = null; // oynat düğmesine basılınca çalışacak iş

  function label(text) {
    chip.textContent = text ?? '';
    chip.hidden = !text;
  }

  function ensurePlayer(start) {
    if (ready) return ready;
    host.classList.add('started');
    bigPlay.hidden = true;
    ready = loadApi().then(
      (YT) =>
        new Promise((resolve) => {
          const target = document.createElement('div');
          frame.append(target);
          player = new YT.Player(target, {
            videoId,
            playerVars: { autoplay: 1, rel: 0, playsinline: 1, start: Math.floor(start) },
            events: { onReady: () => resolve(player) },
          });
          screen.querySelector('.timeline').hidden = true;
        }),
    );
    ready.catch((error) => {
      ready = null;
      host.classList.remove('started');
      mount(
        frame,
        html`<p class="novideo">${error.message}<br>
          <a href="https://youtu.be/${videoId}?t=${Math.floor(start)}" target="_blank" rel="noopener">YouTube’da aç</a></p>`,
      );
    });
    return ready;
  }

  function jump(time) {
    return ensurePlayer(time).then((p) => {
      p.seekTo(time, true);
      p.playVideo();
    });
  }

  function stopQueue() {
    clearInterval(timer);
    timer = null;
    ranges = [];
    queue.hidden = true;
  }

  function playRange(i, title) {
    index = i;
    const [start, end] = ranges[i];
    queueText.textContent = `${i + 1}/${ranges.length} · ${clock(start)}`;
    label(title);
    jump(start).catch(() => stopQueue());
    clearInterval(timer);
    let arrived = false;
    timer = setInterval(() => {
      if (!player?.getCurrentTime) return;
      const now = player.getCurrentTime();
      // Atlama tamamlanmadan eski süre okunabilir.
      if (now >= start - 1 && now < end) arrived = true;
      if (!arrived || now < end) return;
      if (index + 1 < ranges.length) playRange(index + 1, title);
      else {
        player.pauseVideo();
        stopQueue();
      }
    }, 250);
  }

  function startQueue(times, title) {
    stopQueue();
    ranges = clipRanges(times);
    if (!ranges.length) return;
    queue.hidden = false;
    queue.dataset.title = title;
    playRange(0, title);
  }

  queue.addEventListener('click', (event) => {
    const action = event.target.closest('[data-queue]')?.dataset.queue;
    if (action === 'stop') {
      stopQueue();
      player?.pauseVideo?.();
      label(null);
    } else if (action === 'next' && ranges.length) {
      if (index + 1 < ranges.length) playRange(index + 1, queue.dataset.title);
      else stopQueue();
    }
  });

  bigPlay.addEventListener('click', () => {
    const job = pending;
    pending = null;
    if (job) job();
    else jump(0).catch(() => {});
  });

  return {
    /** Verilen anın birkaç saniye öncesine atlar. */
    seek(time, title) {
      stopQueue();
      pending = null;
      label(title);
      jump(Math.max(0, time - LEAD_SEC)).catch(() => {});
    },
    playClips(times, title) {
      pending = null;
      startQueue(times, title);
    },
    /** Bağlantıyla gelen istek: kullanıcı oynat'a basınca başlar. */
    prepare(times, title) {
      if (!times.length) return;
      label(`${title} · ${times.length} an`);
      pending = () => startQueue(times, title);
    },
  };
}
