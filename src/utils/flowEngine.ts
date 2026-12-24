import { FlowTone } from '../types/keyboard';

export interface FlowCleanupOptions {
  removeFillers?: boolean;
  autoPunctuate?: boolean;
  fixSelfCorrections?: boolean;
  tone?: FlowTone;
  personalVocab?: string[];
}

export interface FlowCleanupResult {
  cleaned: string;
  fillersRemoved: number;
  correctionsApplied: number;
  wordsSaved: number;
}

export const FLOW_TONES: { id: FlowTone; label: string; hint: string }[] = [
  { id: 'natural', label: 'Natural', hint: 'Clean speech, stays like you' },
  { id: 'casual', label: 'Casual', hint: 'Relaxed chat phrasing' },
  { id: 'professional', label: 'Professional', hint: 'Polished emails & work' },
  { id: 'structured', label: 'Structured', hint: 'Lists turned into bullets' },
  { id: 'concise', label: 'Concise', hint: 'Short and direct' },
];

export const VOICE_LANGUAGES: { code: string; label: string }[] = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)' },
  { code: 'mr-IN', label: 'मराठी (Marathi)' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'bn-IN', label: 'বাংলা (Bengali)' },
  { code: 'gu-IN', label: 'ગુજરાતી (Gujarati)' },
  { code: 'es-ES', label: 'Español (Spanish)' },
  { code: 'fr-FR', label: 'Français (French)' },
  { code: 'de-DE', label: 'Deutsch (German)' },
  { code: 'ar-SA', label: 'العربية (Arabic)' },
  { code: 'ja-JP', label: '日本語 (Japanese)' },
  { code: 'zh-CN', label: '中文 (Chinese)' },
];

const LANG_TO_BCP47: Record<string, string> = {
  en: 'en-IN',
  hinglish: 'en-IN',
  hi: 'hi-IN',
  pa: 'pa-IN',
  mr: 'mr-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  ar: 'ar-SA',
};

export function resolveVoiceLocale(voiceLanguage: string, activeLanguage: string): string {
  if (voiceLanguage && voiceLanguage !== 'auto') return voiceLanguage;
  return LANG_TO_BCP47[activeLanguage] ?? 'en-IN';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const SPOKEN_PUNCTUATION: [RegExp, string][] = [
  [/\b(?:new paragraph|next paragraph)\b/gi, '\n\n'],
  [/\b(?:new line|next line|line break)\b/gi, '\n'],
  [/\b(?:question mark)\b/gi, '?'],
  [/\b(?:exclamation mark|exclamation point)\b/gi, '!'],
  [/\b(?:full stop|period)\b/gi, '.'],
  [/\b(?:comma)\b/gi, ','],
  [/\b(?:semicolon|semi colon)\b/gi, ';'],
  [/\b(?:colon)\b/gi, ':'],
  [/\b(?:open quote|start quote|end quote|close quote)\b/gi, '"'],
];

const MULTI_WORD_FILLERS = [
  /\b(?:you know what i mean|you know)\b/gi,
  /\b(?:sort of|kind of)\s+(?=\b(?:like|um|uh|a|the)\b)/gi,
  /\b(?:so like|and like)\b/gi,
];

const SINGLE_FILLER_RE = /(^|[\s,;:.!?])(?:um+|uh+|umm+|uhh+|erm+|hmm+|ah+)(?=$|[\s,;:.!?])/gi;
const HESITANT_LIKE_RE = /(^|[\s,])like,\s+/gi;
const BASICALLY_RE = /(^|[.!?]\s+)(?:basically|literally|actually)\s*,\s*/gi;
const STUTTER_RE = /\b([a-zA-Z]+)(?:\s+\1\b)+/gi;

const SELF_CORRECTION_PATTERNS: RegExp[] = [
  // "at 3, actually no, 4 PM" -> "at 4 PM"
  /(\b\S+)\s*,?\s*\b(?:actually no|wait no|sorry no|no wait|oh wait|scratch that|never mind|nevermind)\b\s*,?\s*/gi,
  // "Monday, wait, Tuesday" -> "Tuesday"
  /(\b[A-Za-z0-9:]+)\s*,\s*\b(?:wait|actually|sorry|i mean|rather)\b\s*,\s*/gi,
];

const PROFESSIONAL_REPLACEMENTS: [RegExp, string][] = [
  [/\bgonna\b/gi, 'going to'],
  [/\bwanna\b/gi, 'want to'],
  [/\bgotta\b/gi, 'need to'],
  [/\bkinda\b/gi, 'somewhat'],
  [/\bsorta\b/gi, 'somewhat'],
  [/\bcan't\b/gi, 'cannot'],
  [/\bdon't\b/gi, 'do not'],
  [/\bwon't\b/gi, 'will not'],
  [/\bisn't\b/gi, 'is not'],
  [/\baren't\b/gi, 'are not'],
  [/\bwasn't\b/gi, 'was not'],
  [/\bi'm\b/gi, 'I am'],
  [/\bi'll\b/gi, 'I will'],
  [/\bi've\b/gi, 'I have'],
  [/\bthx\b|\bthanks a lot\b/gi, 'thank you very much'],
  [/\bhey\b/gi, 'Hello'],
  [/\byeah\b|\byep\b/gi, 'yes'],
  [/\basap\b/gi, 'as soon as possible'],
  [/\bbtw\b/gi, 'additionally'],
  [/\bfyi\b/gi, 'for your reference'],
  [/\bpls\b|\bplz\b/gi, 'please'],
];

const CASUAL_REPLACEMENTS: [RegExp, string][] = [
  [/\bdo not\b/gi, "don't"],
  [/\bcannot\b/gi, "can't"],
  [/\bwill not\b/gi, "won't"],
  [/\bI am\b/g, "I'm"],
  [/\bI will\b/g, "I'll"],
  [/\bI have\b/g, "I've"],
  [/\bHello,\s*/i, 'Hey, '],
  [/\bthank you very much\b/gi, 'thanks a ton'],
];

const CONCISE_REPLACEMENTS: [RegExp, string][] = [
  [/\bin order to\b/gi, 'to'],
  [/\bat this point in time\b/gi, 'now'],
  [/\bdue to the fact that\b/gi, 'because'],
  [/\bin the event that\b/gi, 'if'],
  [/\bfor the purpose of\b/gi, 'for'],
  [/\bwith regard to\b/gi, 'about'],
  [/\bi just wanted to say that\b/gi, ''],
  [/\bi would like to let you know that\b/gi, ''],
  [/\bplease be advised that\b/gi, ''],
  [/\bmake sure to\b/gi, ''],
  [/\bvery very\b/gi, 'very'],
  [/\breally really\b/gi, 'really'],
  [/\bas a matter of fact,?\s*/gi, ''],
];

function applyPersonalVocabCase(text: string, vocab: string[]): string {
  if (!vocab || vocab.length === 0) return text;
  let out = text;
  // Longest phrases first so "Just Type" matches before "Just"
  const sorted = [...vocab]
    .map((v) => v.trim())
    .filter((v) => v.length >= 2)
    .sort((a, b) => b.length - a.length);

  for (const term of sorted) {
    const pattern = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(term)}(?![A-Za-z0-9])`, 'gi');
    out = out.replace(pattern, term);
  }
  return out;
}

function normalizeSpacingAndPunct(text: string): string {
  let out = text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,.;:!?])([A-Za-z])/g, '$1 $2')
    .replace(/,{2,}/g, ',')
    .replace(/\.{4,}/g, '...')
    .replace(/,\s*\./g, '.')
    .replace(/^\s*[,;:]+\s*/, '')
    .trim();

  // Standalone lowercase "i" pronoun
  out = out.replace(/(^|[\s([{"'])(i)(?=$|[\s.,!?;:)\]}'"])/g, '$1I');
  return out;
}

function smartCapitalize(text: string): string {
  if (!text) return '';
  return text.replace(/(^|[.!?]\s+|\n+|- )([a-z])/g, (_, prefix: string, ch: string) => prefix + ch.toUpperCase());
}

function maybeAutoPunctuate(text: string): string {
  if (!text) return '';
  const lines = text.split('\n').map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('- ')) return trimmed;
    if (/[.!?:"')\]]$/.test(trimmed)) return trimmed;
    const isQuestion = /^(who|what|where|when|why|how|is|are|was|were|do|does|did|can|could|would|should|will|have|has|kya|kaise)\b/i.test(trimmed)
      || /\b(right|isn't it|don't you think|correct|ok|okay)\s*$/i.test(trimmed);
    return trimmed + (isQuestion ? '?' : '.');
  });
  return lines.join('\n').trim();
}

export function applyTone(text: string, tone: FlowTone, autoPunctuate = true): string {
  let out = text.trim();
  if (!out) return '';

  if (tone === 'professional') {
    for (const [re, rep] of PROFESSIONAL_REPLACEMENTS) {
      out = out.replace(re, rep);
    }
    out = out.replace(/\s+/g, ' ').trim();
  } else if (tone === 'casual') {
    for (const [re, rep] of CASUAL_REPLACEMENTS) {
      out = out.replace(re, rep);
    }
  } else if (tone === 'concise') {
    for (const [re, rep] of CONCISE_REPLACEMENTS) {
      out = out.replace(re, rep);
    }
    out = out.replace(/\b(?:just|actually|simply|really)\s+/gi, (match, offset: number) => (offset === 0 ? '' : match));
  } else if (tone === 'structured') {
    // Split numbered cues or 3+ comma-separated clauses into bullet lines
    const markerSplit = out
      .replace(/\b(?:first|firstly|one)\s*[,:]?\s+/gi, '\n- ')
      .replace(/\b(?:second|secondly|two|third|thirdly|three|fourth|fourthly|four|then|next|also|additionally|finally|lastly)\s*[,:]?\s+/gi, '\n- ');
    if (markerSplit.includes('\n- ')) {
      const parts = markerSplit
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      out = parts
        .map((p, idx) => (p.startsWith('- ') ? p : idx === 0 && parts.length > 1 ? p : `- ${p}`))
        .join('\n');
    } else {
      const commaParts = out.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).map((p) => p.trim()).filter((p) => p.length > 2);
      if (commaParts.length >= 3) {
        out = commaParts.map((p) => `- ${p.replace(/\.$/, '')}`).join('\n');
      }
    }
  }

  out = normalizeSpacingAndPunct(out);
  out = smartCapitalize(out);
  if (autoPunctuate && tone !== 'casual') {
    out = maybeAutoPunctuate(out);
  }
  return out;
}

export function cleanupTranscript(raw: string, options: FlowCleanupOptions = {}): FlowCleanupResult {
  const {
    removeFillers = true,
    autoPunctuate = true,
    fixSelfCorrections = true,
    tone = 'natural',
    personalVocab = [],
  } = options;

  const originalWords = countWords(raw);
  let out = raw.trim();
  if (!out) {
    return { cleaned: '', fillersRemoved: 0, correctionsApplied: 0, wordsSaved: 0 };
  }

  let fillersRemoved = 0;
  let correctionsApplied = 0;

  // 1. Replace spoken punctuation commands first
  for (const [re, sym] of SPOKEN_PUNCTUATION) {
    out = out.replace(re, sym);
  }

  // 2. Resolve self-corrections (e.g. "at 3, actually no, 4 PM" -> "at 4 PM")
  if (fixSelfCorrections) {
    // Handle "scratch that" discarding the whole short clause before it
    if (/\b(?:scratch that|forget that)\b/i.test(out)) {
      const beforeCount = out.length;
      out = out.replace(/[^.!?\n]*\b(?:scratch that|forget that)\b\s*,?\s*/gi, '');
      if (out.length !== beforeCount) correctionsApplied++;
    }
    for (const re of SELF_CORRECTION_PATTERNS) {
      out = out.replace(re, () => {
        correctionsApplied++;
        return '';
      });
    }
  }

  // 3. Remove fillers & stutters
  if (removeFillers) {
    for (const re of MULTI_WORD_FILLERS) {
      out = out.replace(re, () => {
        fillersRemoved++;
        return ' ';
      });
    }
    out = out.replace(SINGLE_FILLER_RE, (_, lead: string) => {
      fillersRemoved++;
      return lead;
    });
    out = out.replace(HESITANT_LIKE_RE, (_, lead: string) => {
      fillersRemoved++;
      return lead;
    });
    out = out.replace(BASICALLY_RE, (_, lead: string) => {
      fillersRemoved++;
      return lead;
    });
    out = out.replace(STUTTER_RE, (_, word: string) => {
      fillersRemoved++;
      return word;
    });
  }

  // 4. Clean spacing, apply tone, normalize personal vocabulary casing
  out = normalizeSpacingAndPunct(out);
  out = applyTone(out, tone, autoPunctuate);
  out = applyPersonalVocabCase(out, personalVocab);
  out = smartCapitalize(out);
  // Re-apply personal vocab after smartCapitalize so terms like "iOS" stay exact
  out = applyPersonalVocabCase(out, personalVocab);

  const cleanedWords = countWords(out);
  return {
    cleaned: out,
    fillersRemoved,
    correctionsApplied,
    wordsSaved: Math.max(0, originalWords - cleanedWords),
  };
}

export function isProtectedVocabWord(word: string, personalVocab: string[]): boolean {
  const lower = word.trim().toLowerCase();
  if (!lower) return false;
  return personalVocab.some((v) => v.trim().toLowerCase() === lower);
}
