// CAL Basketball — V1 Cinema Scroll UI/UX Orkestratörü
import { Arena3D } from './arena3d.js';
import {
  formatLongDate,
  formatMetricValue,
  formatTrNum,
  formatWeekday,
  getLeaderboard,
  loadArenaModel,
  upperTr,
} from './data.js';

const CHAPTER_NAMES = ['TİP-OFF', 'CANLI 3B SAHA', 'HAFTANIN OYUNCUSU', '3B PODYUM', 'MAÇ AKIŞI', 'SONRAKİ MAÇ'];
const THEME_LIST = ['arena', 'neon', 'parke', 'asfalt'];

const state = {
  model: null,
  activeGame: null,
  podiumCat: 'pts',
  podiumMode: 'avg',
  theme: 'arena',
  arena: null,
  swishTimer: null,
  countdownInterval: null,
};

const $ = (id) => document.getElementById(id);
const setProgress = (pct) => { const bar = $('preloader-bar'); if (bar) bar.style.width = `${pct}%`; };
const hidePreloader = () => { setProgress(100); setTimeout(() => $('preloader')?.classList.add('is-done'), 260); };

function initCustomCursor() {
  const cursor = $('custom-cursor');
  if (!cursor || matchMedia('(pointer: coarse)').matches) return;
  let tx = -100, ty = -100, cx = -100, cy = -100;
  window.addEventListener('pointermove', (e) => {
    tx = e.clientX; ty = e.clientY;
    cursor.classList.add('is-visible');
    document.body.classList.toggle('cursor-hover', Boolean(e.target.closest('button, a, .match-card, .roster-chip')));
  });
  window.addEventListener('pointerleave', () => cursor.classList.remove('is-visible'));
  const loop = () => {
    cx += (tx - cx) * 0.18; cy += (ty - cy) * 0.18;
    cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    requestAnimationFrame(loop);
  };
  loop();
}

function initGlassGlow() {
  window.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.glass-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    card.style.setProperty('--my', `${e.clientY - rect.top}px`);
  });
}

function initScrollChoreography() {
  const sections = [...document.querySelectorAll('.chapter')];
  const spineBtns = [...document.querySelectorAll('.spine-btn')];
  const pill = $('chapter-pill');

  const computeScroll = () => {
    const mid = window.scrollY + window.innerHeight * 0.48;
    let progress = 0;
    for (let i = 0; i < sections.length - 1; i++) {
      const a = sections[i].offsetTop + sections[i].offsetHeight * 0.45;
      const b = sections[i + 1].offsetTop + sections[i + 1].offsetHeight * 0.45;
      if (mid >= a && mid <= b) { progress = i + (mid - a) / Math.max(1, b - a); break; }
      if (mid > b) progress = i + 1;
    }
    state.arena?.setScrollProgress(progress);
    const activeIdx = Math.max(0, Math.min(sections.length - 1, Math.round(progress)));
    spineBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === activeIdx));
    if (pill) pill.innerHTML = `<b>${String(activeIdx + 1).padStart(2, '0')}</b> / 06 · ${CHAPTER_NAMES[activeIdx]}`;
  };

  window.addEventListener('scroll', computeScroll, { passive: true });
  window.addEventListener('resize', computeScroll);
  computeScroll();
  spineBtns.forEach((btn) => btn.addEventListener('click', () => sections[Number(btn.dataset.jump)]?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
}

function openPlayerDrawer(player) {
  const drawer = $('player-drawer');
  if (!drawer || !player) return;
  const s = player.stats;
  $('drawer-name').textContent = player.name;
  $('drawer-dot').className = `team-dot ${player.team === 'A' ? 'a' : 'b'}`;
  $('drawer-grid').innerHTML = [
    ['SAYI', s.pts], ['RİBAUND', s.reb], ['ASİST', s.ast],
    ['VERİM (EFF)', s.eff], ['eFG%', s.efg !== null ? `%${formatTrNum(s.efg, 1)}` : '–'], ['TOP ÇALMA', s.stl],
    ['BLOK', s.blk], ['ŞUT', `${s.fgm}/${s.fga}`], ['GAME SCR', formatTrNum(s.gsc, 1)],
  ].map(([label, value]) => `<div class="mini-stat"><b>${value}</b><small>${label}</small></div>`).join('');
  drawer.classList.add('is-open');
  document.querySelectorAll('.roster-chip').forEach((chip) => chip.classList.toggle('is-selected', Number(chip.dataset.pid) === player.playerId));
}

function closePlayerDrawer() {
  $('player-drawer')?.classList.remove('is-open');
  state.arena?.focusPlayer(null);
  document.querySelectorAll('.roster-chip').forEach((c) => c.classList.remove('is-selected'));
}

function showSwishToast(shooterName) {
  const toast = $('swish-toast');
  if (!toast) return;
  toast.textContent = `SWISH · ${upperTr(shooterName)} +3 SAYI!`;
  toast.classList.add('is-show');
  clearTimeout(state.swishTimer);
  state.swishTimer = setTimeout(() => toast.classList.remove('is-show'), 2300);
}

function applyActiveGame(game) {
  state.activeGame = game;
  state.arena?.setGame(game);
  $('hero-date').textContent = `SON MAÇ · ${upperTr(formatWeekday(game.date))}, ${upperTr(formatLongDate(game.date))}`;
  $('hero-team-a').textContent = upperTr(game.teams.A);
  $('hero-team-b').textContent = upperTr(game.teams.B);
  $('hero-score-a').textContent = game.score.A;
  $('hero-score-b').textContent = game.score.B;
  $('hero-mvp-line').textContent = game.mvp ? `EFF Lideri: ${game.mvp.name} (${game.mvp.stats.eff})` : '';
  $('hero-scorer-line').textContent = game.topScorer ? `En Skorer: ${game.topScorer.name} (${game.topScorer.stats.pts} sayı)` : '';
  const diff = Math.abs(game.score.A - game.score.B);
  $('hero-summary').textContent = game.winner
    ? `${game.teams[game.winner]} takımı ${diff} sayı farkla kazandı. Maçın en uzun serisi ${game.teams[game.bestRun.team]} takımından ${game.bestRun.pts}-0 (${game.bestRun.quarter}. çeyrek).`
    : 'Kıran kırana geçen dengeli mücadele.';

  const strip = $('roster-strip');
  const courtPlayers = [...game.players.filter((p) => p.team === 'A').slice(0, 5), ...game.players.filter((p) => p.team === 'B').slice(0, 5)];
  strip.innerHTML = courtPlayers.map((p) => `
    <button type="button" class="roster-chip" data-pid="${p.playerId}">
      <span class="team-dot ${p.team === 'A' ? 'a' : 'b'}"></span>
      <span>${p.name}</span>
      <span style="color:var(--accent);font-family:var(--display);font-size:15px;">${p.stats.pts}</span>
    </button>`).join('');
  strip.querySelectorAll('.roster-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pl = courtPlayers.find((x) => x.playerId === Number(btn.dataset.pid));
      if (pl) { state.arena?.focusPlayer(pl.playerId); openPlayerDrawer(pl); }
    });
  });

  const mvp = game.mvp;
  if (mvp) {
    const s = mvp.stats;
    const isDD = [s.pts, s.reb, s.ast, s.stl, s.blk].filter((v) => v >= 10).length >= 2;
    $('mvp-name').textContent = mvp.name;
    $('mvp-team-tag').textContent = `${upperTr(game.teams[mvp.team])} TAKIMI`;
    $('mvp-badge').textContent = isDD ? 'DOUBLE-DOUBLE · MVP' : 'EN VERİMLİ OYUNCU';
    $('mvp-stats-grid').innerHTML = [
      { v: s.eff, l: 'EFF', accent: true }, { v: s.pts, l: 'SAYI' }, { v: s.reb, l: 'RİBAUND' }, { v: s.ast, l: 'ASİST' },
    ].map((item) => `<div class="mvp-stat ${item.accent ? 'is-accent' : ''}"><b>${item.v}</b><small>${item.l}</small></div>`).join('');
    $('mvp-bars').innerHTML = [
      { label: 'Efektif Şut', pct: Math.min(100, s.efg ?? 0), txt: s.efg !== null ? `%${formatTrNum(s.efg, 1)}` : '–' },
      { label: 'İsabet (FG%)', pct: Math.min(100, s.fgPct ?? 0), txt: `${s.fgm}/${s.fga}` },
      { label: 'Game Score', pct: Math.max(8, Math.min(100, (s.gsc / 28) * 100)), txt: formatTrNum(s.gsc, 1) },
    ].map((b) => `<div class="bar-row"><span>${b.label}</span><div class="bar-track"><div class="bar-fill" style="width:${b.pct}%"></div></div><b>${b.txt}</b></div>`).join('');
    $('mvp-story').textContent = `${mvp.name}, ${formatLongDate(game.date)} maçında ${s.pts} sayı, ${s.reb} ribaund ve ${s.ast} asistle ${s.eff} verimlilik puanına ulaşarak parkenin tartışmasız lideri oldu.`;
  }

  $('wave-kpis').innerHTML = [
    { label: 'EN UZUN SERİ', val: `${game.bestRun.pts}-0 (${upperTr(game.teams[game.bestRun.team])})` },
    { label: 'EN BÜYÜK FARK', val: `${Math.max(game.maxLead.A.diff, game.maxLead.B.diff)} SAYI` },
    { label: 'LİDERLİK DEĞİŞİMİ', val: `${game.leadChanges}` },
  ].map((k) => `<div class="glass-card kpi-chip"><small>${k.label}</small><b>${k.val}</b></div>`).join('');
  document.querySelectorAll('.match-card').forEach((card) => card.classList.toggle('is-active', Number(card.dataset.gameId) === game.id));
}

function renderPodium() {
  const rows = getLeaderboard(state.model.seasons, state.podiumCat, state.podiumMode);
  const top3 = rows.slice(0, 3);
  const maxVal = Math.max(0.01, top3[0]?.value ?? 1);
  state.arena?.setPodium(top3.map((r, i) => ({
    rank: i + 1, name: r.season.name, valueText: formatMetricValue(state.podiumCat, r.value, state.podiumMode),
    ratio: Math.max(0.28, r.value / maxVal), team: r.season.lastTeam,
  })));
  $('podium-strip').innerHTML = rows.slice(0, 5).map((r, i) => `
    <div class="glass-card rank-tile ${i === 0 ? 'is-top' : ''}">
      <span class="rank-num">#${i + 1}</span>
      <span class="rank-name"><span class="team-dot ${r.season.lastTeam === 'A' ? 'a' : 'b'}"></span>${r.season.name}</span>
      <span class="rank-val">${formatMetricValue(state.podiumCat, r.value, state.podiumMode)}</span>
    </div>`).join('');
}

function renderHistoryPanels() {
  const { games, seasons } = state.model;
  $('matches-count').textContent = `${games.length} maç`;
  $('match-list').innerHTML = [...games].reverse().map((g) => `
    <button type="button" class="match-card ${g.id === state.activeGame?.id ? 'is-active' : ''}" data-game-id="${g.id}">
      <span class="mc-date">${formatLongDate(g.date)} · ${formatWeekday(g.date)}</span>
      <span class="mc-score">${g.teams.A} ${g.score.A} – ${g.score.B} ${g.teams.B}</span>
      <span class="mc-mvp">MVP: ${g.mvp?.name ?? '–'} (${g.mvp?.stats.eff ?? 0} EFF)</span>
    </button>`).join('');
  $('match-list').querySelectorAll('.match-card').forEach((card) => {
    card.addEventListener('click', () => {
      const found = games.find((g) => g.id === Number(card.dataset.gameId));
      if (found) applyActiveGame(found);
    });
  });
  $('wins-list').innerHTML = [...seasons].sort((a, b) => b.winRate - a.winRate || b.played - a.played).slice(0, 6).map((s) => `
    <div class="win-row">
      <span class="w-name">${s.name}</span>
      <span class="w-rec">${s.wins}G–${s.losses}M</span>
      <div class="bar-track"><div class="bar-fill" style="width:${s.winRate}%"></div></div>
      <b class="w-pct">%${formatTrNum(s.winRate, 0)}</b>
    </div>`).join('');
}

function renderNextGame() {
  const next = state.model.planned[0];
  if (!next) {
    $('next-venue').textContent = 'YENİ MAÇ PLANLANIYOR';
    $('next-when').textContent = 'Haftalık kadro kurulduğunda geri sayım burada otomatik başlar.';
    $('next-maps-btn').style.display = 'none';
    return;
  }
  $('next-venue').textContent = upperTr(next.venue);
  const dt = new Date(next.startsAt);
  const iso = dt.toISOString().slice(0, 10);
  $('next-when').textContent = `${formatLongDate(iso)} · ${formatWeekday(iso)} · Saat ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  $('next-maps-btn').href = next.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(next.venue)}`;
  const renderTeam = (code, label) => {
    const list = next.roster.filter((r) => r.team === code);
    return `<div class="next-team-col"><h4>${upperTr(label)} (${list.length})</h4><div class="next-pills">${list.map((p) => `<span class="next-player-pill ${p.captain ? 'is-cap' : ''}">${p.captain ? '★ ' : ''}${p.name}</span>`).join('')}</div></div>`;
  };
  $('next-rosters').innerHTML = `${renderTeam('A', next.teams.A)}<div class="next-vs">VS</div>${renderTeam('B', next.teams.B)}`;
  const updateClock = () => {
    const sec = Math.floor(Math.max(0, Date.parse(next.startsAt) - Date.now()) / 1000);
    $('cd-d').textContent = String(Math.floor(sec / 86400)).padStart(2, '0');
    $('cd-h').textContent = String(Math.floor((sec % 86400) / 3600)).padStart(2, '0');
    $('cd-m').textContent = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    $('cd-s').textContent = String(sec % 60).padStart(2, '0');
  };
  updateClock();
  clearInterval(state.countdownInterval);
  state.countdownInterval = setInterval(updateClock, 1000);
}

function setTheme(themeId) {
  if (!THEME_LIST.includes(themeId)) return;
  state.theme = themeId;
  document.documentElement.dataset.theme = themeId;
  document.querySelectorAll('[data-theme-btn]').forEach((b) => b.classList.toggle('is-active', b.dataset.themeBtn === themeId));
  state.arena?.setTheme(themeId);
  renderPodium();
}

function bindControls() {
  document.querySelectorAll('[data-theme-btn]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeBtn)));
  $('btn-enter-court')?.addEventListener('click', () => $('bolum-saha')?.scrollIntoView({ behavior: 'smooth' }));
  $('btn-hero-spin')?.addEventListener('click', () => state.arena?.boostHeroBall());
  $('btn-back-top')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-preset]').forEach((x) => x.classList.toggle('is-active', x === b));
    state.arena?.setCameraPreset(b.dataset.preset);
  }));
  $('btn-shoot-3')?.addEventListener('click', () => state.arena?.triggerSwishShot());
  document.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => {
    state.podiumCat = b.dataset.cat;
    document.querySelectorAll('[data-cat]').forEach((x) => x.classList.toggle('is-active', x === b));
    renderPodium();
  }));
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    state.podiumMode = b.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('is-active', x === b));
    renderPodium();
  }));
  $('drawer-close')?.addEventListener('click', closePlayerDrawer);
  window.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.code === 'Space') { e.preventDefault(); state.arena?.triggerSwishShot(); }
    else if (e.key === 'Escape') closePlayerDrawer();
    else if (['1', '2', '3', '4'].includes(e.key)) setTheme(THEME_LIST[Number(e.key) - 1]);
  });
}

async function boot() {
  setProgress(25);
  initCustomCursor();
  initGlassGlow();
  const [model] = await Promise.all([loadArenaModel(), document.fonts.ready.catch(() => {})]);
  setProgress(65);
  state.model = model;
  $('source-text').textContent = model.source === 'live' ? 'CANLI DB' : 'DEMO VERİ';
  state.arena = new Arena3D($('arena-canvas'), { onSelectPlayer: openPlayerDrawer, onShotScored: showSwishToast });
  setProgress(88);
  const latestGame = model.finishedGames.at(-1) ?? model.games.at(-1);
  if (latestGame) applyActiveGame(latestGame);
  renderPodium();
  renderHistoryPanels();
  renderNextGame();
  bindControls();
  initScrollChoreography();
  hidePreloader();
}

boot().catch((err) => { console.error('V1 3B Arena başlatılamadı:', err); hidePreloader(); });
