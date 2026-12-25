import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface SheetModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function SheetModal({ open, onClose, title, subtitle, children }: SheetModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] max-h-[88dvh] bg-[#F8FAFC] rounded-t-[28px] sm:rounded-[28px] border border-[#E2E8F0] shadow-[0_24px_60px_-16px_rgba(15,23,42,0.35)] flex flex-col animate-sheet-up overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-[#E2E8F0] bg-white shrink-0">
          <div className="min-w-0">
            <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto mb-3 sm:hidden" />
            <h2 className="text-[17px] font-bold text-[#0F172A] tracking-[-0.015em] leading-tight truncate">
              {title}
            </h2>
            {subtitle && <p className="text-[12.5px] text-[#64748B] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#F1F5F9] text-[#0F172A] flex items-center justify-center hover:bg-[#E2E8F0] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex-1">{children}</div>
      </div>
    </div>
  );
}

export const inputCls =
  'w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#059669] focus:outline-none transition-colors';

export const labelCls = 'block text-[12px] font-semibold text-[#475569] mb-1.5';

export const primaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#C85A32] to-[#9A3B1E] hover:opacity-95 active:scale-[0.99] text-white font-semibold text-[14px] px-4 py-2.5 shadow-[0_8px_18px_-8px_rgba(154,59,30,0.5)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const secondaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] font-semibold text-[14px] px-4 py-2.5 transition-colors cursor-pointer';
