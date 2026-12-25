// =============================================================
// RYAR Clipping — Caption languages
// Almost all national languages of the world. Per product spec,
// Pakistan/India are represented ONLY by Urdu and Hindi (plus
// Roman Urdu / Roman Hindi) — regional languages such as Punjabi,
// Sindhi, Pashto, Tamil, Telugu are intentionally NOT included.
//
// Fields per language:
//   code    app code (ISO 639-1 mostly; 'roman-ur' / 'roman-hi')
//   label   display name        flag  flag emoji
//   whisper Whisper language name (speech-to-text)
//   roman   'ur' | 'hi' when captions are romanised script
// =============================================================

export const LANGUAGES = [
  { code: 'en', label: 'English',    flag: '🇬🇧', whisper: 'english' },
  { code: 'ur', label: 'Urdu',       flag: '🇵🇰', whisper: 'urdu' },
  { code: 'hi', label: 'Hindi',      flag: '🇮🇳', whisper: 'hindi' },
  { code: 'roman-ur', label: 'Roman Urdu',  flag: '🇵🇰', whisper: 'urdu', roman: 'ur' },
  { code: 'roman-hi', label: 'Roman Hindi', flag: '🇮🇳', whisper: 'hindi', roman: 'hi' },
  { code: 'ar', label: 'Arabic',     flag: '🇸🇦', whisper: 'arabic' },
  { code: 'fa', label: 'Persian',    flag: '🇮🇷', whisper: 'persian' },
  { code: 'tr', label: 'Turkish',    flag: '🇹🇷', whisper: 'turkish' },
  { code: 'ru', label: 'Russian',    flag: '🇷🇺', whisper: 'russian' },
  { code: 'zh', label: 'Chinese',    flag: '🇨🇳', whisper: 'chinese' },
  { code: 'ja', label: 'Japanese',   flag: '🇯🇵', whisper: 'japanese' },
  { code: 'ko', label: 'Korean',     flag: '🇰🇷', whisper: 'korean' },
  { code: 'es', label: 'Spanish',    flag: '🇪🇸', whisper: 'spanish' },
  { code: 'fr', label: 'French',     flag: '🇫🇷', whisper: 'french' },
  { code: 'de', label: 'German',     flag: '🇩🇪', whisper: 'german' },
  { code: 'pt', label: 'Portuguese', flag: '🇵🇹', whisper: 'portuguese' },
  { code: 'it', label: 'Italian',    flag: '🇮🇹', whisper: 'italian' },
  { code: 'id', label: 'Indonesian', flag: '🇮🇩', whisper: 'indonesian' },
  { code: 'ms', label: 'Malay',      flag: '🇲🇾', whisper: 'malay' },
  { code: 'bn', label: 'Bengali',    flag: '🇧🇩', whisper: 'bengali' },
  { code: 'nl', label: 'Dutch',      flag: '🇳🇱', whisper: 'dutch' },
  { code: 'pl', label: 'Polish',     flag: '🇵🇱', whisper: 'polish' },
  { code: 'uk', label: 'Ukrainian',  flag: '🇺🇦', whisper: 'ukrainian' },
  { code: 'sv', label: 'Swedish',    flag: '🇸🇪', whisper: 'swedish' },
  { code: 'da', label: 'Danish',     flag: '🇩🇰', whisper: 'danish' },
  { code: 'no', label: 'Norwegian',  flag: '🇳🇴', whisper: 'norwegian' },
  { code: 'fi', label: 'Finnish',    flag: '🇫🇮', whisper: 'finnish' },
  { code: 'el', label: 'Greek',      flag: '🇬🇷', whisper: 'greek' },
  { code: 'he', label: 'Hebrew',     flag: '🇮🇱', whisper: 'hebrew' },
  { code: 'th', label: 'Thai',       flag: '🇹🇭', whisper: 'thai' },
  { code: 'vi', label: 'Vietnamese', flag: '🇻🇳', whisper: 'vietnamese' },
  { code: 'ne', label: 'Nepali',     flag: '🇳🇵', whisper: 'nepali' },
  { code: 'si', label: 'Sinhala',    flag: '🇱🇰', whisper: 'sinhala' },
  { code: 'my', label: 'Burmese',    flag: '🇲🇲', whisper: 'burmese' },
  { code: 'km', label: 'Khmer',      flag: '🇰🇭', whisper: 'khmer' },
  { code: 'lo', label: 'Lao',        flag: '🇱🇦', whisper: 'lao' },
  { code: 'fil', label: 'Filipino (Tagalog)', flag: '🇵🇭', whisper: 'filipino' },
  { code: 'jv', label: 'Javanese',   flag: '🇮🇩', whisper: 'javanese' },
  { code: 'su', label: 'Sundanese',  flag: '🇮🇩', whisper: 'sundanese' },
  { code: 'sw', label: 'Swahili',    flag: '🇰🇪', whisper: 'swahili' },
  { code: 'ha', label: 'Hausa',      flag: '🇳🇬', whisper: 'hausa' },
  { code: 'yo', label: 'Yoruba',     flag: '🇳🇬', whisper: 'yoruba' },
  { code: 'ig', label: 'Igbo',       flag: '🇳🇬', whisper: 'igbo' },
  { code: 'am', label: 'Amharic',    flag: '🇪🇹', whisper: 'amharic' },
  { code: 'af', label: 'Afrikaans',  flag: '🇿🇦', whisper: 'afrikaans' },
  { code: 'bg', label: 'Bulgarian',  flag: '🇧🇬', whisper: 'bulgarian' },
  { code: 'cs', label: 'Czech',      flag: '🇨🇿', whisper: 'czech' },
  { code: 'sk', label: 'Slovak',     flag: '🇸🇰', whisper: 'slovak' },
  { code: 'hr', label: 'Croatian',   flag: '🇭🇷', whisper: 'croatian' },
  { code: 'sr', label: 'Serbian',    flag: '🇷🇸', whisper: 'serbian' },
  { code: 'sl', label: 'Slovenian',  flag: '🇸🇮', whisper: 'slovenian' },
  { code: 'et', label: 'Estonian',   flag: '🇪🇪', whisper: 'estonian' },
  { code: 'lv', label: 'Latvian',    flag: '🇱🇻', whisper: 'latvian' },
  { code: 'lt', label: 'Lithuanian', flag: '🇱🇹', whisper: 'lithuanian' },
  { code: 'ro', label: 'Romanian',   flag: '🇷🇴', whisper: 'romanian' },
  { code: 'hu', label: 'Hungarian',  flag: '🇭🇺', whisper: 'hungarian' },
  { code: 'ca', label: 'Catalan',    flag: '🇪🇸', whisper: 'catalan' },
  { code: 'az', label: 'Azerbaijani', flag: '🇦🇿', whisper: 'azerbaijani' },
  { code: 'kk', label: 'Kazakh',     flag: '🇰🇿', whisper: 'kazakh' },
  { code: 'uz', label: 'Uzbek',      flag: '🇺🇿', whisper: 'uzbek' },
  { code: 'ky', label: 'Kyrgyz',     flag: '🇰🇬', whisper: 'kyrgyz' },
  { code: 'tg', label: 'Tajik',      flag: '🇹🇯', whisper: 'tajik' },
  { code: 'mn', label: 'Mongolian',  flag: '🇲🇳', whisper: 'mongolian' },
];

export function getLang(code) {
  if (code === 'roman') code = 'roman-ur'; // backward-compatible alias
  return LANGUAGES.find(l => l.code === code) || LANGUAGES[0];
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
