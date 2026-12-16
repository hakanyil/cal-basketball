// Basketbol sahası çizimi (940 × 500, yatay). Ana ekranın canlandırması ve gelecek maçın dizilişi kullanır.

import { num } from '../format.js';
import { html } from '../html.js';
import { courtSpots, POSITIONS } from '../stats/teams.js';

// Saha çizgileri; potalar (yarım daire, panya, çember) ayrı: gelecek maç dizilişinde gösterilmez.
export const COURT_LINES = html`
  <rect x="1" y="1" width="938" height="498" rx="2"></rect>
  <line x1="470" y1="1" x2="470" y2="499"></line>
  <circle cx="470" cy="250" r="60"></circle>
  <circle cx="470" cy="250" r="20"></circle>
  <rect x="1" y="170" width="189" height="160"></rect>
  <rect x="750" y="170" width="189" height="160"></rect>
  <circle cx="190" cy="250" r="60"></circle>
  <circle cx="750" cy="250" r="60"></circle>
  <path d="M1 30 L140 30 A237.5 237.5 0 0 1 140 470 L1 470"></path>
  <path d="M939 30 L800 30 A237.5 237.5 0 0 0 800 470 L939 470"></path>`;

const HOOPS = html`
  <path d="M52.5 210 A40 40 0 0 1 52.5 290"></path>
  <path d="M887.5 210 A40 40 0 0 0 887.5 290"></path>
  <line x1="40" y1="220" x2="40" y2="280"></line>
  <line x1="900" y1="220" x2="900" y2="280"></line>
  <circle cx="52.5" cy="250" r="7.5"></circle>
  <circle cx="887.5" cy="250" r="7.5"></circle>`;

/** Ana ekranın canlandırması: potalarla birlikte. */
export const COURT = html`${COURT_LINES}${HOOPS}`;

// Sol yarı sahada (Siyah) pozisyon noktaları, saha genişliği/yüksekliğinin yüzdesi:
// 1 oyun kurucu … 5 pivot. Beyaz için x aynalanır. Telefonda kartlar çakışmasın diye aralıklı.
const SPOTS = [[40, 50], [28, 18], [28, 82], [13, 32], [13, 68]];
// Beşten fazla oyuncu orta çizgiye yakın, alt kenarda durur.
const benchSpot = (i) => [45, 90 - (i - SPOTS.length) * 14];

/**
 * Gelecek maçın dizilişi, yalnızca gösterim. players: [{ playerId, name, team, position, captain }].
 * Takım adı sahanın üstünde, kaptan onun altında küçük; oyuncular sahada kart: ad, altında pozisyon ve güç.
 * Dar ekranda saha dikey döner: Siyah üst yarıda (adı üstte), Beyaz alt yarıda (adı altta).
 */
export function lineupCourt(teams, players, rating) {
  const captain = (team) => players.find((p) => p.team === team && p.captain);
  const label = (team) => {
    const c = captain(team);
    return html`
      <div class="team-label ${team === 'B' ? 'right' : ''}">
        <b>${teams[team].toLocaleUpperCase('tr-TR')}</b>
        <span>${c ? html`Kaptan: <strong>${c.name}</strong>` : 'Kaptan seçilmedi'}</span>
      </div>`;
  };
  const cards = (team) => {
    const own = players.filter((p) => p.team === team);
    const spots = courtSpots(own, rating);
    return own.map((p) => {
      const spot = spots.get(p.playerId);
      const [x0, y] = spot < SPOTS.length ? SPOTS[spot] : benchSpot(spot);
      const x = team === 'A' ? x0 : 100 - x0;
      // --x/--y yatay sahadaki yer; dikey sahada (telefon) CSS ikisini yer değiştirir.
      return html`
        <span class="pl-card pl-${team.toLowerCase()}" style="--x:${x}%;--y:${y}%">
          <b>${p.name.toLocaleUpperCase('tr-TR')}</b>
          <small>${p.position ? `${POSITIONS[p.position - 1]} · ` : ''}${num(rating.get(p.playerId), 1)}</small>
        </span>`;
    });
  };
  const names = (team) => players.filter((p) => p.team === team).map((p) => p.name).join(', ');
  return html`
    <div class="lineup">
      <div class="lineup-head">${label('A')}<span class="landscape-only">${label('B')}</span></div>
      <div class="lineup-court" role="img" aria-label="Sahada diziliş. ${teams.A}: ${names('A') || 'oyuncu yok'}. ${teams.B}: ${names('B') || 'oyuncu yok'}.">
        <svg class="landscape-only" viewBox="0 0 940 500" aria-hidden="true"><g class="court-lines">${COURT_LINES}</g></svg>
        <svg class="portrait-only" viewBox="0 0 500 940" aria-hidden="true"><g class="court-lines" transform="matrix(0,1,1,0,0,0)">${COURT_LINES}</g></svg>
        ${cards('A')}${cards('B')}
      </div>
      <div class="lineup-foot portrait-only">${label('B')}</div>
    </div>`;
}
