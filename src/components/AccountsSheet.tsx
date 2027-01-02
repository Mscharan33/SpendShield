import React, { useMemo, useState } from 'react';
import { Banknote, Building2, Plus, ShieldCheck, Trash2, Upload, Wallet } from 'lucide-react';
import { Account, AccountPurpose, AccountType, AppState, Transaction } from '../types';
import {
  computeAccountBalance,
  parseBankStatementCSV,
  ParsedCSVRow,
} from '../lib/finance';
import { formatINR, generateId } from '../lib/format';
import { SheetModal, inputCls, labelCls, primaryBtnCls, secondaryBtnCls } from './SheetModal';
import { confirmAction } from '../lib/confirm';

interface AccountsSheetProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  onAddAccount: (acc: Account) => void;
  onDeleteAccount: (id: string) => void;
  onImportTransactions: (txs: Transaction[]) => void;
  onToast: (message: string) => void;
}

const PURPOSES: AccountPurpose[] = [
  'Salary',
  'Daily UPI',
  'Savings',
  'Pocket Money',
  'Cash Wallet',
  'Bills & Mandates',
];

const SAMPLE_CSV = `Date,Description,Amount,Type
2026-12-20,Zomato Order,345,DR
2026-12-21,Blinkit Groceries,490,DR
2026-12-22,Uber Ride,280,DR
2026-12-23,Freelance Design Payout,3500,CR`;

export function AccountsSheet({
  open,
  onClose,
  state,
  onAddAccount,
  onDeleteAccount,
  onImportTransactions,
  onToast,
}: AccountsSheetProps) {
  const [tab, setTab] = useState<'accounts' | 'add' | 'import'>('accounts');

  // Add account fields
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [lastFour, setLastFour] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [purpose, setPurpose] = useState<AccountPurpose>('Daily UPI');
  const [openingBalance, setOpeningBalance] = useState('0');

  // CSV Import fields
  const [csvText, setCsvText] = useState('');
  const [importAccountId, setImportAccountId] = useState(state.accounts[0]?.id ?? '');
  const parsedRows = useMemo<ParsedCSVRow[]>(() => parseBankStatementCSV(csvText), [csvText]);

  function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onAddAccount({
      id: generateId('acc'),
      name: name.trim(),
      institution: institution.trim() || (type === 'cash' ? 'Physical Cash' : type === 'wallet' ? 'Wallet' : 'Bank'),
      lastFour: lastFour.trim().slice(-4) || undefined,
      type,
      purpose,
      openingBalance: Number(openingBalance) || 0,
      color: type === 'cash' ? '#D8A64E' : type === 'wallet' ? '#3E8763' : '#2F5BEA',
    });
    setName('');
    setInstitution('');
    setLastFour('');
    setOpeningBalance('0');
    setTab('accounts');
    onToast(`Added account "${name.trim()}"`);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  function handleImportCommit() {
    const targetAcc = importAccountId || state.accounts[0]?.id;
    if (!targetAcc || parsedRows.length === 0) return;
    const newTxs: Transaction[] = parsedRows.map((row) => ({
      id: generateId('imp'),
      type: row.type,
      amount: row.amount,
      date: row.date,
      merchant: row.merchant,
      category: row.category,
      accountId: targetAcc,
      paymentMethod: 'NetBanking',
      isNecessary: ['Rent & Housing', 'Bills & Utilities', 'Health', 'Education'].includes(row.category),
      imported: true,
      note: 'Imported from CSV statement',
    }));
    onImportTransactions(newTxs);
    setCsvText('');
    setTab('accounts');
    onToast(`Imported ${newTxs.length} transactions`);
  }

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Accounts & Statement Import"
      subtitle="Manually tracked balances. Transfers between own accounts never double-count."
    >
      {/* Privacy & Security Banner */}
      <div className="rounded-2xl bg-[#EDF2E9] border border-[#CFE0C7] p-3 mb-4 flex items-start gap-2.5 text-[12px] text-[#3A5131]">
        <ShieldCheck className="w-4.5 h-4.5 shrink-0 mt-0.5" />
        <span>
          SpendShield <strong>never</strong> asks for bank passwords, UPI PINs, or OTPs. All data stays local in this MVP.
        </span>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-[#E4E6EA] rounded-2xl mb-4">
        {[
          { id: 'accounts', label: `Accounts (${state.accounts.length})` },
          { id: 'add', label: 'Add Account' },
          { id: 'import', label: 'Import CSV' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`py-2 rounded-xl text-[12px] font-semibold cursor-pointer ${
              tab === t.id ? 'bg-white text-[#1E3FB8] shadow-sm' : 'text-[#475467]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'accounts' && (
        <div className="space-y-2.5">
          {state.accounts.length > 0 ? (
            state.accounts.map((acc) => {
              const bal = computeAccountBalance(acc, state.transactions);
              const Icon = acc.type === 'cash' ? Banknote : acc.type === 'wallet' ? Wallet : Building2;
              return (
                <div
                  key={acc.id}
                  className="rounded-2xl bg-white border border-[#E3E8EF] p-3.5 flex items-center gap-3"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: acc.color }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-semibold text-[#0F172A] truncate">
                      {acc.name} {acc.lastFour ? `· ${acc.lastFour}` : ''}
                    </p>
                    <p className="text-[11.5px] text-[#475467] truncate">
                      {acc.institution} · {acc.purpose}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[14.5px] font-bold text-[#0F172A] num">{formatINR(bal)}</p>
                    {state.accounts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!confirmAction(`Remove ${acc.name}?`, 'Its transactions stay in your ledger.')) return;
                          onDeleteAccount(acc.id);
                          onToast(`Removed ${acc.name}`);
                        }}
                        aria-label={`Remove ${acc.name}`}
                        className="text-[11px] text-[#B43C2E] hover:underline inline-flex items-center gap-0.5 mt-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-[13px] text-[#475467] py-4 text-center">
              No accounts added yet. Switch to &ldquo;Add Account&rdquo; to create one.
            </p>
          )}
          <button type="button" onClick={() => setTab('add')} className={`${secondaryBtnCls} w-full mt-2`}>
            <Plus className="w-4 h-4" /> Add another bank or cash wallet
          </button>
        </div>
      )}

      {tab === 'add' && (
        <form onSubmit={handleAddAccount} className="space-y-3.5">
          <div>
            <label className={labelCls} htmlFor="acc-name">Account nickname</label>
            <input
              id="acc-name"
              required
              placeholder="e.g., HDFC Salary, Cash Wallet"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="acc-type">Type</label>
              <select
                id="acc-type"
                value={type}
                onChange={(e) => setType(e.target.value as AccountType)}
                className={inputCls}
              >
                <option value="bank">Bank Account</option>
                <option value="cash">Cash Balance</option>
                <option value="wallet">Digital Wallet</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="acc-purpose">Purpose</label>
              <select
                id="acc-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as AccountPurpose)}
                className={inputCls}
              >
                {PURPOSES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="acc-inst">Bank / Wallet name</label>
              <input
                id="acc-inst"
                placeholder="e.g., SBI, ICICI, Paytm"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="acc-last4">Last 4 digits (optional)</label>
              <input
                id="acc-last4"
                maxLength={4}
                placeholder="4821"
                value={lastFour}
                onChange={(e) => setLastFour(e.target.value.replace(/\D/g, ''))}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="acc-open">Opening balance (₹)</label>
            <input
              id="acc-open"
              type="number"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className={inputCls}
            />
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>
            Save account
          </button>
        </form>
      )}

      {tab === 'import' && (
        <div className="space-y-3.5">
          <div>
            <label className={labelCls} htmlFor="imp-acc">Import into account</label>
            <select
              id="imp-acc"
              value={importAccountId || state.accounts[0]?.id || ''}
              onChange={(e) => setImportAccountId(e.target.value)}
              className={inputCls}
            >
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className={`${secondaryBtnCls} flex-1 text-[13px] py-2`}>
              <Upload className="w-4 h-4" /> Choose CSV file
              <input type="file" accept=".csv,.txt" onChange={handleFileUpload} className="sr-only" />
            </label>
            <button
              type="button"
              onClick={() => setCsvText(SAMPLE_CSV)}
              className={`${secondaryBtnCls} text-[12.5px] py-2`}
            >
              Load sample
            </button>
          </div>

          <div>
            <label className={labelCls} htmlFor="csv-raw">
              Or paste rows (Date, Description, Amount, DR/CR)
            </label>
            <textarea
              id="csv-raw"
              rows={4}
              placeholder="2026-12-20,Zomato Order,345,DR"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className={`${inputCls} font-mono text-[12px]`}
            />
          </div>

          {parsedRows.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#E3E8EF] p-3 space-y-2">
              <p className="text-[12px] font-semibold text-[#0F172A]">
                Preview ({parsedRows.length} transactions ready)
              </p>
              <ul className="divide-y divide-[#E6E8EC] max-h-[140px] overflow-y-auto">
                {parsedRows.map((row, idx) => (
                  <li key={idx} className="py-1.5 flex items-center justify-between text-[12px]">
                    <span className="truncate pr-2 text-[#0F172A]">
                      {row.date} · {row.merchant}{' '}
                      <span className="text-[#475467]">({row.category})</span>
                    </span>
                    <span
                      className={`font-bold num shrink-0 ${
                        row.type === 'income' ? 'text-[#2F6B4F]' : 'text-[#0F172A]'
                      }`}
                    >
                      {row.type === 'income' ? '+' : '-'}
                      {formatINR(row.amount)}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={state.accounts.length === 0}
                onClick={handleImportCommit}
                className={`${primaryBtnCls} w-full`}
              >
                Import {parsedRows.length} entries
              </button>
            </div>
          )}
        </div>
      )}
    </SheetModal>
  );
}
