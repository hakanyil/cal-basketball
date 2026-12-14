export const COLORS = {
  text: '#ffffff',
  muted: '#8c8c8c',
  grid: '#262626',
  zero: '#666666',
  accent: '#e8642a',
  bg: '#000000',
  dash: '#333333',
};

export const FONT = 'Inter, system-ui, sans-serif';

export const base = () => ({
  animationDuration: 300,
  textStyle: { fontFamily: FONT, color: COLORS.muted },
});

export const tooltip = () => ({
  backgroundColor: '#0d0d0d',
  borderColor: COLORS.dash,
  textStyle: { color: COLORS.text, fontFamily: FONT, fontSize: 12 },
  confine: true,
});
