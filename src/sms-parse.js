// Reads a bank or wallet text message (English or Arabic) and finds:
//   otp      true if it looks like a one-time code (these are thrown away)
//   amt      the amount (number) or null
//   cur      'EGP', another currency code, or null
//   dir      'out' (money spent/sent), 'in' (money received) or null
//   merchant the shop or person, or ''
// Banks word their messages differently; examples live in tests/sms-parse.test.js.

const DIGITS = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9,
  '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };

/** Arabic-Indic digits and separators to plain ones, tidy spaces. */
export function normalize(text) {
  return String(text || '')
    .replace(/[٠-٩۰-۹]/g, d => DIGITS[d])
    .replace(/٫/g, '.').replace(/٬/g, ',')
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '') // invisible direction marks
    .replace(/\s+/g, ' ')
    .trim();
}

const OTP = new RegExp([
  String.raw`\b(otp|one[\s-]?time|passcode|password|verification|verify|activation|authentication)\b`,
  String.raw`\b(security|secure|auth|login|access)\s+code\b`,
  String.raw`\bcode\s*(is|:)`,
  String.raw`\bpin\b`,
  String.raw`do\s+not\s+share|don'?t\s+share|never\s+share`,
  'رمز', 'كود', String.raw`كلم[ةه]\s*(ال)?(سر|مرور)`, 'التحقق', 'تحقق', 'تفعيل', String.raw`لا\s*تشارك`, 'سري',
].join('|'), 'i');

const EGP = String.raw`(?:EGP|E\.G\.P\.?|L\.?E\.?(?![a-z])|جنيه(?:ا|ات)?(?:\s*مصري)?|ج\.?\s?م\.?(?![\u0600-\u06ff])|جم(?![\u0600-\u06ff]))`;
const OTHER = String.raw`(?:USD|US\$|\$|EUR|€|GBP|£|SAR|AED|KWD|QAR|دولار|يورو|ريال|درهم|دينار)`;
const NUM = String.raw`(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)`;
const AMOUNT = new RegExp(
  `(${EGP}|${OTHER})\\s*${NUM}|${NUM}\\s*(${EGP}|${OTHER})`, 'gi');
const NOT_THE_AMOUNT = /(balance|bal\b|available|avail|limit|outstanding|due|minimum|رصيد|الرصيد|المتاح|متاح|الحد|حد)[^0-9]{0,25}$/i;

const CODES = [['USD', /USD|US\$|\$|دولار/i], ['EUR', /EUR|€|يورو/i], ['GBP', /GBP|£/i], ['SAR', /SAR|ريال/i],
  ['AED', /AED|درهم/i], ['KWD', /KWD|دينار/i], ['QAR', /QAR/i]];
const curCode = s => (new RegExp(`^${EGP}$`, 'i').test(s.trim()) ? 'EGP' : (CODES.find(([, re]) => re.test(s)) || ['?'])[0]);

const IN = /\b(credited|received|deposit(ed)?|incoming|refund(ed)?|revers(ed|al)|cash\s?back|added to your)\b|has been (sent|transferred) to you|تم\s*(إ|ا)?(ضافة|يداع)|(إ|ا)يداع|استلام|استلمت|وارد|مرتجع|استرداد|(إلى|الى|ل)\s*حساب(كم|ك)/i;
const OUT = /\b(charged|debited|purchase[ds]?|spent|paid|payment|withdraw(al|n)?|sent|transfer(red)? to|pos|e-?commerce|bill)\b|خصم|شراء|مشتريات|سحب|دفع|سداد|تحويل|حول(ت)?\s/i;

// Words after "at/to/from" that are not a shop or person.
const NOT_MERCHANT = /^(?:(?:your|you|card|credit|debit|account|acc|a\/c|ac|no|number|the|this|date|time|egp|usd|eur|amount|purchase|payment)(?![a-z])|\d|بطاق|كارت|حساب|رقم|تاريخ|الساعة|مبلغ|جنيه)/i;
const EN_MERCHANT = /\b(?:at|@|to|from|for|merchant[:\s])\s*([A-Za-z\u0600-\u06ff][\w\u0600-\u06ff&'.\-\/*@ ]{1,60}?)(?=\s+(?:on|at|via|using|with|ref|date|in|for|from|dated|card|avail|available|balance|your)\b|[,;:\n]|\.\s|\.$|\s+\d{1,2}[\/\-]\d|$)/gi;
const AR_MERCHANT = /(?:لدى|لدي|عند|إلى|الى|لصالح|من|في)\s+([^\s،,.؛:][^،,؛\n]{1,60}?)(?=\s+(?:في|بتاريخ|يوم|الساعة|رصيد|الرصيد|المتاح|متاح|رقم|بمبلغ|مبلغ|عبر|من|إلى|الى|لدى|لدي|عند|لصالح)(?=\s|$|\d)|\s+\d{1,2}[\/\-]\d|[،,.؛\n]|$)/g;

function cleanMerchant(m) {
  let s = m.replace(/[*]+/g, ' ').replace(/\b\d{3,}\b/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/[.\-\/@]+$/, '').trim();
  if (s.length > 40) s = s.slice(0, 40).trim();
  // ALL CAPS shop names -> Title Case
  if (/[A-Z]/.test(s) && s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|\s)([a-z])/g, (_, a, c) => a + c.toUpperCase());
  return s;
}

function findMerchant(text, dir) {
  const found = [];
  for (const re of [EN_MERCHANT, AR_MERCHANT]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      const word = text.slice(m.index, m.index + m[0].indexOf(m[1])).trim().toLowerCase();
      const name = m[1].trim();
      if (NOT_MERCHANT.test(name)) continue;
      if (/^\d/.test(name) || !/[A-Za-z\u0600-\u06ff]{2}/.test(name)) continue;
      // "from" names who paid you; "at/to" names where you paid. Arabic "في" is often a date or place: lowest priority.
      let rank = 2;
      if (dir === 'in' && /^(from|من)$/.test(word)) rank = 0;
      else if (dir !== 'in' && /^(at|@|لدى|لدي|عند|merchant)/.test(word)) rank = 0;
      else if (dir !== 'in' && /^(to|for|إلى|الى|لصالح)$/.test(word)) rank = 1;
      else if (word === 'في') rank = 3;
      found.push({ rank, at: m.index, name });
    }
  }
  found.sort((a, b) => a.rank - b.rank || a.at - b.at);
  return found.length ? cleanMerchant(found[0].name) : '';
}

export function parseSms(raw) {
  const text = normalize(raw);
  const res = { otp: OTP.test(text), amt: null, cur: null, dir: null, merchant: '' };

  AMOUNT.lastIndex = 0;
  let m;
  while ((m = AMOUNT.exec(text))) {
    if (NOT_THE_AMOUNT.test(text.slice(Math.max(0, m.index - 40), m.index))) continue;
    const cur = m[1] || m[4];
    const num = m[2] || m[3];
    const amt = Number(num.replace(/,/g, ''));
    if (!(amt > 0)) continue;
    res.amt = Math.round(amt * 100) / 100;
    res.cur = curCode(cur);
    break;
  }

  const i = text.search(IN), o = text.search(OUT);
  if (i >= 0 && (o < 0 || i < o)) res.dir = 'in';
  else if (o >= 0) res.dir = 'out';

  res.merchant = findMerchant(text, res.dir);
  return res;
}

/** Short key for remembering a shop: "CARREFOUR MAADI 2" and "Carrefour Maadi" match. */
export function merchantKey(name) {
  return normalize(name).toLowerCase()
    .replace(/[^a-z\u0600-\u06ff ]+/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .split(' ').slice(0, 2).join(' ')
    .slice(0, 60);
}
