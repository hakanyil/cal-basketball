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
