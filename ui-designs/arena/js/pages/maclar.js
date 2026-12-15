// Maçlar: gelecek maç (yerelde oluştur/düzenle, dengeli takım önerisi) ve
// oynanan bütün maçlar yeniden eskiye; skor, kadrolar ve maçın liderleri.

import { startPage } from '../components/page.js';
import { formatMetric, teamTag } from '../components/bits.js';
import { lineupCourt } from '../components/court.js';
import { countdown, localInputValue, longDate, num, startTime, upper, weekday } from '../format.js';
import { html, mount } from '../html.js';
import { leaders, score, winner } from '../stats/game.js';
import { metric } from '../stats/metrics.js';
import { balance, byRole, nextPlanned, POSITIONS, ratings, strength } from '../stats/teams.js';

const LEADERS = ['pts', 'ast', 'reb', 'stl', 'blk', 'eff'].map(metric);
const MAX_NAMES = 2;

function leaderItem(game, m) {
  const { value, rows } = leaders(game, m.value);
  const names = rows.slice(0, MAX_NAMES).map((r) => r.name).join(', ');
  const rest = rows.length - MAX_NAMES;
  return html`
    <div>
      <dt>${m.label}</dt>
      <dd>${rows.length ? html`<b>${formatMetric(m, value, 'tot')}</b> ${names}${rest > 0 ? ` +${rest}` : ''}` : '–'}</dd>
    </div>`;
}

function gameCard(game) {
  const total = score(game);
  const win = game.finished ? winner(game) : null;
  const side = (team) => html`
    <div class="side">
      ${teamTag(game, team)}
      <span class="big ${win && win !== team ? 'loser' : ''}">${total[team]}</span>
      <ul class="roster" aria-label="${game.teams[team]} kadrosu">
        ${game.roster.filter((r) => r.team === team).map((r) => html`<li>${r.name}</li>`)}
      </ul>
    </div>`;
  return html`
    <article class="card game">
      <h2 class="date">
        <a href="mac.html?id=${game.id}">${longDate(game.date)}</a>
        <span>${weekday(game.date)}${game.finished ? '' : html` · <b>Devam ediyor</b>`}</span>
      </h2>
      <div class="sides">${side('A')}${side('B')}</div>
      ${game.events.length ? html`<dl class="leaders" aria-label="Maçın liderleri">${LEADERS.map((m) => leaderItem(game, m))}</dl>` : ''}
    </article>`;
}

// --- Gelecek maç ---

const TEAMS = { A: 'Siyah', B: 'Beyaz' };
const ROWS = 5; // takım tablosu 2 × 5; eksik yerler boş kutu olarak görünür

/** Sahanın Maps bağlantısı: girilmişse o, yoksa saha adıyla arama. */
const mapsHref = (game) =>
  game.mapsUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(game.venue)}`;

const positionLabel = (position) => (position ? `${position} · ${POSITIONS[position - 1]}` : '');

/** Kayıtlı maç kartında bir takım: pozisyon ve güç sırasıyla (kaptan sahanın üstünde yazar). players: [{ playerId, position }]. */
function plannedSide(teams, team, players, model, rating) {
  const ids = players.map((p) => p.playerId);
  return html`
    <div class="side">
      ${teamTag({ teams }, team)}
      <span class="power"><b>${num(strength(ids, rating), 1)}</b> güç · ${ids.length} kişi</span>
      <ul class="roster" aria-label="${teams[team]} kadrosu">
        ${byRole(players, rating).map((p) => html`<li>${model.nameOf(p.playerId)}
          <small>${p.position ? `${p.position} · ` : ''}${num(rating.get(p.playerId), 1)}</small></li>`)}
      </ul>
    </div>`;
}

function powerGap(a, b, rating) {
  const gap = Math.abs(strength(a, rating) - strength(b, rating));
  return html`<p class="note">Güç farkı <b>${num(gap, 1)}</b> · güç: maç başı Game Score, maçı olmayana grup ortalaması</p>`;
}

function plannedCard(game, model, rating) {
  const when = startTime(game.startsAt);
  const left = countdown(game.startsAt);
  const of = (team) => game.roster.filter((r) => r.team === team);
  const ids = (team) => of(team).map((r) => r.playerId);
  return html`
    <article class="card planned-card">
      <div class="planned-head">
        <span class="eyebrow">${upper(when.weekday)} · ${left ? `${upper(left)} KALDI` : 'BAŞLADI'}</span>
        <b class="when">${when.date} · ${when.time}</b>
        <a class="venue" href="${mapsHref(game)}" target="_blank" rel="noopener noreferrer">${game.venue} <span aria-hidden="true">↗</span><span class="visually-hidden"> (Google Maps, yeni sekmede)</span></a>
      </div>
      <div class="lineup-wrap">${lineupCourt(game.teams, game.roster, rating)}</div>
      <div class="sides">${plannedSide(game.teams, 'A', of('A'), model, rating)}${plannedSide(game.teams, 'B', of('B'), model, rating)}</div>
      ${powerGap(ids('A'), ids('B'), rating)}
      ${model.editable ? html`<div class="actions"><button type="button" class="button" data-edit>Düzenle</button><button type="button" class="button" data-delete>Sil</button></div>` : ''}
    </article>`;
}

function emptyPlanned(model) {
  return html`
    <div class="next-empty">
      <b>Planlanmış maç yok</b>
      ${model.editable
        ? html`<button type="button" class="button primary" data-edit>Gelecek maç oluştur</button>`
        : html`<span>Maç planlanınca saha, saat ve takımlar burada görünür.</span>`}
    </div>`;
}

/** Takımdaki oyuncu kartı: sürüklenir; pozisyon, kaptan, karşı takıma geç, havuza gönder. */
function teamCard(p, pick, rating) {
  const other = pick.team === 'A' ? 'B' : 'A';
  return html`
    <div class="pcard" data-player="${p.id}">
      <span class="grip" aria-hidden="true">⠿</span>
      <span class="pname">${p.name} <small>${num(rating.get(p.id), 1)}</small></span>
      <select class="pos" data-position="${p.id}" aria-label="${p.name} pozisyonu">
        <option value="">Poz.</option>
        ${POSITIONS.map((_, i) => html`<option value="${i + 1}" ${pick.position === i + 1 ? 'selected' : ''}>${positionLabel(i + 1)}</option>`)}
      </select>
      <button type="button" class="icon ${pick.captain ? 'on' : ''}" data-captain="${p.id}" aria-pressed="${pick.captain}" title="Kaptan" aria-label="${p.name} kaptan">★</button>
      <button type="button" class="icon" data-move="${p.id}" data-to="${other}" title="${TEAMS[other]} takımına geçir" aria-label="${p.name} ${TEAMS[other]} takımına">⇄</button>
      <button type="button" class="icon" data-move="${p.id}" data-to="" title="Havuza gönder" aria-label="${p.name} havuza">×</button>
    </div>`;
}

/** Havuzdaki oyuncu: maçta yok; sürüklenir ya da düğmeyle takıma eklenir. */
function poolCard(p, rating) {
  return html`
    <div class="pcard pool-card" data-player="${p.id}">
      <span class="grip" aria-hidden="true">⠿</span>
      <span class="pname">${p.name} <small>${num(rating.get(p.id), 1)}</small></span>
      <button type="button" class="icon" data-move="${p.id}" data-to="A" title="Siyah'a ekle" aria-label="${p.name} Siyah'a">S</button>
      <button type="button" class="icon" data-move="${p.id}" data-to="B" title="Beyaz'a ekle" aria-label="${p.name} Beyaz'a">B</button>
    </div>`;
}

function plannedForm(game, picks, model, rating) {
  const listed = [...model.players.values()]
    .filter((p) => p.active || picks.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const lineup = [...picks].map(([playerId, pick]) => ({ playerId, name: model.nameOf(playerId), ...pick }));
  const team = (code) => byRole(lineup.filter((p) => p.team === code), rating);
  const zone = (code) => {
    const players = team(code);
    const ids = players.map((p) => p.playerId);
    return html`
      <div class="zone" data-zone="${code}">
        <div class="zone-head">${teamTag({ teams: TEAMS }, code)}<span class="power"><b>${num(strength(ids, rating), 1)}</b> güç · ${ids.length} kişi</span></div>
        ${players.map((p) => teamCard(model.players.get(p.playerId), picks.get(p.playerId), rating))}
        ${Array.from({ length: Math.max(0, ROWS - players.length) }, () => html`<div class="slot" aria-hidden="true">boş</div>`)}
      </div>`;
  };
  const pool = listed.filter((p) => !picks.has(p.id));
  return html`
    <form class="card planned-form" novalidate>
      <div class="grid-2">
        <div class="field"><label class="eyebrow" for="venue">SAHA</label>
          <input id="venue" class="select" name="venue" maxlength="100" value="${game?.venue ?? ''}" autocomplete="off"></div>
        <div class="field"><label class="eyebrow" for="starts">TARİH VE SAAT</label>
          <input id="starts" class="select" name="starts" type="datetime-local" value="${game ? localInputValue(game.startsAt) : ''}"></div>
      </div>
      <div class="field"><label class="eyebrow" for="maps">KONUM LİNKİ · Google Maps, isteğe bağlı</label>
        <input id="maps" class="select" name="maps" type="url" inputmode="url" maxlength="500" placeholder="https://maps.app.goo.gl/…" value="${game?.mapsUrl ?? ''}" autocomplete="off">
        <span class="note">Maps'te sahayı aç, Paylaş → Bağlantıyı kopyala. Boş bırakılırsa saha adıyla arama açılır.</span></div>
      <div class="lineup-wrap">${lineupCourt(TEAMS, lineup, rating)}</div>
      <div class="head"><span class="eyebrow">TAKIMLAR · kartları sürükle</span><span class="actions"><button type="button" class="button" data-fresh title="Takımları sıfırdan kurar; son maçın takımlarından farklı olur">Dengeli takım oluştur</button><button type="button" class="button" data-balance>Dengele</button></span></div>
      <div class="teams-grid">${zone('A')}${zone('B')}</div>
      <div class="zone pool" data-zone="">
        <div class="zone-head"><span class="eyebrow">HAVUZ · maçta olmayanlar</span><span class="note">${pool.length} oyuncu</span></div>
        <div class="pool-cards">${pool.map((p) => poolCard(p, rating))}</div>
      </div>
      ${powerGap(team('A').map((p) => p.playerId), team('B').map((p) => p.playerId), rating)}
      <p class="form-error" role="alert" id="planned-error" hidden></p>
      <div class="actions"><button type="submit" class="button primary">Kaydet</button><button type="button" class="button" data-cancel>Vazgeç</button></div>
    </form>`;
}

/**
 * Kartları sürükle-bırak: fare kartın her yerinden, dokunmatik yalnızca ⠿ tutamaçtan
 * (kartın kendisi sayfa kaydırmasını engellemesin diye). Bırakılan yer data-zone: 'A' | 'B' | ''.
 */
function enableDrag(root, onDrop) {
  let drag = null;
  const zoneAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-zone]');
  const clear = () => root.querySelectorAll('.zone.over').forEach((z) => z.classList.remove('over'));
  const stop = () => {
    if (drag?.ghost) {
      drag.ghost.remove();
      drag.card.classList.remove('dragging');
      clear();
    }
    drag = null;
  };

  root.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.pcard');
    if (!card || e.button > 0 || e.target.closest('button, select')) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.grip')) return;
    drag = { card, id: Number(card.dataset.player), x: e.clientX, y: e.clientY, pointerId: e.pointerId, ghost: null };
  });

  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      const box = drag.card.getBoundingClientRect();
      drag.dx = drag.x - box.left;
      drag.dy = drag.y - box.top;
      drag.ghost = drag.card.cloneNode(true);
      drag.ghost.classList.add('ghost');
      drag.ghost.style.width = `${box.width}px`;
      document.body.append(drag.ghost);
      drag.card.classList.add('dragging');
    }
    e.preventDefault();
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy}px)`;
    clear();
    const zone = zoneAt(e.clientX, e.clientY);
    if (zone && root.contains(zone)) zone.classList.add('over');
  });

  window.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { id, ghost } = drag;
    stop();
    const zone = ghost && zoneAt(e.clientX, e.clientY);
    if (zone && root.contains(zone)) onDrop(id, zone.dataset.zone);
  });
  window.addEventListener('pointercancel', stop);
}

async function send(method, url, body) {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.ok) return;
  const detail = (await response.json().catch(() => null))?.detail;
  // Pydantic hataları liste döner; "Value error, " önekini at.
  throw new Error(Array.isArray(detail) ? detail.map((d) => d.msg.replace(/^Value error, /, '')).join(' ') : detail ?? `Kaydedilemedi (${response.status}).`);
}

function plannedSection(model, target) {
  const rating = ratings(model);
  const game = nextPlanned(model);
  // Form açıkken: oyuncu id → { team: 'A' | 'B', position: 1–5 | null, captain }. Havuzdakiler burada yok.
  let picks = null;

  const render = () => {
    if (!picks) {
      mount(target, game ? plannedCard(game, model, rating) : emptyPlanned(model));
      return;
    }
    // Her değişiklik formu yeniden çizer; yazılmış saha ve saat kaybolmasın.
    const old = target.querySelector('form');
    const typed = old && { venue: old.venue.value, starts: old.starts.value, maps: old.maps.value };
    mount(target, plannedForm(game, picks, model, rating));
    if (typed) {
      const form = target.querySelector('form');
      form.venue.value = typed.venue;
      form.starts.value = typed.starts;
      form.maps.value = typed.maps;
    }
  };

  const showError = (message) => {
    const el = target.querySelector('#planned-error');
    el.textContent = message;
    el.hidden = false;
  };

  /** to: 'A' | 'B' takıma, '' havuza. Takım değişince kaptanlık düşer, pozisyon kalır. */
  const move = (id, to) => {
    const pick = picks.get(id);
    if (!to) picks.delete(id);
    else if (pick?.team !== to) picks.set(id, { team: to, position: pick?.position ?? null, captain: false });
    render();
  };

  enableDrag(target, move);

  target.addEventListener('change', (event) => {
    const id = Number(event.target.dataset.position);
    if (!id) return;
    picks.get(id).position = Number(event.target.value) || null;
    render();
  });

  target.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.edit !== undefined) {
      picks = new Map(game ? game.roster.map((r) => [r.playerId, { team: r.team, position: r.position, captain: r.captain }]) : []);
      render();
    } else if (button.dataset.cancel !== undefined) {
      picks = null;
      render();
    } else if (button.dataset.move) {
      move(Number(button.dataset.move), button.dataset.to);
    } else if (button.dataset.captain) {
      const id = Number(button.dataset.captain);
      const pick = picks.get(id);
      const was = pick.captain;
      for (const other of picks.values()) if (other.team === pick.team) other.captain = false;
      pick.captain = !was;
      render();
    } else if (button.dataset.fresh !== undefined) {
      // Sıfırdan: takımlardaki oyuncular (yoksa son maça gelenler) en dengeli biçimde, son maçın takımlarından farklı bölünür.
      const last = model.finishedGames.at(-1);
      const pool = picks.size >= 2 ? [...picks.keys()] : (last?.roster ?? []).map((r) => r.playerId).filter((id) => model.players.get(id)?.active);
      if (pool.length < 2) {
        showError('Dengeli takım için en az iki oyuncu gerekir.');
        return;
      }
      const coming = pool.sort((a, b) => rating.get(b) - rating.get(a));
      const split = balance(coming, rating, last ? new Map(last.roster.map((r) => [r.playerId, r.team])) : null);
      picks = new Map(['A', 'B'].flatMap((team) => split[team].map((id) => [id, { team, position: null, captain: false }])));
      render();
    } else if (button.dataset.balance !== undefined) {
      // En güçlü oyuncu ilk sırada: dengeleme onu Siyah'a koyar. Havuza dokunulmaz.
      const coming = [...picks.keys()].sort((a, b) => rating.get(b) - rating.get(a));
      if (coming.length < 2) {
        showError('Dengelemek için önce havuzdan en az iki oyuncuyu takımlara al.');
        return;
      }
      const split = balance(coming, rating);
      const teamOf = new Map([...split.A.map((id) => [id, 'A']), ...split.B.map((id) => [id, 'B'])]);
      const captained = new Set();
      // Güç sırasıyla: bir takıma iki kaptan düşerse güçlü olan kalır.
      for (const id of coming) {
        const pick = picks.get(id);
        pick.team = teamOf.get(id);
        if (pick.captain && captained.has(pick.team)) pick.captain = false;
        if (pick.captain) captained.add(pick.team);
      }
      render();
    } else if (button.dataset.delete !== undefined) {
      if (!confirm('Gelecek maç silinsin mi?')) return;
      try {
        await send('DELETE', `api/planned-games/${game.id}`);
        location.reload();
      } catch (error) {
        alert(error.message);
      }
    }
  });

  target.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const venue = form.venue.value.trim();
    const starts = form.starts.value;
    const players = [...picks].map(([player_id, p]) => ({ player_id, team: p.team, position: p.position, captain: p.captain }));
    if (!venue) return showError('Saha adını yaz.');
    if (!starts) return showError('Tarih ve saati seç.');
    if (!players.some((p) => p.team === 'A') || !players.some((p) => p.team === 'B')) {
      return showError('İki takıma da en az bir oyuncu koy.');
    }
    try {
      // datetime-local cihazın yerel saatidir; sunucuya saat dilimli (UTC) gider.
      const body = { venue, maps_url: form.maps.value.trim() || null, starts_at: new Date(starts).toISOString(), players };
      await send(game ? 'PUT' : 'POST', game ? `api/planned-games/${game.id}` : 'api/planned-games', body);
      location.reload();
    } catch (error) {
      showError(error.message);
    }
  });

  render();
}

startPage('mac', (model, main) => {
  mount(main, html`
    <h1 class="title">Maçlar</h1>
    <section class="section" id="gelecek" aria-labelledby="h-next">
      <h2 class="h2" id="h-next">Gelecek maç</h2>
      <div id="planned"></div>
    </section>
    <section class="section" aria-labelledby="h-past">
      <h2 class="h2" id="h-past">Oynanan maçlar</h2>
      <div class="games">${[...model.games].reverse().map(gameCard)}</div>
    </section>`);
  plannedSection(model, document.getElementById('planned'));
  // Bölümler veri gelince oluştuğu için #gelecek bağlantısı burada uygulanır.
  if (location.hash === '#gelecek') document.getElementById('gelecek').scrollIntoView();
});
