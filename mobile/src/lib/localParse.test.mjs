import { parseExpenseOffline as p } from './localParse.ts';
const g = (m) => (/zomato|swiggy|chai/i.test(m) ? 'Food & Dining' : /uber/i.test(m) ? 'Transport' : 'Miscellaneous');
const cases = [
  ['Zomato pe 350 kharch kiye', { type: 'expense', amount: 350, merchant: 'Zomato', category: 'Food & Dining' }],
  ['Chai 25 cash', { amount: 25, merchant: 'Chai', paymentMethod: 'Cash', category: 'Food & Dining' }],
  ['Salary 45000 received', { type: 'income', amount: 45000, merchant: 'Salary', category: 'Salary' }],
  ['salary 45k credited', { type: 'income', amount: 45000, category: 'Salary' }],
  ['Uber ₹1,250 upi', { amount: 1250, merchant: 'Uber', paymentMethod: 'UPI', category: 'Transport' }],
  ['paid 2.5 lakh rent', { amount: 250000 }],
  ['Rahul se 500 mila', { type: 'income', amount: 500 }],
];
let bad = 0;
for (const [input, want] of cases) {
  const got = p(input, g);
  for (const [k, v] of Object.entries(want)) if (got?.[k] !== v) { bad++; console.log('FAIL', input, k, got?.[k], 'want', v); }
}
if (p('no number here', g) !== null) { bad++; console.log('FAIL no-number'); }
if (p('free 0 coffee', g) !== null) { bad++; console.log('FAIL zero'); }
console.log(bad ? `${bad} failed` : `all ${cases.length + 2} offline-parse checks pass`);
process.exit(bad ? 1 : 0);
