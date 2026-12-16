// Genel bakış: son maç, liderler, galibiyet oranı, geçmiş maçlar.

import { startPage } from '../components/page.js';
import { dot, formatMetric, playIcon, rich, teamTag } from '../components/bits.js';
import { longDate, mediumDate, num, quarterName, upper, weekday } from '../format.js';
import { html, mount } from '../html.js';
import { playerLines, quarterScores, score, winner } from '../stats/game.js';
import { efficiency, metric, pts } from '../stats/metrics.js';
import { ranking, seasonStats, winRate } from '../stats/season.js';
import { difference, highlights, summary } from '../stats/story.js';

const LEADERS = [
  { key: 'pts', label: 'SAYI' },
  { key: 'reb', label: 'RİBAUND' },
  { key: 'ast', label: 'ASİST' },
  { key: 'stl', label: 'TOP ÇALMA' },
  { key: 'eff', label: 'VERİMLİLİK (EFF)' },
  { key: 'efg', label: 'eFG%' },
];
const PAGE_SIZE = 10;

function lastGame(game) {
  const total = score(game);
  const win = winner(game);
  const href = `mac.html?id=${game.id}`;
  const diff = difference(game);
  const side = (team) => html`<div class="side">${teamTag(game, team)}<span class="big ${win && win !== team ? 'loser' : ''}">${total[team]}</span></div>`;
  return html`
    <section class="card last-game" aria-label="Son maç">
      <span class="eyebrow">SON MAÇ · ${upper(weekday(game.date))}, ${upper(longDate(game.date))}</span>
      <div class="scoreline">
        ${side('A')}
        <div class="state"><b>BİTTİ</b><span>${win ? `${game.teams[win]} +${Math.abs(total.A - total.B)}` : 'Berabere'}</span></div>
        ${side('B')}
      </div>
      <div class="quarters">
        ${quarterScores(game).map((q) => html`<div class="${win && q[win] < q[win === 'A' ? 'B' : 'A'] ? 'lost' : ''}"><span>${quarterName(q.quarter)}</span><b>${q.A}–${q.B}</b></div>`)}
      </div>
      <p class="lede">${rich(summary(game))}${diff ? [' ', rich(diff)] : ''}</p>
      <div class="actions">
        <a class="button primary" href="${href}">Maçın tamamı</a>
        ${game.videoId ? html`<a class="button" href="${href}#video">${playIcon()}Videoyu izle</a>` : ''}
      </div>
    </section>`;
}

/** Son maçın en verimlisi: maç sayfasındaki "Öne çıkanlar"ın ilk kartı. */
function playerOfWeek(game) {
  const card = highlights(game)[0];
  if (!card) return '';
  const { playerId, name, team } = card.row;
  return html`
    <section class="card mvp" aria-labelledby="h-mvp">
      <span class="eyebrow" id="h-mvp">HAFTANIN OYUNCUSU · ${upper(longDate(game.date))}</span>
      <div class="mvp-head">
        <a class="mvp-name" href="oyuncu.html?id=${playerId}">${dot(team)}${name}</a>
        ${card.badge ? html`<span class="badge">${card.badge}</span>` : ''}
      </div>
      <div class="star-stats">${card.stats.map((s) => html`<span><b class="${s.accent ? 'accent' : ''}">${s.value}</b><small>${s.label}</small></span>`)}</div>
      <p class="lede">${card.text}</p>
      <div class="actions">
        <a class="button" href="oyuncu.html?id=${playerId}">Profil</a>
        ${game.videoId ? html`<a class="button" href="mac.html?id=${game.id}&oyuncu=${playerId}&tur=${card.clip}">${playIcon()}${card.action}</a>` : ''}
      </div>
    </section>`;
}

function leaderCard({ key, label }, seasons, mode, totalGames) {
  const m = metric(key);
  const { rows } = ranking(seasons, m, mode, totalGames);
  if (!rows.length) return html`<div class="leader"><span class="k">${label}</span><span class="big v">–</span></div>`;
  const best = rows[0];
  const tied = rows.filter((r) => r.value === best.value).length - 1;
  return html`
    <a class="leader" href="oyuncu.html?id=${best.season.id}">
      <span class="k">${label}</span>
      <span class="big v">${formatMetric(m, best.value, mode)}</span>
      <span class="who">${dot(best.season.lastTeam)}${best.season.name}${tied ? ` +${tied}` : ''}</span>
    </a>`;
}

function winTable(seasons) {
  const sorted = [...seasons].sort((a, b) => winRate(b) - winRate(a) || b.played - a.played || a.name.localeCompare(b.name, 'tr'));
  return html`
    <div class="table-card">
      <table class="table">
        <thead><tr><th scope="col">OYUNCU</th><th scope="col">MAÇ</th><th scope="col">G–M</th><th scope="col">%</th></tr></thead>
        <tbody>${sorted.map((s) => html`
          <tr class="${winRate(s) < 50 ? 'below' : ''}">
            <th scope="row"><a href="oyuncu.html?id=${s.id}">${s.name}</a></th>
            <td>${s.played}</td><td>${s.wins}–${s.losses}</td><td><b>${num(winRate(s))}</b></td>
          </tr>`)}
        </tbody>
      </table>
    </div>`;
}

function gameLink(game) {
  const total = score(game);
  const rows = playerLines(game);
  const top = (value) => [...rows].sort((a, b) => value(b.line) - value(a.line))[0];
  return html`
    <a class="game-link" href="mac.html?id=${game.id}">
      <span>
        <span class="d">${mediumDate(game.date)} · ${weekday(game.date)}${game.finished ? '' : ' · DEVAM EDİYOR'}</span>
        <span class="s">${game.teams.A} ${total.A} – ${total.B} ${game.teams.B}</span>
        ${game.events.length ? html`<span class="l">EFF lideri: ${top(efficiency).name} · en skorer: ${top(pts).name}</span>` : ''}
      </span>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style="flex:none"><path d="M6 3l5 5-5 5" fill="none" stroke="#fff" stroke-width="1.8"></path></svg>
    </a>`;
}

startPage('genel', (model, main) => {
  const seasons = seasonStats(model);
  const totalGames = model.finishedGames.length;
  const newest = [...model.games].reverse();
  let mode = 'avg';
  let visible = PAGE_SIZE;

  mount(main, html`
    <h1 class="title">Genel bakış</h1>
    <div class="columns stack">
      <div class="stack">
        ${totalGames ? lastGame(model.finishedGames.at(-1)) : html`<p class="empty">Henüz biten maç yok.</p>`}
        ${totalGames ? playerOfWeek(model.finishedGames.at(-1)) : ''}
        <section class="section" aria-labelledby="h-leaders">
          <div class="head">
            <div>
              <h2 class="h2" id="h-leaders">Liderler</h2>
              <span class="note" id="leader-note"></span>
            </div>
            <div class="segmented" role="group" aria-label="Gösterim">
              <button type="button" data-mode="avg" aria-pressed="true">Ortalama</button>
              <button type="button" data-mode="tot" aria-pressed="false">Toplam</button>
            </div>
          </div>
          <div class="grid-2 leaders" id="leaders"></div>
          <a class="more-link" href="istatistik.html">Tüm sıralama →</a>
        </section>
      </div>
      <div class="stack">
        <section class="section" aria-labelledby="h-wins">
          <div>
            <h2 class="h2" id="h-wins">Galibiyet oranı</h2>
            <span class="note">Takımlar her hafta yeniden kurulduğu için oyuncu bazında</span>
          </div>
          ${winTable(seasons)}
        </section>
        <section class="section" id="maclar" aria-labelledby="h-games">
          <h2 class="h2" id="h-games">Geçmiş maçlar</h2>
          <div class="section" id="games"></div>
        </section>
      </div>
    </div>`);

  function renderLeaders() {
    mount(document.getElementById('leaders'), LEADERS.map((l) => leaderCard(l, seasons, mode, totalGames)));
    document.getElementById('leader-note').textContent = `${mode === 'avg' ? 'Maç başına' : 'Toplam'} · ${totalGames} maç`;
  }

  function renderGames() {
    mount(document.getElementById('games'), html`
      ${newest.slice(0, visible).map(gameLink)}
      ${newest.length > visible ? html`<button type="button" class="button" data-more>Daha fazla göster</button>` : ''}
      ${newest.length === 1 ? html`<div class="next-game"><b>Sonraki maç burada görünecek</b><span>Her maç eklendikçe liste en yeniden eskiye uzar.</span></div>` : ''}`);
  }

  main.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.mode) {
      mode = button.dataset.mode;
      for (const b of main.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b === button);
      renderLeaders();
    } else if (button.dataset.more !== undefined) {
      visible += PAGE_SIZE;
      renderGames();
    }
  });

  renderLeaders();
  renderGames();
  // Başlıklar veri gelince oluştuğu için #maclar bağlantısı burada uygulanır.
  if (location.hash === '#maclar') document.getElementById('maclar').scrollIntoView();
});
