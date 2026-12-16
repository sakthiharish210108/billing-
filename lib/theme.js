export const DEFAULT_THEME = {
  presetName: 'Classic Glory (Light + Indigo + Teal)',
  primary60: '#F8FAFC',
  secondary30: '#1E1B4B',
  accent10: '#14B8A6',
};

export const THEME_PRESETS = [
  {
    id: 'classic-glory',
    presetName: 'Classic Glory (Light + Indigo + Teal)',
    primary60: '#F8FAFC',
    secondary30: '#1E1B4B',
    accent10: '#14B8A6',
    tag: 'Default',
  },
  {
    id: 'black-blue-green',
    presetName: 'Midnight Tech (Black + Blue + Green)',
    primary60: '#0F172A',
    secondary30: '#1D4ED8',
    accent10: '#10B981',
    tag: '2+1 Dark',
  },
  {
    id: 'navy-cream-coral',
    presetName: 'Coastal Executive (Navy + Cream + Coral)',
    primary60: '#0F2547',
    secondary30: '#FAF6EE',
    accent10: '#FF6B6B',
    tag: '2+1 Contrast',
  },
  {
    id: 'forest-beige-purple',
    presetName: 'Botanical Studio (Forest + Beige + Electric Purple)',
    primary60: '#143628',
    secondary30: '#EFE6D5',
    accent10: '#8B5CF6',
    tag: '2+1 Bold',
  },
  {
    id: 'cream-charcoal-gold',
    presetName: 'Ivory Sanctuary (Cream + Charcoal + Gold)',
    primary60: '#FBF8F1',
    secondary30: '#1E293B',
    accent10: '#D97706',
    tag: '2+1 Warm',
  },
];

export const COLOR_SWATCHES = [
  { name: 'Black', hex: '#0F172A' },
  { name: 'Charcoal', hex: '#1E293B' },
  { name: 'Soft Slate', hex: '#F8FAFC' },
  { name: 'Cream', hex: '#FAF6EE' },
  { name: 'Beige', hex: '#EFE6D5' },
  { name: 'Navy Blue', hex: '#0F2547' },
  { name: 'Deep Indigo', hex: '#1E1B4B' },
  { name: 'Royal Blue', hex: '#1D4ED8' },
  { name: 'Sky Blue', hex: '#0284C7' },
  { name: 'Forest Green', hex: '#143628' },
  { name: 'Emerald Green', hex: '#10B981' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Coral', hex: '#FF6B6B' },
  { name: 'Crimson', hex: '#E11D48' },
  { name: 'Amber Gold', hex: '#D97706' },
  { name: 'Electric Purple', hex: '#8B5CF6' },
];

export function isValidHexColor(hex) {
  return typeof hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(hex.trim());
}

/**
 * Computes WCAG relative luminance to pick crisp light or dark foreground text.
 */
export function isDarkColor(hex) {
  if (!isValidHexColor(hex)) return false;
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const toLinear = (c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance < 0.42;
}

export function getContrastText(hex) {
  return isDarkColor(hex) ? '#F8FAFC' : '#0F172A';
}

export function getMutedText(hex) {
  return isDarkColor(hex) ? '#CBD5E1' : '#64748B';
}

export function applyThemeCssVars(theme) {
  if (typeof document === 'undefined') return;
  const p60 = isValidHexColor(theme?.primary60)
    ? theme.primary60
    : DEFAULT_THEME.primary60;
  const s30 = isValidHexColor(theme?.secondary30)
    ? theme.secondary30
    : DEFAULT_THEME.secondary30;
  const a10 = isValidHexColor(theme?.accent10)
    ? theme.accent10
    : DEFAULT_THEME.accent10;

  const root = document.documentElement;
  root.style.setProperty('--gb-60', p60);
  root.style.setProperty('--gb-60-text', getContrastText(p60));
  root.style.setProperty('--gb-60-muted', getMutedText(p60));
  root.style.setProperty('--gb-60-is-dark', isDarkColor(p60) ? '1' : '0');

  root.style.setProperty('--gb-30', s30);
  root.style.setProperty('--gb-30-text', getContrastText(s30));
  root.style.setProperty('--gb-30-muted', getMutedText(s30));
  root.style.setProperty(
    '--gb-30-hover',
    isDarkColor(s30) ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'
  );
  root.style.setProperty(
    '--gb-30-border',
    isDarkColor(s30) ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)'
  );

  root.style.setProperty('--gb-10', a10);
  root.style.setProperty('--gb-10-text', getContrastText(a10));
}
