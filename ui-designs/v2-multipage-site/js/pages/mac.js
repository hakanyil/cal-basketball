// Maç Detay Sayfası: Skor Tabelası + 3B Momentum Dalgası + Yıldızlar / Takımlar / Box Score / İkililer
import {
  formatLongDate,
  formatPct,
  formatTrNum,
  formatWeekday,
  upperTr,
} from '../data.js';
import { getQueryParam, setQueryParams, startArenaPage } from '../shell.js';
import { mountWaveStage } from '../stages3d.js';

const TABS = [
  ['ozet', 'Yıldızlar'],
  ['takim', 'Takımlar'],
  ['box', 'Box Score'],
  ['ikili', 'İkililer'],
];

const BOX_COLS = [
  ['pts', 'SAYI'], ['reb', 'RİB'], ['ast', 'AST'], ['stl', 'TÇ'], ['blk', 'BLK'],
  ['tov', 'TK'], ['fg', 'ŞUT'], ['fg3', "3'LÜK"], ['efg', 'eFG%'], ['eff', 'EFF'], ['gsc', 'GSC'],
];

startArenaPage('mac', (model, main) => {
  const reqId = Number(getQueryParam('id'));
  const game = model.games.find((g) => g.id === reqId) ?? model.games.at(-1);
  if (!game) {
    main.innerHTML = '<div class="glass-card card-pad"><p>Maç bulunamadı.</p></div>';
    return;
  }

  let activeTab = TABS.some(([k]) => k === getQueryParam('sekme')) ? getQueryParam('sekme') : 'ozet';
  let sortKey = 'eff';
  let sortDir = -1;

  const bigLead = game.maxLead.A.diff >= game.maxLead.B.diff
    ? { team: 'A', ...game.maxLead.A }
    : { team: 'B', ...game.maxLead.B };

  main.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
      <a class="btn btn-sm" href="maclar.html">← Tüm Maçlar</a>
      <select class="select-box" id="game-picker" aria-label="Maç seç">
        ${[...model.games].reverse().map((g) => `<option value="${g.id}" ${g.id === game.id ? 'selected' : ''}>${formatLongDate(g.date)} · ${g.teams.A} ${g.score.A}–${g.score.B} ${g.teams.B}</option>`).join('')}
      </select>
    </div>

    <!-- SKOR TABELASI & ÇEYREKLER -->
    <section class="glass-card card-pad">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:20px;">
        <div>
          <span class="eyebrow"><span class="eyebrow-dot"></span>${upperTr(formatWeekday(game.date))}, ${upperTr(formatLongDate(game.date))}</span>
          <h1 class="hero-score-line" style="margin-top:6px;">
            ${upperTr(game.teams.A)} ${game.score.A}<span class="sep">–</span><span class="away">${game.score.B} ${upperTr(game.teams.B)}</span>
          </h1>
        </div>
        ${game.quarters.length ? `
          <table class="data-table" style="width:auto;min-width:280px;">
            <thead>
              <tr><th></th>${game.quarters.map((q) => `<th class="num">${q.quarter <= 4 ? `${q.quarter}Ç` : `UZ${q.quarter - 4}`}</th>`).join('')}<th class="num">T</th></tr>
            </thead>
            <tbody>
              ${['A', 'B'].map((code) => `
                <tr>
                  <td><span style="display:inline-flex;align-items:center;gap:7px;font-weight:700;"><span class="team-dot ${code === 'A' ? 'a' : 'b'}"></span>${game.teams[code]}</span></td>
                  ${game.quarters.map((q) => `<td class="num">${q[code]}</td>`).join('')}
                  <td class="num hi">${game.score[code]}</td>
                </tr>`).join('')}
            </tbody>
          </table>` : ''}
      </div>

      <div class="grid-4" style="margin-top:18px;">
        <div class="stat-tile is-accent"><b>+${bigLead.diff}</b><small>EN BÜYÜK FARK (${game.teams[bigLead.team]})</small></div>
        <div class="stat-tile"><b>${game.bestRun.pts}-0</b><small>EN UZUN SERİ (${game.teams[game.bestRun.team]})</small></div>
        <div class="stat-tile"><b>${game.teamStats.A.fga}–${game.teamStats.B.fga}</b><small>ŞUT DENEMESİ</small></div>
        <div class="stat-tile"><b>${game.leadChanges}</b><small>LİDERLİK DEĞİŞİMİ</small></div>
      </div>
    </section>

    <!-- 3B MOMENTUM DALGASI -->
    <section>
      <div class="section-head">
        <div>
          <h2 class="section-title">3B Skor Akışı & Momentum Dalgası</h2>
          <span class="note">Üst sütunlar ${game.teams.A} üstünlüğü · turuncu sütunlar ${game.teams.B} üstünlüğü · sürükleyip 360° incele</span>
        </div>
      </div>
      <div class="stage-frame" id="mac-wave-stage" style="--stage-h:380px;--stage-h-sm:290px;">
        <div class="stage-hud-top">
          <span class="stage-chip">3B MOMENTUM SPEKTRUMU · ${game.flow.length - 1} İSABET</span>
          <span class="stage-chip">POZİSYON: ~${formatTrNum(game.teamStats.possessions, 0)}</span>
        </div>
      </div>
    </section>

    <!-- ALT SEKMELER (Yıldızlar | Takımlar | Box Score | İkililer) -->
    <section class="glass-card card-pad stack">
      <div class="sub-tabs" id="mac-tabs">
        ${TABS.map(([id, label]) => `<button type="button" data-tab="${id}" class="${id === activeTab ? 'is-active' : ''}">${label}</button>`).join('')}
      </div>
      <div id="mac-tab-body"></div>
    </section>
  `;

  mountWaveStage(document.getElementById('mac-wave-stage'), game);

  document.getElementById('game-picker').addEventListener('change', (e) => {
    window.location.href = `mac.html?id=${e.target.value}`;
  });

  const renderTab = () => {
    const body = document.getElementById('mac-tab-body');

    if (activeTab === 'ozet') {
      const stars = game.players.slice(0, 3);
      const titles = ['MAÇIN YILDIZI (MVP)', 'İKİNCİ YILDIZ', 'ÜÇÜNCÜ YILDIZ'];
      body.innerHTML = `
        <div class="grid-3">
          ${stars.map((p, i) => `
            <article class="glass-card card-pad stack" style="gap:14px;background:rgba(255,255,255,0.03);">
              <span class="eyebrow">${titles[i]}</span>
              <a href="oyuncu.html?id=${p.playerId}" class="section-title" style="display:flex;align-items:center;gap:9px;font-size:30px;">
                <span class="team-dot ${p.team === 'A' ? 'a' : 'b'}"></span>${p.name}
              </a>
              <div class="grid-2" style="gap:8px;">
                <div class="stat-tile is-accent"><b>${p.stats.eff}</b><small>EFF</small></div>
                <div class="stat-tile"><b>${p.stats.pts}</b><small>SAYI</small></div>
                <div class="stat-tile"><b>${p.stats.reb}</b><small>RİBAUND</small></div>
                <div class="stat-tile"><b>${p.stats.ast}</b><small>ASİST</small></div>
              </div>
              <span class="note">Şut: ${p.stats.fgm}/${p.stats.fga} · eFG%: ${formatPct(p.stats.efg)} · Game Score: ${formatTrNum(p.stats.gsc, 1)}</span>
            </article>`).join('')}
        </div>`;
    } else if (activeTab === 'takim') {
      const A = game.teamStats.A;
      const B = game.teamStats.B;
      const rows = [
        ['Skor', A.pts, B.pts, String(A.pts), String(B.pts), false],
        ['Hücum Verimliliği', A.offRating, B.offRating, formatTrNum(A.offRating, 1), formatTrNum(B.offRating, 1), false],
        ['Efektif Şut (eFG%)', A.efg, B.efg, formatPct(A.efg), formatPct(B.efg), false],
        ['İsabet (FG%)', A.fgPct, B.fgPct, `${A.fgm}/${A.fga} (${formatPct(A.fgPct)})`, `${B.fgm}/${B.fga} (${formatPct(B.fgPct)})`, false],
        ["3'lük %", A.fg3Pct, B.fg3Pct, `${A.fg3m}/${A.fg3a} (${formatPct(A.fg3Pct)})`, `${B.fg3m}/${B.fg3a} (${formatPct(B.fg3Pct)})`, false],
        ['Ribaund', A.reb, B.reb, `${A.reb} (${A.orb}H)`, `${B.reb} (${B.orb}H)`, false],
        ['Hücum Rib. Oranı', A.orbPct, B.orbPct, formatPct(A.orbPct), formatPct(B.orbPct), false],
        ['Asist', A.ast, B.ast, `${A.ast} (${formatPct(A.astPct)})`, `${B.ast} (${formatPct(B.astPct)})`, false],
        ['Top Çalma', A.stl, B.stl, String(A.stl), String(B.stl), false],
        ['Blok', A.blk, B.blk, String(A.blk), String(B.blk), false],
        ['Top Kaybı (Az iyi)', A.tov, B.tov, `${A.tov} (${formatPct(A.tovPct)})`, `${B.tov} (${formatPct(B.tovPct)})`, true],
      ];
      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;margin-bottom:10px;font-family:var(--display);font-size:22px;">
          <span><span class="team-dot a"></span> ${upperTr(game.teams.A)}</span>
          <span>${upperTr(game.teams.B)} <span class="team-dot b"></span></span>
        </div>
        ${rows.map(([label, va, vb, ta, tb, low]) => {
          const max = Math.max(0.01, va ?? 0, vb ?? 0);
          const wA = ((va ?? 0) / max) * 100;
          const wB = ((vb ?? 0) / max) * 100;
          const winA = va !== null && vb !== null && (low ? va < vb : va > vb);
          const winB = va !== null && vb !== null && (low ? vb < va : vb > va);
          return `
            <div class="compare-row">
              <div class="compare-side left">
                <span class="compare-val ${winA ? 'is-win' : ''}">${ta}</span>
                <div class="compare-bar-track"><div class="compare-bar-fill a" style="width:${wA}%"></div></div>
              </div>
              <div class="compare-mid">${label}</div>
              <div class="compare-side right">
                <span class="compare-val ${winB ? 'is-win' : ''}">${tb}</span>
                <div class="compare-bar-track"><div class="compare-bar-fill b" style="width:${wB}%"></div></div>
              </div>
            </div>`;
        }).join('')}`;
    } else if (activeTab === 'box') {
      const valOf = (p, k) => (k === 'fg' ? p.stats.fgm : k === 'fg3' ? p.stats.fg3m : (p.stats[k] ?? -999));
      const teamTable = (code) => {
        const list = game.players
          .filter((p) => p.team === code)
          .sort((a, b) => (valOf(a, sortKey) - valOf(b, sortKey)) * sortDir);
        return `
          <div style="margin-bottom:18px;">
            <h3 class="section-title" style="font-size:20px;margin-bottom:10px;display:flex;align-items:center;gap:8px;">
              <span class="team-dot ${code === 'A' ? 'a' : 'b'}"></span>${game.teams[code]} (${game.score[code]})
            </h3>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>OYUNCU</th>
                    ${BOX_COLS.map(([k, l]) => `<th class="num sortable ${k === sortKey ? 'hi' : ''}" data-sort="${k}">${l}${k === sortKey ? (sortDir < 0 ? ' ↓' : ' ↑') : ''}</th>`).join('')}
                  </tr>
                </thead>
                <tbody>
                  ${list.map((p) => {
                    const s = p.stats;
                    return `
                      <tr>
                        <td><a href="oyuncu.html?id=${p.playerId}" style="font-weight:600;">${p.name}</a></td>
                        <td class="num hi">${s.pts}</td>
                        <td class="num">${s.reb}</td>
                        <td class="num">${s.ast}</td>
                        <td class="num">${s.stl}</td>
                        <td class="num">${s.blk}</td>
                        <td class="num">${s.tov}</td>
                        <td class="num">${s.fgm}/${s.fga}</td>
                        <td class="num">${s.fg3m}/${s.fg3a}</td>
                        <td class="num">${formatPct(s.efg)}</td>
                        <td class="num hi">${s.eff}</td>
                        <td class="num">${formatTrNum(s.gsc, 1)}</td>
                      </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>`;
      };
      body.innerHTML = teamTable('A') + teamTable('B');
      body.querySelectorAll('[data-sort]').forEach((th) => {
        th.addEventListener('click', () => {
          const k = th.dataset.sort;
          if (sortKey === k) sortDir *= -1;
          else { sortKey = k; sortDir = -1; }
          renderTab();
        });
      });
    } else if (activeTab === 'ikili') {
      const groupPairs = (pairs) => {
        const m = new Map();
        for (const p of pairs) {
          const k = `${p.from.playerId}-${p.to.playerId}`;
          if (!m.has(k)) m.set(k, { from: p.from.playerId, to: p.to.playerId, team: p.from.team, count: 0 });
          m.get(k).count += 1;
        }
        return [...m.values()].sort((a, b) => b.count - a.count);
      };
      const astList = groupPairs(game.assists.pairs);
      const stlList = groupPairs(game.steals.pairs);

      const renderPairs = (title, arrow, list, emptyMsg) => `
        <div class="glass-card card-pad" style="background:rgba(255,255,255,0.03);">
          <h3 class="section-title" style="font-size:20px;margin-bottom:12px;">${title}</h3>
          ${list.length ? `
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${list.slice(0, 12).map((row) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;border:1px solid var(--border);">
                  <span><a href="oyuncu.html?id=${row.from}" style="font-weight:600;">${model.nameOf(row.from)}</a> <span class="accent">${arrow}</span> <a href="oyuncu.html?id=${row.to}" style="font-weight:600;">${model.nameOf(row.to)}</a></span>
                  <b style="font-family:var(--display);font-size:22px;color:var(--accent);">${row.count}×</b>
                </div>`).join('')}
            </div>` : `<p class="note">${emptyMsg}</p>`}
        </div>`;

      body.innerHTML = `
        <div class="grid-2">
          ${renderPairs(`Asist Bağlantıları (${game.assists.pairs.length} eşleşti)`, '→', astList, 'Bu maçta süreli asist eşleşmesi yok.')}
          ${renderPairs(`Top Çalma Eşleşmeleri (${game.steals.pairs.length} eşleşti)`, '⚡', stlList, 'Bu maçta süreli top çalma eşleşmesi yok.')}
        </div>
        <p class="note" style="margin-top:10px;">İkili ilişkiler video zaman damgasından en fazla 5 saniye farkla otomatik eşleştirilir.</p>`;
    }
  };

  document.getElementById('mac-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    activeTab = btn.dataset.tab;
    setQueryParams({ id: game.id, sekme: activeTab });
    document.querySelectorAll('#mac-tabs button').forEach((b) => b.classList.toggle('is-active', b === btn));
    renderTab();
  });

  renderTab();
});
