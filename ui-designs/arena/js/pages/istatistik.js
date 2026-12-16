// Sıralama sayfası.

import { params, scene3d, setParams, startPage } from '../components/page.js';
import { dot, formatMetric } from '../components/bits.js';
import { upper } from '../format.js';
import { html, mount } from '../html.js';
import { METRICS, metric, MIN_ATTEMPTS, MIN_GAMES } from '../stats/metrics.js';
import { ranking, seasonStats } from '../stats/season.js';

startPage('istatistik', (model, main) => {
  const seasons = seasonStats(model);
  const totalGames = model.finishedGames.length;
  if (!seasons.length) {
    mount(main, html`<p class="empty">Henüz biten maç yok.</p>`);
    return;
  }
  const state = {
    metric: metric(params().get('kat')) ?? METRICS[0],
    mode: params().get('mod') === 'tot' ? 'tot' : 'avg',
  };

  mount(main, html`
    <div class="head">
      <h1 class="title">Sıralama</h1>
      <div class="segmented" role="group" aria-label="Toplam ya da ortalama">
        <button type="button" data-mode="avg">Ortalama</button>
        <button type="button" data-mode="tot">Toplam</button>
      </div>
    </div>
    <div class="chips" role="group" aria-label="Kategori">
      ${METRICS.map((m) => html`<button type="button" class="chip" data-metric="${m.key}">${m.label}</button>`)}
    </div>
    <div id="podium3d" class="scene-box"></div>
    <div id="ranking" class="stack"></div>`);
  const showPodium = scene3d('startPodium3d', document.getElementById('podium3d'), 'İlk üç oyuncu podyumda, üç boyutlu');

  function note(excluded, needGames) {
    const parts = [];
    const m = state.metric;
    if (totalGames === 1) parts.push('1 maç oynandı: ortalama ve toplam şimdilik aynı.');
    if (needGames) parts.push(`Ortalamada en az ${needGames} maç gerekir.`);
    else if (totalGames < MIN_GAMES) parts.push(`${MIN_GAMES} maçtan sonra “Ortalama” en az ${MIN_GAMES} maç oynayanları gösterir.`);
    if (m.type === 'rate') {
      const unit = m.unit ?? 'şut';
      const short = excluded
        .filter((e) => e.reason === 'attempts')
        .map((e) => `${e.season.name} (${m.attempts(e.season.line)} ${unit})`);
      parts.push(`Yüzde ve oranlarda en az ${MIN_ATTEMPTS} ${unit} gerekir${short.length ? `; listede yok: ${short.join(', ')}` : ''}.`);
    }
    return parts.join(' ');
  }

  function render() {
    const m = state.metric;
    for (const b of main.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === state.mode);
    for (const b of main.querySelectorAll('[data-metric]')) b.setAttribute('aria-pressed', b.dataset.metric === m.key);

    const { rows, excluded, needGames } = ranking(seasons, m, state.mode, totalGames);
    const max = Math.max(0, ...rows.map((r) => r.value));
    const scope = state.mode === 'avg' ? 'Maç başına' : 'Toplam';
    const teamName = (s) => s.games.at(-1).game.teams[s.lastTeam];
    const sub = (s) => (m.type === 'rate' ? (m.made ? `${m.made(s.line)}/${m.attempts(s.line)}` : '') : teamName(s));
    const column = m.type === 'rate' ? (m.percent ? 'YÜZDE' : 'ORAN') : state.mode === 'avg' ? 'MAÇ BAŞI' : 'TOPLAM';
    const leader = rows[0];
    // İlk üç podyumda, kalanı listede; üçten az oyuncu varsa tek lider kartı kalır.
    const podium = rows.length >= 3 ? rows.slice(0, 3) : [];
    const rest = rows.slice(podium.length);
    showPodium([1, 0, 2].filter((i) => podium[i]).map((i) => ({
      name: podium[i].season.name,
      team: podium[i].season.lastTeam,
      value: formatMetric(m, podium[i].value, state.mode),
      height: [3, 2.1, 1.4][i],
      accent: i === 0,
    })));

    mount(document.getElementById('ranking'), html`
      ${podium.length
        ? html`<section class="podium" aria-label="${m.label}: ilk üç">
            ${[1, 0, 2].map((i) => html`
              <a class="step p${i + 1}" href="oyuncu.html?id=${podium[i].season.id}">
                <span class="who">${dot(podium[i].season.lastTeam)}${podium[i].season.name}</span>
                <span class="big">${formatMetric(m, podium[i].value, state.mode)}</span>
                <span class="block"><b>${i + 1}</b><small>${sub(podium[i].season)}</small></span>
              </a>`)}
          </section>`
        : leader
        ? html`<section class="card leader-card" aria-label="Lider">
            <div>
              <span class="eyebrow">${upper(m.label)} LİDERİ</span>
              <span class="who">${dot(leader.season.lastTeam)}${leader.season.name}</span>
              <span class="sub">${m.type === 'rate' ? sub(leader.season) : scope} · ${leader.season.played} maç</span>
            </div>
            <span class="big">${formatMetric(m, leader.value, state.mode)}</span>
          </section>`
        : html`<p class="empty">Bu kategoride listelenecek oyuncu yok.</p>`}
      <section aria-label="Tüm oyuncular">
        <div class="list-head"><span class="eyebrow">OYUNCU</span><span class="eyebrow">${column}</span></div>
        ${rest.map((r, i) => html`
          <a class="row" href="oyuncu.html?id=${r.season.id}">
            <span class="rank">${i + 1 + podium.length}</span>
            <span class="mid">
              <span class="who">${dot(r.season.lastTeam)}${r.season.name}<small>${sub(r.season)}</small></span>
              <span class="track"><div class="${r.season.lastTeam.toLowerCase()}" style="width:${max > 0 ? (100 * Math.max(0, r.value)) / max : 0}%"></div></span>
            </span>
            <span class="big">${formatMetric(m, r.value, state.mode)}</span>
          </a>`)}
      </section>
      <p class="note">${note(excluded, needGames)}</p>`);
  }

  main.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.mode) state.mode = button.dataset.mode;
    else if (button.dataset.metric) state.metric = metric(button.dataset.metric);
    else return;
    setParams({ kat: state.metric.key, mod: state.mode });
    render();
  });

  render();
});
