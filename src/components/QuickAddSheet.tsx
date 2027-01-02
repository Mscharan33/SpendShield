import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Account, Transaction, TransactionType } from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/seed';
import { guessCategory } from '../lib/finance';
import { generateId, todayISO } from '../lib/format';
import { SheetModal, inputCls, labelCls, primaryBtnCls } from './SheetModal';
import { confirmAction } from '../lib/confirm';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  defaultType?: TransactionType;
  defaultPaymentMethod?: Transaction['paymentMethod'];
  editingTx?: Transaction | null;
  onSave: (tx: Transaction) => void;
  onDelete?: (txId: string) => void;
  onOpenAccounts: () => void;
}

const QUICK_MERCHANTS = ['Zomato', 'Swiggy', 'Blinkit', 'Uber', 'Amazon', 'Chai'];

export function QuickAddSheet({
  open,
  onClose,
  accounts,
  defaultType = 'expense',
  defaultPaymentMethod,
  editingTx,
  onSave,
  onDelete,
  onOpenAccounts,
}: QuickAddSheetProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<string>('Food & Dining');
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id ?? accounts[0]?.id ?? '');
  const [paymentMethod, setPaymentMethod] = useState<NonNullable<Transaction['paymentMethod']>>('UPI');
  const [isNecessary, setIsNecessary] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setMerchant(editingTx.merchant);
      setCategory(editingTx.category);
      setDate(editingTx.date);
      setAccountId(editingTx.accountId);
      setToAccountId(editingTx.toAccountId ?? accounts[1]?.id ?? '');
      setPaymentMethod(editingTx.paymentMethod ?? 'UPI');
      setIsNecessary(Boolean(editingTx.isNecessary));
      setNote(editingTx.note ?? '');
    } else {
      setType(defaultType);
      setAmount('');
      setMerchant('');
      setCategory(defaultType === 'income' ? 'Salary' : defaultType === 'transfer' ? 'Self Transfer' : 'Food & Dining');
      setDate(todayISO());
      const preferredMethod = defaultPaymentMethod ?? 'UPI';
      const cashAcc =
        preferredMethod === 'Cash' ? accounts.find((a) => a.type === 'cash') : undefined;
      setAccountId(cashAcc?.id ?? accounts[0]?.id ?? '');
      setToAccountId(accounts[1]?.id ?? accounts[0]?.id ?? '');
      setPaymentMethod(preferredMethod);
      setIsNecessary(false);
      setNote('');
    }
  }, [open, editingTx, defaultType, defaultPaymentMethod, accounts]);

  function handleMerchantChange(val: string) {
    setMerchant(val);
    if (type === 'expense' && val.length >= 3) {
      const suggested = guessCategory(val);
      if (EXPENSE_CATEGORIES.includes(suggested as never)) {
        setCategory(suggested);
        if (['Rent & Housing', 'Bills & Utilities', 'Health', 'Education'].includes(suggested)) {
          setIsNecessary(true);
        }
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter an amount greater than ₹0.');
      return;
    }
    if (accounts.length === 0) {
      setError('Add a bank account or cash wallet first.');
      return;
    }
    if (type === 'transfer') {
      if (!toAccountId || toAccountId === accountId) {
        setError('Choose two different accounts for a self-transfer.');
        return;
      }
    }

    const fromName = accounts.find((a) => a.id === accountId)?.name ?? 'Account';
    const toName = accounts.find((a) => a.id === toAccountId)?.name ?? 'Account';
    const finalMerchant =
      type === 'transfer'
        ? merchant.trim() || `${fromName} → ${toName}`
        : merchant.trim() || (type === 'income' ? category : 'Cash Expense');

    onSave({
      id: editingTx?.id ?? generateId('tx'),
      type,
      amount: Math.round(num * 100) / 100,
      date,
      time: editingTx?.time ?? new Date().toTimeString().slice(0, 5),
      merchant: finalMerchant,
      category: type === 'transfer' ? 'Self Transfer' : category,
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      paymentMethod,
      isNecessary: type === 'expense' ? isNecessary : undefined,
      note: note.trim() || undefined,
    });
    onClose();
  }

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title={editingTx ? 'Edit transaction' : 'Quick add transaction'}
      subtitle="Self-transfers never double-count in your income or expenses."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Type switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#E4E6EA]">
          {(
            [
              { id: 'expense', label: 'Expense' },
              { id: 'income', label: 'Income' },
              { id: 'transfer', label: 'Self Transfer' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setType(t.id);
                setCategory(
                  t.id === 'income'
                    ? 'Salary'
                    : t.id === 'transfer'
                    ? 'Self Transfer'
                    : 'Food & Dining'
                );
              }}
              className={`py-2 rounded-xl text-[12px] font-semibold cursor-pointer transition-all ${
                type === t.id
                  ? 'bg-white text-[#1E3FB8] shadow-[0_1px_4px_rgba(41,37,34,0.08)]'
                  : 'text-[#475467]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {accounts.length === 0 && (
          <div className="rounded-xl bg-[#FBF3E0] border border-[#E8D4A2] p-3 text-[12.5px] text-[#464B55] flex items-center justify-between gap-2">
            <span>Add an account or cash wallet to track balances.</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAccounts();
              }}
              className="text-[#1E3FB8] font-semibold underline shrink-0 cursor-pointer"
            >
              Add now
            </button>
          </div>
        )}

        <div>
          <label className={labelCls} htmlFor="qa-amt">Amount (₹)</label>
          <input
            id="qa-amt"
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${inputCls} text-[22px] font-bold num py-3`}
          />
        </div>

        {type === 'expense' && !editingTx && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {QUICK_MERCHANTS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleMerchantChange(m)}
                className="px-2.5 py-1 rounded-full bg-[#F2F5FF] border border-[#D5DEFB] text-[11.5px] font-semibold text-[#1E3FB8] shrink-0 cursor-pointer"
              >
                {m}
              </button>
            ))}
          </div>
        )}

        {type !== 'transfer' && (
          <div>
            <label className={labelCls} htmlFor="qa-merchant">
              {type === 'income' ? 'Source / payer' : 'Merchant or description'}
            </label>
            <input
              id="qa-merchant"
              placeholder={type === 'income' ? 'e.g., Salary, Freelance' : 'e.g., Zomato, Metro, Chai'}
              value={merchant}
              onChange={(e) => handleMerchantChange(e.target.value)}
              className={inputCls}
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {type !== 'transfer' ? (
            <div>
              <label className={labelCls} htmlFor="qa-cat">Category</label>
              <select
                id="qa-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              >
                {(type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className={labelCls} htmlFor="qa-from">From account</label>
              <select
                id="qa-from"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className={inputCls}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={labelCls} htmlFor="qa-date">Date</label>
            <input
              id="qa-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {type === 'transfer' ? (
            <div className="col-span-2">
              <label className={labelCls} htmlFor="qa-to">To own account</label>
              <select
                id="qa-to"
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                className={inputCls}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label className={labelCls} htmlFor="qa-acc">Account</label>
                <select
                  id="qa-acc"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className={inputCls}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="qa-pm">Method</label>
                <select
                  id="qa-pm"
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as NonNullable<Transaction['paymentMethod']>)
                  }
                  className={inputCls}
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="NetBanking">NetBanking</option>
                  <option value="Wallet">Wallet</option>
                  <option value="Auto-Pay">Auto-Pay</option>
                </select>
              </div>
            </>
          )}
        </div>

        {type === 'expense' && (
          <label className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#E3E8EF] px-3.5 py-2.5 cursor-pointer">
            <div>
              <p className="text-[13px] font-semibold text-[#0F172A]">Mark as essential need</p>
              <p className="text-[11px] text-[#475467]">
                Excluded from Leak warnings (rent, bills, medicine, staples)
              </p>
            </div>
            <input
              type="checkbox"
              checked={isNecessary}
              onChange={(e) => setIsNecessary(e.target.checked)}
              className="w-4.5 h-4.5 accent-[#3E8763]"
            />
          </label>
        )}

        <div>
          <label className={labelCls} htmlFor="qa-note">Note (optional)</label>
          <input
            id="qa-note"
            placeholder="Any short context"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputCls}
          />
        </div>

        {error && (
          <p className="text-[12.5px] font-medium text-[#B43C2E] bg-[#FCECE9] rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          {editingTx && onDelete && (
            <button
              type="button"
              onClick={() => {
                if (!confirmAction('Delete this transaction?', 'This cannot be undone.')) return;
                onDelete(editingTx.id);
                onClose();
              }}
              aria-label="Delete transaction"
              className="inline-flex items-center justify-center rounded-xl border border-[#E8C8C3] bg-[#FCECE9] text-[#B43C2E] px-3.5 py-2.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button type="submit" className={`${primaryBtnCls} flex-1`}>
            {editingTx ? 'Save changes' : type === 'transfer' ? 'Record self-transfer' : 'Save transaction'}
          </button>
        </div>
      </form>
    </SheetModal>
  );
}
