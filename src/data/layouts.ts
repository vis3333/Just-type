import { CustomLayout, KeyDef, KeyRow } from '../types/keyboard';

function charKey(id: string, label: string, secondary?: string, width = 1): KeyDef {
  return { id, label, value: label, secondary, width, action: 'char', kind: 'normal' };
}

function makeCharRow(prefix: string, chars: string[], hints?: Record<string, string>): KeyRow {
  return chars.map((ch, idx) =>
    charKey(`${prefix}-${idx}-${ch}`, ch, hints?.[ch.toLowerCase()], 1)
  );
}

const DEFAULT_HINTS: Record<string, string> = {
  q: '1', w: '2', e: '3', r: '4', t: '5', y: '6', u: '7', i: '8', o: '9', p: '0',
  a: '@', s: '#', d: '₹', f: '_', g: '&', h: '-', j: '+', k: '(', l: ')',
  z: '*', x: '"', c: "'", v: ':', b: ';', n: '!', m: '?',
};

export const BUILT_IN_LAYOUTS: CustomLayout[] = [
  {
    id: 'samsung-one-ui',
    name: 'Samsung One UI',
    base: 'samsung',
    isBuiltIn: true,
    description: 'Balanced spacing with dedicated comma, globe, period, and tall keycaps.',
    rows: [
      makeCharRow('s1', ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], DEFAULT_HINTS),
      makeCharRow('s2', ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], DEFAULT_HINTS),
      [
        { id: 's-shift', label: '⇧', width: 1.5, action: 'shift', kind: 'special' },
        ...makeCharRow('s3', ['z', 'x', 'c', 'v', 'b', 'n', 'm'], DEFAULT_HINTS),
        { id: 's-bs', label: '⌫', width: 1.5, action: 'backspace', kind: 'special' },
      ],
      [
        { id: 's-sym', label: '!#1', width: 1.35, action: 'symbols', kind: 'special' },
        { id: 's-emoji', label: '☺', width: 1, action: 'emoji', kind: 'special' },
        { id: 's-comma', label: ',', value: ',', secondary: '₹', width: 0.9, action: 'char', kind: 'special' },
        { id: 's-space', label: 'Space', value: ' ', width: 4.1, action: 'space', kind: 'normal' },
        { id: 's-dot', label: '.', value: '.', secondary: '!', width: 0.9, action: 'char', kind: 'special' },
        { id: 's-enter', label: '↵', width: 1.75, action: 'enter', kind: 'accent' },
      ],
    ],
  },
  {
    id: 'gboard-classic',
    name: 'Gboard Classic',
    base: 'gboard',
    isBuiltIn: true,
    description: 'Fast thumb-reach QWERTY with quick language globe and glide-ready margins.',
    rows: [
      makeCharRow('g1', ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], DEFAULT_HINTS),
      makeCharRow('g2', ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], DEFAULT_HINTS),
      [
        { id: 'g-shift', label: '⇧', width: 1.5, action: 'shift', kind: 'special' },
        ...makeCharRow('g3', ['z', 'x', 'c', 'v', 'b', 'n', 'm'], DEFAULT_HINTS),
        { id: 'g-bs', label: '⌫', width: 1.5, action: 'backspace', kind: 'special' },
      ],
      [
        { id: 'g-sym', label: '?123', width: 1.45, action: 'symbols', kind: 'special' },
        { id: 'g-comma', label: ',', value: ',', width: 0.9, action: 'char', kind: 'special' },
        { id: 'g-globe', label: 'Globe', width: 1, action: 'globe', kind: 'special' },
        { id: 'g-space', label: 'Space', value: ' ', width: 4.15, action: 'space', kind: 'normal' },
        { id: 'g-dot', label: '.', value: '.', secondary: ',', width: 0.9, action: 'char', kind: 'special' },
        { id: 'g-enter', label: '↵', width: 1.6, action: 'enter', kind: 'accent' },
      ],
    ],
  },
  {
    id: 'kyng-pro-india',
    name: 'KYNG Pro India',
    base: 'kyng',
    isBuiltIn: true,
    description: 'Power-user row with ₹ currency, quick slash, @, and .com shortcut keys.',
    rows: [
      makeCharRow('k1', ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], DEFAULT_HINTS),
      makeCharRow('k2', ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], DEFAULT_HINTS),
      [
        { id: 'k-shift', label: '⇧', width: 1.45, action: 'shift', kind: 'special' },
        ...makeCharRow('k3', ['z', 'x', 'c', 'v', 'b', 'n', 'm'], DEFAULT_HINTS),
        { id: 'k-bs', label: '⌫', width: 1.55, action: 'backspace', kind: 'special' },
      ],
      [
        { id: 'k-sym', label: '?123', width: 1.2, action: 'symbols', kind: 'special' },
        { id: 'k-rs', label: '₹', value: '₹', secondary: '$', width: 0.85, action: 'char', kind: 'special' },
        { id: 'k-at', label: '@', value: '@', secondary: '#', width: 0.85, action: 'char', kind: 'special' },
        { id: 'k-space', label: 'Space', value: ' ', width: 3.7, action: 'space', kind: 'normal' },
        { id: 'k-dot', label: '.', value: '.', secondary: '?', width: 0.8, action: 'char', kind: 'special' },
        { id: 'k-com', label: '.com', value: '.com', secondary: '.in', width: 1.15, action: 'char', kind: 'special' },
        { id: 'k-enter', label: '↵', width: 1.45, action: 'enter', kind: 'accent' },
      ],
    ],
  },
  {
    id: 'kyng-developer',
    name: 'Developer Compact',
    base: 'kyng',
    isBuiltIn: true,
    description: 'Includes Tab, brackets, arrows, and fast punctuation for coding on the go.',
    rows: [
      [
        { id: 'd-tab', label: 'Tab', value: '  ', width: 1.15, action: 'tab', kind: 'special' },
        charKey('d-ob', '{', '['),
        charKey('d-cb', '}', ']'),
        charKey('d-op', '(', '<'),
        charKey('d-cp', ')', '>'),
        charKey('d-eq', '=', '==='),
        charKey('d-us', '_', '-'),
        charKey('d-sl', '/', '\\'),
        charKey('d-semi', ';', ':'),
        { id: 'd-clear', label: 'Clr', width: 1.1, action: 'clear', kind: 'special' },
      ],
      makeCharRow('d1', ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], DEFAULT_HINTS),
      makeCharRow('d2', ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], DEFAULT_HINTS),
      [
        { id: 'd-shift', label: '⇧', width: 1.45, action: 'shift', kind: 'special' },
        ...makeCharRow('d3', ['z', 'x', 'c', 'v', 'b', 'n', 'm'], DEFAULT_HINTS),
        { id: 'd-bs', label: '⌫', width: 1.55, action: 'backspace', kind: 'special' },
      ],
      [
        { id: 'd-sym', label: '?123', width: 1.25, action: 'symbols', kind: 'special' },
        { id: 'd-left', label: '←', width: 0.9, action: 'left', kind: 'special' },
        { id: 'd-space', label: 'Space', value: ' ', width: 4.3, action: 'space', kind: 'normal' },
        { id: 'd-right', label: '→', width: 0.9, action: 'right', kind: 'special' },
        { id: 'd-dot', label: '.', value: '.', secondary: ',', width: 0.9, action: 'char', kind: 'special' },
        { id: 'd-enter', label: '↵', width: 1.75, action: 'enter', kind: 'accent' },
      ],
    ],
  },
  {
    id: 'colemak-layout',
    name: 'Colemak Ergonomic',
    base: 'custom',
    isBuiltIn: true,
    description: 'High-efficiency English layout minimizing finger travel across the home row.',
    rows: [
      makeCharRow('c1', ['q', 'w', 'f', 'p', 'g', 'j', 'l', 'u', 'y', ';'], DEFAULT_HINTS),
      makeCharRow('c2', ['a', 'r', 's', 't', 'd', 'h', 'n', 'e', 'i', 'o'], DEFAULT_HINTS),
      [
        { id: 'c-shift', label: '⇧', width: 1.5, action: 'shift', kind: 'special' },
        ...makeCharRow('c3', ['z', 'x', 'c', 'v', 'b', 'k', 'm'], DEFAULT_HINTS),
        { id: 'c-bs', label: '⌫', width: 1.5, action: 'backspace', kind: 'special' },
      ],
      [
        { id: 'c-sym', label: '?123', width: 1.4, action: 'symbols', kind: 'special' },
        { id: 'c-comma', label: ',', value: ',', width: 0.9, action: 'char', kind: 'special' },
        { id: 'c-space', label: 'Space', value: ' ', width: 4.9, action: 'space', kind: 'normal' },
        { id: 'c-dot', label: '.', value: '.', secondary: '!', width: 0.9, action: 'char', kind: 'special' },
        { id: 'c-enter', label: '↵', width: 1.9, action: 'enter', kind: 'accent' },
      ],
    ],
  },
  {
    id: 'dvorak-layout',
    name: 'Dvorak Classic',
    base: 'custom',
    isBuiltIn: true,
    description: 'Vowel cluster on the left home row for alternating-hand typing rhythm.',
    rows: [
      makeCharRow('v1', ["'", ',', '.', 'p', 'y', 'f', 'g', 'c', 'r', 'l']),
      makeCharRow('v2', ['a', 'o', 'e', 'u', 'i', 'd', 'h', 't', 'n', 's']),
      [
        { id: 'v-shift', label: '⇧', width: 1.35, action: 'shift', kind: 'special' },
        ...makeCharRow('v3', [';', 'q', 'j', 'k', 'x', 'b', 'm', 'w']),
        { id: 'v-bs', label: '⌫', width: 1.35, action: 'backspace', kind: 'special' },
      ],
      [
        { id: 'v-sym', label: '?123', width: 1.35, action: 'symbols', kind: 'special' },
        charKey('v-v', 'v'),
        charKey('v-z', 'z'),
        { id: 'v-space', label: 'Space', value: ' ', width: 4.3, action: 'space', kind: 'normal' },
        { id: 'v-dot', label: '.', value: '.', secondary: '?', width: 0.9, action: 'char', kind: 'special' },
        { id: 'v-enter', label: '↵', width: 1.65, action: 'enter', kind: 'accent' },
      ],
    ],
  },
  {
    id: 'azerty-layout',
    name: 'AZERTY European',
    base: 'custom',
    isBuiltIn: true,
    description: 'Classic French & Belgian AZERTY key order with quick accents and punctuation.',
    rows: [
      makeCharRow('az1', ['a', 'z', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], DEFAULT_HINTS),
      makeCharRow('az2', ['q', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm'], DEFAULT_HINTS),
      [
        { id: 'az-shift', label: '⇧', width: 1.4, action: 'shift', kind: 'special' },
        ...makeCharRow('az3', ['w', 'x', 'c', 'v', 'b', 'n', 'é'], DEFAULT_HINTS),
        { id: 'az-bs', label: '⌫', width: 1.5, action: 'backspace', kind: 'special' },
      ],
      [
        { id: 'az-sym', label: '?123', width: 1.4, action: 'symbols', kind: 'special' },
        { id: 'az-comma', label: ',', value: ',', width: 0.9, action: 'char', kind: 'special' },
        { id: 'az-globe', label: 'Globe', width: 1, action: 'globe', kind: 'special' },
        { id: 'az-space', label: 'Space', value: ' ', width: 4.1, action: 'space', kind: 'normal' },
        { id: 'az-dot', label: '.', value: '.', secondary: '!', width: 0.9, action: 'char', kind: 'special' },
        { id: 'az-enter', label: '↵', width: 1.7, action: 'enter', kind: 'accent' },
      ],
    ],
  },
  {
    id: 'qwertz-layout',
    name: 'QWERTZ Central EU',
    base: 'custom',
    isBuiltIn: true,
    description: 'German & Central European QWERTZ layout with Y/Z swapped and quick umlaut access.',
    rows: [
      makeCharRow('qz1', ['q', 'w', 'e', 'r', 't', 'z', 'u', 'i', 'o', 'p'], DEFAULT_HINTS),
      makeCharRow('qz2', ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö'], DEFAULT_HINTS),
      [
        { id: 'qz-shift', label: '⇧', width: 1.45, action: 'shift', kind: 'special' },
        ...makeCharRow('qz3', ['y', 'x', 'c', 'v', 'b', 'n', 'm'], DEFAULT_HINTS),
        { id: 'qz-bs', label: '⌫', width: 1.55, action: 'backspace', kind: 'special' },
      ],
      [
        { id: 'qz-sym', label: '?123', width: 1.4, action: 'symbols', kind: 'special' },
        { id: 'qz-comma', label: ',', value: ',', width: 0.9, action: 'char', kind: 'special' },
        { id: 'qz-globe', label: 'Globe', width: 1, action: 'globe', kind: 'special' },
        { id: 'qz-space', label: 'Space', value: ' ', width: 4.1, action: 'space', kind: 'normal' },
        { id: 'qz-dot', label: '.', value: '.', secondary: '?', width: 0.9, action: 'char', kind: 'special' },
        { id: 'qz-enter', label: '↵', width: 1.7, action: 'enter', kind: 'accent' },
      ],
    ],
  },
];

export function cloneLayoutForEditing(source: CustomLayout, newName?: string): CustomLayout {
  const ts = Date.now();
  return {
    id: `layout-${ts}`,
    name: newName ?? `${source.name} Custom`,
    base: 'custom',
    isBuiltIn: false,
    description: 'Custom layout created in Just Type Studio.',
    rows: source.rows.map((row, rIdx) =>
      row.map((key, kIdx) => ({
        ...key,
        id: `ck-${ts}-${rIdx}-${kIdx}`,
      }))
    ),
  };
}
