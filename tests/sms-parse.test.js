// Tests for the bank-message reader. Run with: npm test
// These are typical wordings, not copies of any one bank's messages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSms, merchantKey } from '../src/sms-parse.js';

const cases = [
  ['Your credit card ending with #1234 was charged for EGP 350.00 at CARREFOUR MAADI on 21/12/26 14:05. Available limit EGP 12,500.00',
    { amt: 350, cur: 'EGP', dir: 'out', merchant: 'Carrefour Maadi', otp: false }],
  ['Purchase transaction with amount EGP 1,250.50 from card ***1234 at AMAZON.EG on 21-12-2026. Avail bal EGP 3,000',
    { amt: 1250.5, cur: 'EGP', dir: 'out', merchant: 'Amazon.eg', otp: false }],
  ['Your account XXXX1234 has been debited with EGP 75 for UBER *TRIP on 21/12. Balance: EGP 9,925',
    { amt: 75, cur: 'EGP', dir: 'out', merchant: 'Uber Trip', otp: false }],
  ['You have sent EGP 500.00 to ahmed.ali@instapay via InstaPay. Ref 99881234',
    { amt: 500, cur: 'EGP', dir: 'out', merchant: 'ahmed.ali@instapay', otp: false }],
  ['Your account has been credited with EGP 10,000.00 from ACME COMPANY SALARY on 01/12/2026',
    { amt: 10000, cur: 'EGP', dir: 'in', merchant: 'Acme Company Salary', otp: false }],
  ['تم خصم مبلغ 350.00 جنيه من بطاقتكم رقم ****1234 لدى كارفور المعادي في 21/12/2026 الرصيد المتاح 5,000 جنيه',
    { amt: 350, cur: 'EGP', dir: 'out', merchant: 'كارفور المعادي', otp: false }],
  ['تم شراء بمبلغ ٢٥٠٫٥٠ ج.م لدى طلبات في ٢١/١٢',
    { amt: 250.5, cur: 'EGP', dir: 'out', merchant: 'طلبات', otp: false }],
  ['تم تحويل مبلغ 1000 جنيه إلى محمد أحمد عبر انستاباي',
    { amt: 1000, cur: 'EGP', dir: 'out', otp: false }],
  ['تم إضافة مبلغ 5,000 جنيه إلى حسابكم من شركة النور',
    { amt: 5000, cur: 'EGP', dir: 'in', merchant: 'شركة النور', otp: false }],
  ['Your card ending 1234 was charged USD 12.99 at NETFLIX.COM',
    { amt: 12.99, cur: 'USD', dir: 'out', merchant: 'Netflix.com', otp: false }],
  // one-time codes: must be recognised so they are thrown away
  ['Your OTP for the purchase of EGP 350.00 at AMAZON is 482913. Do not share it with anyone.', { otp: true }],
  ['482913 is your verification code. Never share this code.', { otp: true }],
  ['رمز التحقق الخاص بك هو 482913 لا تشاركه مع أحد', { otp: true }],
  ['كود تفعيل انستاباي: 4829', { otp: true }],
  ['Use code 4829 to log in. Your login code expires in 5 minutes', { otp: true }],
];

for (const [text, want] of cases) {
  test(text.slice(0, 60), () => {
    const got = parseSms(text);
    for (const [k, v] of Object.entries(want)) assert.equal(got[k], v, `${k} in: ${text}`);
  });
}

test('normal payment messages are not mistaken for codes', () => {
  for (const [text, want] of cases) if (want.otp === false) assert.equal(parseSms(text).otp, false, text);
});

test('message with no amount', () => {
  const got = parseSms('Thank you for banking with us. Visit our branch for new offers.');
  assert.equal(got.amt, null);
});

test('shop keys match different spellings of the same shop', () => {
  assert.equal(merchantKey('CARREFOUR MAADI 0042'), merchantKey('Carrefour Maadi'));
  assert.equal(merchantKey('Uber *Trip'), 'uber trip');
});
