import { FontStyleId } from '../types/keyboard';

export interface FontStyleDef {
  id: FontStyleId;
  name: string;
  sample: string;
}

export const FONT_STYLES: FontStyleDef[] = [
  { id: 'normal', name: 'Normal', sample: 'Just Type' },
  { id: 'bold', name: 'Bold', sample: '𝐉𝐮𝐬𝐭 𝐓𝐲𝐩𝐞' },
  { id: 'italic', name: 'Italic', sample: '𝐽𝑢𝑠𝑡 𝑇𝑦𝑝𝑒' },
  { id: 'boldItalic', name: 'Bold Italic', sample: '𝑱𝒖𝒔𝒕 𝑻𝒚𝒑𝒆' },
  { id: 'sansBold', name: 'Sans Bold', sample: '𝗝𝘂𝘀𝘁 𝗧𝘆𝗽𝗲' },
  { id: 'script', name: 'Script', sample: '𝒥𝓊𝓈𝓉 𝒯𝓎𝓅𝑒' },
  { id: 'doubleStruck', name: 'Outline', sample: '𝕁𝕦𝕤𝕥 𝕋𝕪𝕡𝕖' },
  { id: 'mono', name: 'Monospace', sample: '𝙹𝚞𝚜𝚝 𝚃𝚢𝚙𝚎' },
  { id: 'smallCaps', name: 'Small Caps', sample: 'ᴊᴜsᴛ ᴛʏᴘᴇ' },
];

const SMALL_CAPS_MAP: Record<string, string> = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ғ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ',
  k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 's', t: 'ᴛ',
  u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
};

const SCRIPT_EXCEPTIONS_UPPER: Record<number, string> = {
  66: 'ℬ', 69: 'ℰ', 70: 'ℱ', 72: 'ℋ', 73: 'ℐ', 76: 'ℒ', 77: 'ℳ', 82: 'ℛ',
};
const SCRIPT_EXCEPTIONS_LOWER: Record<number, string> = {
  101: 'ℯ', 103: 'ℊ', 111: 'ℴ',
};
const DS_EXCEPTIONS_UPPER: Record<number, string> = {
  67: 'ℂ', 72: 'ℍ', 78: 'ℕ', 80: 'ℙ', 81: 'ℚ', 82: 'ℝ', 90: 'ℤ',
};

export function stylizeText(input: string, style: FontStyleId): string {
  if (style === 'normal') return input;

  return Array.from(input)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      const isUpper = code >= 65 && code <= 90;
      const isLower = code >= 97 && code <= 122;
      const isDigit = code >= 48 && code <= 57;

      if (style === 'smallCaps') {
        const lower = ch.toLowerCase();
        return SMALL_CAPS_MAP[lower] ?? ch;
      }

      if (style === 'bold') {
        if (isUpper) return String.fromCodePoint(0x1d400 + (code - 65));
        if (isLower) return String.fromCodePoint(0x1d41a + (code - 97));
        if (isDigit) return String.fromCodePoint(0x1d7ce + (code - 48));
      } else if (style === 'italic') {
        if (isUpper) return String.fromCodePoint(0x1d434 + (code - 65));
        if (isLower) return ch === 'h' ? 'ℎ' : String.fromCodePoint(0x1d44e + (code - 97));
      } else if (style === 'boldItalic') {
        if (isUpper) return String.fromCodePoint(0x1d468 + (code - 65));
        if (isLower) return String.fromCodePoint(0x1d482 + (code - 97));
      } else if (style === 'sansBold') {
        if (isUpper) return String.fromCodePoint(0x1d5d4 + (code - 65));
        if (isLower) return String.fromCodePoint(0x1d5ee + (code - 97));
        if (isDigit) return String.fromCodePoint(0x1d7ec + (code - 48));
      } else if (style === 'script') {
        if (isUpper) return SCRIPT_EXCEPTIONS_UPPER[code] ?? String.fromCodePoint(0x1d49c + (code - 65));
        if (isLower) return SCRIPT_EXCEPTIONS_LOWER[code] ?? String.fromCodePoint(0x1d4b6 + (code - 97));
      } else if (style === 'doubleStruck') {
        if (isUpper) return DS_EXCEPTIONS_UPPER[code] ?? String.fromCodePoint(0x1d538 + (code - 65));
        if (isLower) return String.fromCodePoint(0x1d552 + (code - 97));
        if (isDigit) return String.fromCodePoint(0x1d7d8 + (code - 48));
      } else if (style === 'mono') {
        if (isUpper) return String.fromCodePoint(0x1d670 + (code - 65));
        if (isLower) return String.fromCodePoint(0x1d68a + (code - 97));
        if (isDigit) return String.fromCodePoint(0x1d7f6 + (code - 48));
      }
      return ch;
    })
    .join('');
}

export const EMOJI_CATEGORIES: { id: string; label: string; items: string[] }[] = [
  {
    id: 'smileys',
    label: 'Smileys',
    items: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😉', '😊', '😇',
      '🥰', '😍', '🤩', '😘', '😋', '😜', '🤪', '😎', '🤓', '🧐', '🤔', '🤫',
      '🫡', '🤝', '🙏', '👏', '👍', '👎', '✌️', '🤞', '🫶', '❤️', '🔥', '✨',
    ],
  },
  {
    id: 'india',
    label: 'Bharat',
    items: [
      '🇮🇳', '🙏', '🪔', '🕉️', '🪷', '🎉', '🎊', '🏏', '🏆', '☕', '🍛', '🥘',
      '🛺', '🚂', '🏔️', '🦚', '🐅', '🐘', '🌺', '🎶', '🪘', '🚀', '🛕', '🌅',
    ],
  },
  {
    id: 'symbols',
    label: 'Symbols',
    items: [
      '₹', '$', '€', '£', '¥', '©', '®', '™', '°', '±', '×', '÷',
      '≠', '≈', '≤', '≥', '∞', '√', 'π', '∑', '→', '←', '↑', '↓',
      '✓', '✕', '★', '☆', '◆', '◇', '•', '…', '—', '«', '»', '§',
    ],
  },
  {
    id: 'kaomoji',
    label: 'Kaomoji',
    items: [
      '(^_^)', '(>_<)', '¯\\_(ツ)_/¯', '(づ｡◕‿‿◕｡)づ', '(╯°□°）╯︵ ┻━┻',
      '( •_•)>⌐■-■', '(⌐■_■)', '(*^_^*)', '(T_T)', '(o_O)', '♪(^∇^*)', '＼(^o^)／',
    ],
  },
];
