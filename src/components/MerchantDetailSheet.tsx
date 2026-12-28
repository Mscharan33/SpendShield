import React, { useMemo } from 'react';
import { AppState, Transaction } from '../types';
import { formatINR, formatShortDate } from '../lib/format';
import { MerchantBadge } from './MerchantBadge';
import { SheetModal } from './SheetModal';

interface MerchantDetailSheetProps {
  merchant: string | null;
  onClose: () => void;
  state: AppState;
  onToggleNecessary: (tx: Transaction) => void;
}

export function MerchantDetailSheet({
  merchant,
  onClose,
  state,
  onToggleNecessary,
}: MerchantDetailSheetProps) {
  const accountMap = useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const history = useMemo(() => {
    if (!merchant) return [];
    return state.transactions
      .filter((tx) => tx.type === 'expense' && tx.merchant.toLowerCase() === merchant.toLowerCase())
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [merchant, state.transactions]);

  const total = history.reduce((s, t) => s + t.amount, 0);
  const avg = history.length > 0 ? Math.round(total / history.length) : 0;

  return (
    <SheetModal
      open={Boolean(merchant)}
      onClose={onClose}
      title={merchant ?? 'Merchant details'}
      subtitle={history[0]?.category ?? 'Complete transaction history'}
    >
      {merchant && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-[#F2F5FF] border border-[#D5DEFB] p-4">
            <MerchantBadge name={merchant} category={history[0]?.category} size="lg" />
            <div className="grid grid-cols-3 gap-2 flex-1 min-w-0">
              <div>
                <p className="text-[10.5px] text-[#475467]">Total</p>
                <p className="text-[15px] font-bold text-[#1E3FB8] num">{formatINR(total)}</p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#475467]">Orders</p>
                <p className="text-[15px] font-bold text-[#0F172A] num">{history.length}</p>
              </div>
              <div>
                <p className="text-[10.5px] text-[#475467]">Average</p>
                <p className="text-[15px] font-bold text-[#0F172A] num">{formatINR(avg)}</p>
              </div>
            </div>
          </div>

          <p className="text-[12px] text-[#475467]">
            Mark any purchase as <strong className="text-[#2F6B4F]">Essential</strong> so SpendShield never counts necessary spending as a money leak.
          </p>

          <ul className="divide-y divide-[#E6E8EC] rounded-2xl bg-white border border-[#E3E8EF] overflow-hidden">
            {history.map((tx) => (
              <li key={tx.id} className="px-4 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#0F172A] truncate">
                    {tx.note || tx.merchant}
                  </p>
                  <p className="text-[11.5px] text-[#475467]">
                    {formatShortDate(tx.date)} · {accountMap.get(tx.accountId)?.name ?? 'Account'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleNecessary(tx)}
                    className={`text-[10.5px] font-semibold px-2 py-1 rounded-full border cursor-pointer ${
                      tx.isNecessary
                        ? 'bg-[#EDF2E9] text-[#2F6B4F] border-[#C7DCBF]'
                        : 'bg-[#F8EAE2] text-[#1E3FB8] border-[#D5DEFB]'
                    }`}
                  >
                    {tx.isNecessary ? 'Essential' : 'Discretionary'}
                  </button>
                  <span className="text-[14px] font-bold text-[#0F172A] num">
                    {formatINR(tx.amount)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </SheetModal>
  );
}
