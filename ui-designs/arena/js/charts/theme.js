// Renkler seçili temanın CSS değişkenlerinden okunur (css/base.css).
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export const COLORS = {
  get text() { return css('--text'); },
  get muted() { return css('--muted'); },
  get grid() { return css('--border'); },
  get zero() { return css('--dash'); },
  get accent() { return css('--accent'); },
  get bg() { return css('--bg'); },
  get dash() { return css('--border-2'); },
};

export const FONT = 'Inter, system-ui, sans-serif';

export const base = () => ({
  animationDuration: 300,
  textStyle: { fontFamily: FONT, color: COLORS.muted },
});

export const tooltip = () => ({
  backgroundColor: css('--card-2'),
  borderColor: COLORS.dash,
  textStyle: { color: COLORS.text, fontFamily: FONT, fontSize: 12 },
  confine: true,
});
