// =============================================================
// RYAR Clipping — Languages (captions + dubbing share ONE list)
// Almost all national languages of the world. Per product spec,
// Pakistan/India are represented ONLY by Urdu and Hindi (plus
// Roman Urdu / Roman Hindi) — regional languages such as Punjabi,
// Sindhi, Pashto, Tamil, Telugu are intentionally NOT included.
//
// Fields per language:
//   code    app code (ISO 639-1 mostly; 'roman-ur' / 'roman-hi')
//   label   display name        flag  flag emoji
//   whisper Whisper language name (speech-to-text)
//   m2m     translation code (M2M100 / Marian base code)
//   mms     ISO 639-3 code for a Xenova MMS TTS voice, or
//           'urd-local' for the bundled on-device Urdu voice, or null
//   kokoro  { voice, lang } for Kokoro TTS languages without MMS
//   roman   'ur' | 'hi' when captions are romanised script
// =============================================================

export const LANGUAGES = [
  { code: 'en', label: 'English',    flag: '🇬🇧', whisper: 'english',    m2m: 'en', mms: 'eng' },
  { code: 'ur', label: 'Urdu',       flag: '🇵🇰', whisper: 'urdu',       m2m: 'ur', mms: 'urd-local' },
  { code: 'hi', label: 'Hindi',      flag: '🇮🇳', whisper: 'hindi',      m2m: 'hi', mms: 'hin' },
  { code: 'roman-ur', label: 'Roman Urdu',  flag: '🇵🇰', whisper: 'urdu',  m2m: 'ur', mms: 'urd-local', roman: 'ur' },
  { code: 'roman-hi', label: 'Roman Hindi', flag: '🇮🇳', whisper: 'hindi', m2m: 'hi', mms: 'hin', roman: 'hi' },
  { code: 'ar', label: 'Arabic',     flag: '🇸🇦', whisper: 'arabic',     m2m: 'ar', mms: 'ara' },
  { code: 'fa', label: 'Persian',    flag: '🇮🇷', whisper: 'persian',    m2m: 'fa', mms: null },
  { code: 'tr', label: 'Turkish',    flag: '🇹🇷', whisper: 'turkish',    m2m: 'tr', mms: null },
  { code: 'ru', label: 'Russian',    flag: '🇷🇺', whisper: 'russian',    m2m: 'ru', mms: 'rus' },
  { code: 'zh', label: 'Chinese',    flag: '🇨🇳', whisper: 'chinese',    m2m: 'zh', mms: null, kokoro: { voice: 'zf_xiaobei', lang: 'z' } },
  { code: 'ja', label: 'Japanese',   flag: '🇯🇵', whisper: 'japanese',   m2m: 'ja', mms: null, kokoro: { voice: 'jf_alpha', lang: 'j' } },
  { code: 'ko', label: 'Korean',     flag: '🇰🇷', whisper: 'korean',     m2m: 'ko', mms: 'kor' },
  { code: 'es', label: 'Spanish',    flag: '🇪🇸', whisper: 'spanish',    m2m: 'es', mms: 'spa' },
  { code: 'fr', label: 'French',     flag: '🇫🇷', whisper: 'french',     m2m: 'fr', mms: 'fra' },
  { code: 'de', label: 'German',     flag: '🇩🇪', whisper: 'german',     m2m: 'de', mms: 'deu' },
  { code: 'pt', label: 'Portuguese', flag: '🇵🇹', whisper: 'portuguese', m2m: 'pt', mms: 'por' },
  { code: 'it', label: 'Italian',    flag: '🇮🇹', whisper: 'italian',    m2m: 'it', mms: null, kokoro: { voice: 'if_sara', lang: 'i' } },
  { code: 'id', label: 'Indonesian', flag: '🇮🇩', whisper: 'indonesian', m2m: 'id', mms: null },
  { code: 'ms', label: 'Malay',      flag: '🇲🇾', whisper: 'malay',      m2m: 'ms', mms: null },
  { code: 'bn', label: 'Bengali',    flag: '🇧🇩', whisper: 'bengali',    m2m: 'bn', mms: null },
  { code: 'nl', label: 'Dutch',      flag: '🇳🇱', whisper: 'dutch',      m2m: 'nl', mms: null },
  { code: 'pl', label: 'Polish',     flag: '🇵🇱', whisper: 'polish',     m2m: 'pl', mms: null },
  { code: 'uk', label: 'Ukrainian',  flag: '🇺🇦', whisper: 'ukrainian',  m2m: 'uk', mms: null },
  { code: 'sv', label: 'Swedish',    flag: '🇸🇪', whisper: 'swedish',    m2m: 'sv', mms: null },
  { code: 'da', label: 'Danish',     flag: '🇩🇰', whisper: 'danish',     m2m: 'da', mms: null },
  { code: 'no', label: 'Norwegian',  flag: '🇳🇴', whisper: 'norwegian',  m2m: 'no', mms: null },
  { code: 'fi', label: 'Finnish',    flag: '🇫🇮', whisper: 'finnish',    m2m: 'fi', mms: null },
  { code: 'el', label: 'Greek',      flag: '🇬🇷', whisper: 'greek',      m2m: 'el', mms: null },
  { code: 'he', label: 'Hebrew',     flag: '🇮🇱', whisper: 'hebrew',     m2m: 'he', mms: null },
  { code: 'th', label: 'Thai',       flag: '🇹🇭', whisper: 'thai',       m2m: 'th', mms: null },
  { code: 'vi', label: 'Vietnamese', flag: '🇻🇳', whisper: 'vietnamese', m2m: 'vi', mms: 'vie' },
  { code: 'ne', label: 'Nepali',     flag: '🇳🇵', whisper: 'nepali',     m2m: 'ne', mms: null },
  { code: 'si', label: 'Sinhala',    flag: '🇱🇰', whisper: 'sinhala',    m2m: 'si', mms: null },
  { code: 'my', label: 'Burmese',    flag: '🇲🇲', whisper: 'burmese',    m2m: 'my', mms: null },
  { code: 'km', label: 'Khmer',      flag: '🇰🇭', whisper: 'khmer',      m2m: 'km', mms: null },
  { code: 'lo', label: 'Lao',        flag: '🇱🇦', whisper: 'lao',        m2m: 'lo', mms: null },
  { code: 'fil', label: 'Filipino (Tagalog)', flag: '🇵🇭', whisper: 'filipino', m2m: 'tl', mms: null },
  { code: 'jv', label: 'Javanese',   flag: '🇮🇩', whisper: 'javanese',   m2m: 'jv', mms: null },
  { code: 'su', label: 'Sundanese',  flag: '🇮🇩', whisper: 'sundanese',  m2m: 'su', mms: null },
  { code: 'sw', label: 'Swahili',    flag: '🇰🇪', whisper: 'swahili',    m2m: 'sw', mms: null },
  { code: 'ha', label: 'Hausa',      flag: '🇳🇬', whisper: 'hausa',      m2m: 'ha', mms: null },
  { code: 'yo', label: 'Yoruba',     flag: '🇳🇬', whisper: 'yoruba',     m2m: 'yo', mms: 'yor' },
  { code: 'ig', label: 'Igbo',       flag: '🇳🇬', whisper: 'igbo',       m2m: 'ig', mms: null },
  { code: 'am', label: 'Amharic',    flag: '🇪🇹', whisper: 'amharic',    m2m: 'am', mms: null },
  { code: 'af', label: 'Afrikaans',  flag: '🇿🇦', whisper: 'afrikaans',  m2m: 'af', mms: null },
  { code: 'bg', label: 'Bulgarian',  flag: '🇧🇬', whisper: 'bulgarian',  m2m: 'bg', mms: null },
  { code: 'cs', label: 'Czech',      flag: '🇨🇿', whisper: 'czech',      m2m: 'cs', mms: null },
  { code: 'sk', label: 'Slovak',     flag: '🇸🇰', whisper: 'slovak',     m2m: 'sk', mms: null },
  { code: 'hr', label: 'Croatian',   flag: '🇭🇷', whisper: 'croatian',   m2m: 'hr', mms: null },
  { code: 'sr', label: 'Serbian',    flag: '🇷🇸', whisper: 'serbian',    m2m: 'sr', mms: null },
  { code: 'sl', label: 'Slovenian',  flag: '🇸🇮', whisper: 'slovenian',  m2m: 'sl', mms: null },
  { code: 'et', label: 'Estonian',   flag: '🇪🇪', whisper: 'estonian',   m2m: 'et', mms: null },
  { code: 'lv', label: 'Latvian',    flag: '🇱🇻', whisper: 'latvian',    m2m: 'lv', mms: null },
  { code: 'lt', label: 'Lithuanian', flag: '🇱🇹', whisper: 'lithuanian', m2m: 'lt', mms: null },
  { code: 'ro', label: 'Romanian',   flag: '🇷🇴', whisper: 'romanian',   m2m: 'ro', mms: 'ron' },
  { code: 'hu', label: 'Hungarian',  flag: '🇭🇺', whisper: 'hungarian',  m2m: 'hu', mms: null },
  { code: 'ca', label: 'Catalan',    flag: '🇪🇸', whisper: 'catalan',    m2m: 'ca', mms: null },
  { code: 'az', label: 'Azerbaijani', flag: '🇦🇿', whisper: 'azerbaijani', m2m: 'az', mms: null },
  { code: 'kk', label: 'Kazakh',     flag: '🇰🇿', whisper: 'kazakh',     m2m: 'kk', mms: null },
  { code: 'uz', label: 'Uzbek',      flag: '🇺🇿', whisper: 'uzbek',      m2m: 'uz', mms: null },
  { code: 'ky', label: 'Kyrgyz',     flag: '🇰🇬', whisper: 'kyrgyz',     m2m: 'ky', mms: null },
  { code: 'tg', label: 'Tajik',      flag: '🇹🇯', whisper: 'tajik',      m2m: 'tg', mms: null },
  { code: 'mn', label: 'Mongolian',  flag: '🇲🇳', whisper: 'mongolian',  m2m: 'mn', mms: null },
];

export function getLang(code) {
  if (code === 'roman') code = 'roman-ur'; // backward-compatible alias
  return LANGUAGES.find(l => l.code === code) || LANGUAGES[0];
}

// Base language code used for translation/TTS (roman-ur -> ur, fil -> tl).
export function baseLangCode(code) {
  const l = getLang(code);
  return l.m2m || l.code;
}

// Keyword -> emoji map used for auto-emojis in captions.
export const EMOJI_MAP = [
  [/(\blove\b|پیار|محبت|प्यार)/i, '❤️'],
  [/(\bmoney\b|پیسہ|پیسے|पैसा|कमाई)/i, '💰'],
  [/(\bsuccess\b|کامیابی|सफलता|کامیاب)/i, '🏆'],
  [/(\bwin\b|جیت|जीत)/i, '🥇'],
  [/(\bfire\b|آگ|आग|🔥)/i, '🔥'],
  [/(\bwarning\b|خبردار|चेतावनी|خطرہ)/i, '⚠️'],
  [/(\bidea\b|خیال|आइडिया|فکر)/i, '💡'],
  [/(\btime\b|وقت|समय)/i, '⏰'],
  [/(\bstudy\b|پڑھائی|पढ़ाई|تعلیم)/i, '📚'],
  [/(\bphone\b|فون|फोन|موبائل)/i, '📱'],
  [/(\bvideo\b|ویڈیو|वीडियो)/i, '🎬'],
  [/(\bmusic\b|موسیقی|संगीत)/i, '🎵'],
  [/(\bfood\b|کھانا|खाना|کھانے)/i, '🍔'],
  [/(\bcar\b|گاڑی|गाड़ी|کار)/i, '🚗'],
  [/(\bhome\b|گھر|घर)/i, '🏠'],
  [/(\bchild\b|بچہ|बच्चा|بچے)/i, '👶'],
  [/(\bGod\b|اللہ|ईश्वर|خدا)/i, '🤲'],
  [/(\bpercent\b|فیصد|प्रतिशत|%|💯)/i, '💯'],
  [/(\bnew\b|نیا|नया|نئی)/i, '✨'],
  [/(\bimportant\b|اہم|महत्वपूर्ण|ضروری)/i, '❗'],
  [/(\bquestion\b|سوال|सवाल|سوالات)/i, '❓'],
  [/(\bsecret\b|راز|राज़|رازوں)/i, '🤫'],
  [/(\blaugh\b|ہنسی|हंसी|مذاق)/i, '😂'],
  [/(\bcry\b|رونا|रोना|آنسو)/i, '😢'],
  [/(\bangry\b|غصہ|ग़ुस्आ|غصے)/i, '😡'],
  [/(\bsad\b|اداس|उदास|غم)/i, '😔'],
  [/(\bhappy\b|خوش|खुश|مسرور)/i, '😊'],
  [/(\bthink\b|سوچو|सोचो|سوچ)/i, '🤔'],
  [/(\blook\b|دیکھو|देखो|دیکھ)/i, '👀'],
  [/(\bcreate\b|بناؤ|बनाओ|تیار)/i, '🛠️'],
];

export function autoEmojis(text = '') {
  let out = text;
  const used = new Set();
  for (const [re, emoji] of EMOJI_MAP) {
    if (re.test(out) && !used.has(emoji)) {
      out = out.replace(re, (m) => `${m} ${emoji}`);
      used.add(emoji);
    }
  }
  return out;
}

// Best-effort Urdu -> Roman Urdu transliteration.
const ROMAN_TABLE = {
  'آ': 'a', 'ا': 'a', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's', 'ج': 'j',
  'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ڈ': 'd', 'ذ': 'z', 'ر': 'r', 'ڑ': 'r',
  'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z', 'ط': 't', 'ظ': 'z',
  'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm',
  'ن': 'n', 'ں': 'n', 'و': 'o', 'ہ': 'h', 'ھ': 'h', 'ء': '', 'ی': 'i', 'ے': 'e',
  'ئ': 'i', 'ؤ': 'o', 'ۂ': 'h', 'ٲ': 'a', 'ٓ': '', 'ۓ': 'e', 'ؠ': 'i',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '۔': '.', '،': ',', '؟': '?', 'ْ': '', 'ُ': 'u', 'ُو': 'oo', 'ِ': 'i', 'َ': 'a',
  'ّ': '', 'ٰ': 'a', 'ٖ': 'e',
};

export function romanizeUrdu(text = '') {
  let out = '';
  for (const ch of text) out += ROMAN_TABLE[ch] !== undefined ? ROMAN_TABLE[ch] : ch;
  return out
    .replace(/aa+/g, 'a').replace(/ii+/g, 'i').replace(/uu+/g, 'u')
    .replace(/\s+/g, ' ').trim();
}

// Best-effort Hindi (Devanagari) -> Roman Hindi transliteration.
// Simple phonetic scheme: consonants without inherent vowel, dependent
// vowel signs supply the vowel — good enough for readable captions
// (e.g. प्यार -> pyar, किताब -> kitab).
const HINDI_TABLE = {
  'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng', 'च': 'ch', 'छ': 'ch', 'ज': 'j', 'झ': 'jh',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri',
  'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': '', '़': 'h', '।': '.', '॥': '.', 'ॐ': 'om',
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

export function romanizeHindi(text = '') {
  let out = '';
  for (const ch of text) out += HINDI_TABLE[ch] !== undefined ? HINDI_TABLE[ch] : ch;
  return out
    .replace(/aa+/g, 'a').replace(/ii+/g, 'i').replace(/uu+/g, 'u')
    .replace(/\s+/g, ' ').trim();
}
