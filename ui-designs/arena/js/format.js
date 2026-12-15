// Türkçe sayı, tarih ve ek biçimlendirme. DOM'a dokunmaz.

const MINUS = '−';
export const EMPTY = '–';

export function num(value, decimals = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return EMPTY;
  const text = Math.abs(value).toFixed(decimals).replace('.', ',');
  return value < 0 && Number(text.replace(',', '.')) !== 0 ? MINUS + text : text;
}

export function pct(value, decimals = 1) {
  return value === null || value === undefined ? EMPTY : '%' + num(value, decimals);
}

export function upper(text) {
  return text.toLocaleUpperCase('tr-TR');
}

function parseDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDate(iso, options) {
  return new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', ...options }).format(parseDate(iso));
}

export const longDate = (iso) => formatDate(iso, { day: 'numeric', month: 'long', year: 'numeric' });
export const mediumDate = (iso) => formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });
export const shortDate = (iso) => formatDate(iso, { day: 'numeric', month: 'short' });
export const weekday = (iso) => formatDate(iso, { weekday: 'long' });

/** Saat dilimli tarih-saat (planlanan maç) cihazın yerel saatiyle. */
export function startTime(iso) {
  const date = new Date(iso);
  const part = (options) => new Intl.DateTimeFormat('tr-TR', options).format(date);
  return {
    date: part({ day: 'numeric', month: 'long', year: 'numeric' }),
    short: part({ day: 'numeric', month: 'long' }),
    weekday: part({ weekday: 'long' }),
    time: part({ hour: '2-digit', minute: '2-digit' }),
  };
}

/** <input type="datetime-local"> değeri: yerel saatle "2026-12-17T20:30". */
export function localInputValue(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Başlangıca kalan süre { days, hours, minutes, seconds }; başlangıç geçtiyse null. */
export function timeLeft(iso, now = new Date()) {
  const left = Math.floor((Date.parse(iso) - now.getTime()) / 1000);
  if (left < 0) return null;
  return {
    days: Math.floor(left / 86400),
    hours: Math.floor(left / 3600) % 24,
    minutes: Math.floor(left / 60) % 60,
    seconds: left % 60,
  };
}

/** Kalan süre "1g 04s 12dk"; başlangıç geçtiyse null. */
export function countdown(iso, now = new Date()) {
  const left = timeLeft(iso, now);
  if (!left) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${left.days}g ${pad(left.hours)}s ${pad(left.minutes)}dk`;
}

export function addDays(iso, days) {
  const date = parseDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function clock(seconds) {
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function quarterName(quarter) {
  if (quarter <= 4) return `Ç${quarter}`;
  return quarter === 5 ? 'UZ' : `UZ${quarter - 4}`;
}

// --- Ekler ---

const VOWELS = 'aeıioöuü';

/** "Siyah" -> "Siyah'ın", "Beyaz" -> "Beyaz'ın", "Mavi" -> "Mavi'nin" */
export function genitive(name) {
  const lower = name.toLocaleLowerCase('tr-TR');
  const last = [...lower].reverse().find((ch) => VOWELS.includes(ch)) ?? 'a';
  const vowel = 'aı'.includes(last) ? 'ı' : 'ei'.includes(last) ? 'i' : 'ou'.includes(last) ? 'u' : 'ü';
  const buffer = VOWELS.includes(lower.at(-1)) ? 'n' : '';
  return `${name}'${buffer}${vowel}n`;
}

/** Yönelme eki: 2 -> "2'ye", 10 -> "10'a" */
export function dative(n) {
  const ones = ['a', 'e', 'ye', 'e', 'e', 'e', 'ya', 'ye', 'e', 'a'];
  const tens = ['a', 'a', 'ye', 'a', 'a', 'ye', 'a', 'e', 'e', 'a'];
  const value = Math.abs(n);
  const suffix = value !== 0 && value % 10 === 0 ? tens[(value / 10) % 10] : ones[value % 10];
  return `${n}'${suffix}`;
}
