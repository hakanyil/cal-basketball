// Sıralama sayfası.

import { params, setParams, startPage } from '../components/page.js';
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
    <div id="ranking" class="stack"></div>`);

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

    mount(document.getElementById('ranking'), html`
      ${leader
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
        ${rows.map((r, i) => html`
          <a class="row" href="oyuncu.html?id=${r.season.id}">
            <span class="rank">${i + 1}</span>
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
