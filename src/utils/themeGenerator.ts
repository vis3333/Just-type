import { KeyboardTheme } from '../types/keyboard';

export type KeyStyleId =
  | 'rounded'
  | 'flat'
  | 'pill'
  | 'outlined'
  | 'tactile'
  | 'sharp'
  | 'borderless'
  | 'glass';

export type RemixMood =
  | 'surprise'
  | 'dark'
  | 'light'
  | 'amoled'
  | 'pastel'
  | 'warm'
  | 'cool'
  | 'vibrant';

export interface KeyStylePreset {
  id: KeyStyleId;
  label: string;
  description: string;
  apply: (theme: KeyboardTheme) => Partial<KeyboardTheme>;
}

export const KEY_STYLE_PRESETS: KeyStylePreset[] = [
  {
    id: 'rounded',
    label: 'Rounded',
    description: 'Balanced curves with soft shadow',
    apply: () => ({ keyRadius: 10, keyGap: 5, keyElevation: 1, borderWidth: 1, keyOpacity: 1 }),
  },
  {
    id: 'flat',
    label: 'Flat',
    description: 'Zero shadow, clean modern matte',
    apply: () => ({ keyRadius: 8, keyGap: 5, keyElevation: 0, borderWidth: 0, keyOpacity: 1 }),
  },
  {
    id: 'pill',
    label: 'Pill',
    description: 'Ultra-round friendly keycaps',
    apply: () => ({ keyRadius: 20, keyGap: 5, keyElevation: 1, borderWidth: 0, keyOpacity: 1 }),
  },
  {
    id: 'outlined',
    label: 'Outlined',
    description: 'Crisp bordered frame, flat depth',
    apply: (t) => ({
      keyRadius: 9,
      keyGap: 5,
      keyElevation: 0,
      borderWidth: 1.5,
      borderColor: t.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.24)',
      keyOpacity: 1,
    }),
  },
  {
    id: 'tactile',
    label: '3D Keycap',
    description: 'Raised mechanical desk feel',
    apply: (t) => ({
      keyRadius: 7,
      keyGap: 6,
      keyElevation: 3,
      borderWidth: 1,
      borderColor: t.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.2)',
      keyOpacity: 1,
    }),
  },
  {
    id: 'sharp',
    label: 'Sharp',
    description: 'Architectural 2px corners',
    apply: () => ({ keyRadius: 2, keyGap: 4, keyElevation: 0, borderWidth: 1, keyOpacity: 1 }),
  },
  {
    id: 'borderless',
    label: 'Seamless',
    description: 'Tight spacing, zero outlines',
    apply: () => ({ keyRadius: 4, keyGap: 1.5, keyElevation: 0, borderWidth: 0, keyOpacity: 1 }),
  },
  {
    id: 'glass',
    label: 'Frosted',
    description: 'Translucent layered glass keys',
    apply: (t) => ({
      keyRadius: 11,
      keyGap: 5,
      keyElevation: 1,
      borderWidth: 1,
      borderColor: t.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.65)',
      keyOpacity: 0.86,
    }),
  },
];

export const COLOR_SWATCH_GRID: string[] = [
  // Neutrals & Surfaces
  '#000000', '#0F172A', '#1E293B', '#334155', '#64748B', '#CBD5E1', '#E2E8F0', '#FFFFFF',
  // Cool Blues & Teals
  '#0B192C', '#1D4ED8', '#2563EB', '#38BDF8', '#0F766E', '#14B8A6', '#06B6D4', '#7AA2F7',
  // Greens & Limes
  '#064E3B', '#15803D', '#10B981', '#84CC16', '#A3E635', '#ECFCCB', '#D1FAE5', '#0D261D',
  // Warm Ambers, Reds & Pinks
  '#7C2D12', '#EA580C', '#F59E0B', '#D4AF37', '#DC2626', '#E11D48', '#EC4899', '#BE185D',
  // Violets & Soft Tints
  '#1E1B4B', '#4F46E5', '#7C3AED', '#A855F7', '#CBA6F7', '#F5E2E8', '#F8FAFC', '#FDF6E3',
];

export const GRADIENT_PRESETS: { id: string; label: string; value: string; isDark: boolean }[] = [
  { id: 'slate-mist', label: 'Slate Mist', value: 'linear-gradient(160deg, #e2e8f0 0%, #cbd5e1 100%)', isDark: false },
  { id: 'midnight-vault', label: 'Midnight', value: 'linear-gradient(160deg, #0b1120 0%, #172554 100%)', isDark: true },
  { id: 'obsidian-carbon', label: 'Carbon', value: 'linear-gradient(180deg, #09090b 0%, #18181b 100%)', isDark: true },
  { id: 'arctic-glass', label: 'Arctic', value: 'linear-gradient(160deg, #e0f2fe 0%, #f1f5f9 60%, #e2e8f0 100%)', isDark: false },
  { id: 'deep-forest', label: 'Forest', value: 'linear-gradient(145deg, #052e16 0%, #134e4a 100%)', isDark: true },
  { id: 'sunset-plum', label: 'Dusk', value: 'linear-gradient(135deg, #271b2d 0%, #4b2337 55%, #7c3b2f 100%)', isDark: true },
  { id: 'rose-silk', label: 'Rose Silk', value: 'linear-gradient(160deg, #fff1f2 0%, #fce7f3 60%, #f5d0fe 100%)', isDark: false },
  { id: 'royal-indigo', label: 'Indigo', value: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #0f172a 100%)', isDark: true },
  { id: 'sandstone', label: 'Sandstone', value: 'linear-gradient(180deg, #f5efe6 0%, #e4d5c3 100%)', isDark: false },
  { id: 'tokyo-dusk', label: 'Tokyo', value: 'linear-gradient(160deg, #1a1b26 0%, #24283b 100%)', isDark: true },
  { id: 'mocha-cream', label: 'Mocha', value: 'linear-gradient(180deg, #1e1e2e 0%, #11111b 100%)', isDark: true },
  { id: 'sage-breeze', label: 'Sage', value: 'linear-gradient(160deg, #ecfdf5 0%, #d1fae5 100%)', isDark: false },
];

export const REMIX_MOODS: { id: RemixMood; label: string }[] = [
  { id: 'surprise', label: 'Surprise' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'amoled', label: 'AMOLED' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'warm', label: 'Warm' },
  { id: 'cool', label: 'Cool' },
  { id: 'vibrant', label: 'Vibrant' },
];

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function parseHex(input: string): [number, number, number] | null {
  const clean = input.trim();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(clean);
  if (!match) return null;
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(colorA: string, colorB: string): number {
  const l1 = relativeLuminance(colorA);
  const l2 = relativeLuminance(colorB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function isDarkHex(color: string): boolean {
  if (!color.trim().startsWith('#')) return false;
  return relativeLuminance(color) < 0.36;
}

export function pickReadableText(bgHex: string): string {
  return relativeLuminance(bgHex) < 0.38 ? '#F8FAFC' : '#0F172A';
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return `rgba(15, 23, 42, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

export function extractPickerHex(value: string, fallback = '#2563EB'): string {
  return parseHex(value) ? value : fallback;
}

const ADJECTIVES = [
  'Velvet', 'Arctic', 'Ember', 'Lunar', 'Solar', 'Coastal', 'Nordic', 'Saffron',
  'Mist', 'Alpine', 'Cedar', 'Graphite', 'Silk', 'Aero', 'Prism', 'Breeze',
];

const NOUNS = [
  'Slate', 'Mint', 'Indigo', 'Quartz', 'Carbon', 'Sage', 'Dusk', 'Jade',
  'Cobalt', 'Frost', 'Copper', 'Pearl', 'Moss', 'Iris', 'Onyx', 'Sand',
];

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function generateRemixTheme(
  current: KeyboardTheme,
  mood: RemixMood = 'surprise',
  options?: { keepGeometry?: boolean }
): KeyboardTheme {
  const resolvedMood: Exclude<RemixMood, 'surprise'> =
    mood === 'surprise'
      ? pick(['dark', 'light', 'amoled', 'pastel', 'warm', 'cool', 'vibrant'] as const)
      : mood;

  let baseHue = Math.floor(Math.random() * 360);
  if (resolvedMood === 'warm') baseHue = [8, 22, 34, 42, 342, 355][Math.floor(Math.random() * 6)];
  if (resolvedMood === 'cool') baseHue = [175, 192, 208, 222, 240, 262][Math.floor(Math.random() * 6)];

  const accentShift = pick([0, 28, -32, 145, 210]);
  const accentHue = (baseHue + accentShift + 360) % 360;

  let isDark = true;
  let background = '';
  let toolbarBg = '';
  let keyBg = '';
  let keyPressedBg = '';
  let keyText = '';
  let keySecondaryText = '';
  let specialKeyBg = '';
  let specialKeyText = '';
  let accentBg = '';
  let accentText = '';
  let borderColor = '';
  let gestureColor = '';
  let keyOpacity = 1;

  if (resolvedMood === 'amoled') {
    isDark = true;
    background = '#000000';
    toolbarBg = hslToHex(baseHue, 16, 4);
    keyBg = hslToHex(baseHue, 18, 9);
    keyPressedBg = hslToHex(accentHue, 42, 20);
    keyText = hslToHex(accentHue, 30, 94);
    keySecondaryText = hslToHex(accentHue, 70, 68);
    specialKeyBg = hslToHex(baseHue, 18, 6);
    specialKeyText = hslToHex(accentHue, 40, 80);
    accentBg = hslToHex(accentHue, 82, 58);
    accentText = pickReadableText(accentBg);
    borderColor = hexToRgba(accentBg, 0.3);
    gestureColor = accentBg;
  } else if (resolvedMood === 'light') {
    isDark = false;
    const bgA = hslToHex(baseHue, 24, 91);
    const bgB = hslToHex(baseHue, 22, 86);
    background = `linear-gradient(175deg, ${bgA} 0%, ${bgB} 100%)`;
    toolbarBg = hslToHex(baseHue, 26, 94);
    keyBg = '#FFFFFF';
    keyPressedBg = hslToHex(baseHue, 32, 82);
    keyText = hslToHex(baseHue, 34, 14);
    keySecondaryText = hslToHex(baseHue, 20, 44);
    specialKeyBg = hslToHex(baseHue, 24, 80);
    specialKeyText = hslToHex(baseHue, 32, 22);
    accentBg = hslToHex(accentHue, 76, 46);
    accentText = pickReadableText(accentBg);
    borderColor = hexToRgba(keyText, 0.09);
    gestureColor = accentBg;
  } else if (resolvedMood === 'pastel') {
    isDark = false;
    const bgA = hslToHex(baseHue, 48, 94);
    const bgB = hslToHex((baseHue + 24) % 360, 42, 90);
    background = `linear-gradient(160deg, ${bgA} 0%, ${bgB} 100%)`;
    toolbarBg = hslToHex(baseHue, 46, 96);
    keyBg = hslToHex(baseHue, 35, 99);
    keyPressedBg = hslToHex(accentHue, 48, 86);
    keyText = hslToHex(baseHue, 38, 20);
    keySecondaryText = hslToHex(accentHue, 40, 42);
    specialKeyBg = hslToHex(baseHue, 38, 86);
    specialKeyText = hslToHex(baseHue, 38, 26);
    accentBg = hslToHex(accentHue, 68, 56);
    accentText = pickReadableText(accentBg);
    borderColor = hexToRgba(accentBg, 0.16);
    gestureColor = accentBg;
  } else if (resolvedMood === 'vibrant') {
    isDark = Math.random() > 0.3;
    if (isDark) {
      const bgA = hslToHex(baseHue, 52, 11);
      const bgB = hslToHex(accentHue, 46, 17);
      background = `linear-gradient(145deg, ${bgA} 0%, ${bgB} 100%)`;
      toolbarBg = hslToHex(baseHue, 48, 9);
      keyBg = hslToHex(baseHue, 36, 19);
      keyPressedBg = hslToHex(accentHue, 52, 32);
      keyText = '#F8FAFC';
      keySecondaryText = hslToHex(accentHue, 82, 74);
      specialKeyBg = hslToHex(baseHue, 40, 14);
      specialKeyText = hslToHex(accentHue, 56, 86);
      accentBg = hslToHex(accentHue, 86, 56);
      accentText = pickReadableText(accentBg);
      borderColor = hexToRgba(accentBg, 0.24);
      gestureColor = accentBg;
    } else {
      const bgA = hslToHex(baseHue, 50, 92);
      const bgB = hslToHex(accentHue, 40, 88);
      background = `linear-gradient(145deg, ${bgA} 0%, ${bgB} 100%)`;
      toolbarBg = hslToHex(baseHue, 44, 95);
      keyBg = '#FFFFFF';
      keyPressedBg = hslToHex(accentHue, 56, 84);
      keyText = hslToHex(baseHue, 48, 13);
      keySecondaryText = hslToHex(accentHue, 62, 42);
      specialKeyBg = hslToHex(baseHue, 36, 82);
      specialKeyText = hslToHex(baseHue, 48, 18);
      accentBg = hslToHex(accentHue, 82, 48);
      accentText = pickReadableText(accentBg);
      borderColor = hexToRgba(accentBg, 0.16);
      gestureColor = accentBg;
    }
  } else {
    // dark / warm / cool
    isDark = resolvedMood === 'dark' ? true : Math.random() > 0.38;
    if (isDark) {
      const bgA = hslToHex(baseHue, 26, 11);
      const bgB = hslToHex((baseHue + 18) % 360, 28, 15);
      background = `linear-gradient(160deg, ${bgA} 0%, ${bgB} 100%)`;
      toolbarBg = hslToHex(baseHue, 24, 10);
      keyBg = hslToHex(baseHue, 22, 20);
      keyPressedBg = hslToHex(baseHue, 26, 30);
      keyText = '#F1F5F9';
      keySecondaryText = hslToHex(accentHue, 60, 72);
      specialKeyBg = hslToHex(baseHue, 22, 15);
      specialKeyText = hslToHex(baseHue, 18, 82);
      accentBg = hslToHex(accentHue, 74, 58);
      accentText = pickReadableText(accentBg);
      borderColor = hexToRgba('#FFFFFF', 0.1);
      gestureColor = accentBg;
    } else {
      const bgA = hslToHex(baseHue, 26, 92);
      const bgB = hslToHex((baseHue + 14) % 360, 22, 87);
      background = `linear-gradient(160deg, ${bgA} 0%, ${bgB} 100%)`;
      toolbarBg = hslToHex(baseHue, 28, 95);
      keyBg = '#FFFFFF';
      keyPressedBg = hslToHex(baseHue, 28, 83);
      keyText = hslToHex(baseHue, 32, 15);
      keySecondaryText = hslToHex(accentHue, 42, 42);
      specialKeyBg = hslToHex(baseHue, 24, 81);
      specialKeyText = hslToHex(baseHue, 30, 22);
      accentBg = hslToHex(accentHue, 70, 44);
      accentText = pickReadableText(accentBg);
      borderColor = hexToRgba(keyText, 0.1);
      gestureColor = accentBg;
    }
  }

  let keyRadius = current.keyRadius;
  let keyGap = current.keyGap;
  let keyElevation = current.keyElevation;
  let borderWidth = current.borderWidth;
  let fontFamily = current.fontFamily;

  if (!options?.keepGeometry) {
    const style = pick(KEY_STYLE_PRESETS);
    const partial = style.apply({
      ...current,
      isDark,
      background,
      keyBg,
      accentBg,
    });
    keyRadius = partial.keyRadius ?? keyRadius;
    keyGap = partial.keyGap ?? keyGap;
    keyElevation = partial.keyElevation ?? keyElevation;
    borderWidth = partial.borderWidth ?? borderWidth;
    if (partial.borderColor) borderColor = partial.borderColor;
    keyOpacity = partial.keyOpacity ?? 1;
    fontFamily = pick(['display', 'sans', 'mono'] as const);
  } else {
    keyOpacity = current.keyOpacity;
  }

  return {
    id: `remix-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: `${pick(ADJECTIVES)} ${pick(NOUNS)}`,
    family: 'custom',
    isDark,
    isBuiltIn: false,
    background,
    toolbarBg,
    keyBg,
    keyPressedBg,
    keyText,
    keySecondaryText,
    specialKeyBg,
    specialKeyText,
    accentBg,
    accentText,
    borderColor,
    borderWidth,
    keyRadius,
    keyGap,
    keyElevation,
    gestureColor,
    fontFamily,
    keyOpacity,
  };
}
