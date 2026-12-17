// Category emojis and colors (the "envelope" look).
// A category stores { icon: '🏠', color: 'mint' }. The color is a name, not a
// hex value, so light and dark mode can each use their own shade (see style.css).

export const COLORS = ['mint', 'sand', 'sky', 'lilac', 'rose', 'teal', 'peach', 'lime'];

export const EMOJIS = [
  '💰', '🏠', '💡', '🍽️', '🛒', '🚌', '🚗', '⛽',
  '📚', '🎓', '💊', '🏥', '👕', '🎉', '🎮', '✈️',
  '🎁', '🐷', '📱', '🌐', '👶', '🐾', '☕', '💼',
  '🏋️', '🕌', '❤️', '🧾', '🔧', '🎵', '💇', '🍰',
];

// Guess an emoji from the name, for categories made before emojis existed.
const GUESS = [
  [/rent|house|home|flat|apartment|ايجار|سكن/i, '🏠'],
  [/bill|electric|water|gas|كهرب|فاتور/i, '💡'],
  [/grocer|market|supermarket/i, '🛒'],
  [/food|eat|meal|lunch|dinner|اكل|أكل/i, '🍽️'],
  [/fuel|petrol|benzin|بنزين/i, '⛽'],
  [/car\b|car |taxi|uber|careem/i, '🚗'],
  [/transport|bus|metro|train|مواصلات/i, '🚌'],
  [/sav|توفير|ادخار/i, '🐷'],
  [/fun|party|outing|خروج/i, '🎉'],
  [/dorus|lesson|tutor|study|دروس/i, '📚'],
  [/school|uni|college|course|مدرس|جامع/i, '🎓'],
  [/health|doctor|medic|pharm|دكتور|علاج|دواء/i, '💊'],
  [/phone|mobile|موبايل/i, '📱'],
  [/internet|wifi|انترنت/i, '🌐'],
  [/gym|sport|club|نادي/i, '🏋️'],
  [/gift|هدي/i, '🎁'],
  [/cloth|shoes|ملابس|لبس/i, '👕'],
  [/travel|trip|holiday|vacation|سفر/i, '✈️'],
  [/coffee|cafe|قهوة/i, '☕'],
  [/baby|kid|child|اطفال/i, '👶'],
  [/pet|cat|dog/i, '🐾'],
  [/charity|zakat|sadaqa|صدق|زكا/i, '❤️'],
  [/work|business|شغل/i, '💼'],
];

export const guessIcon = name => (GUESS.find(([re]) => re.test(name || '')) || [, '💰'])[1];

/** Emoji for a category (its own, or a guess from its name). */
export const catIcon = c => c?.icon || guessIcon(c?.name);

/** Color name for a category (its own, or one picked by its position). */
export const catColor = (c, index = 0) => (COLORS.includes(c?.color) ? c.color : COLORS[index % COLORS.length]);

/** The "Start with a basic set" categories. */
export const STARTER = [
  { name: 'Rent', icon: '🏠', color: 'mint' },
  { name: 'Bills', icon: '💡', color: 'sand' },
  { name: 'Food', icon: '🍽️', color: 'peach' },
  { name: 'Transport', icon: '🚌', color: 'sky' },
  { name: 'Savings', icon: '🐷', color: 'teal' },
  { name: 'Fun', icon: '🎉', color: 'rose' },
];
