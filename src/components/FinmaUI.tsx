import React from 'react';
import { formatCompactINR } from '../lib/format';

/**
 * Finma Model #1252 — High-contrast tabular currency figure with
 * smaller superscripted currency glyph and optional muted unit suffix.
 */
export function MoneyNumber({
  amount,
  compact = false,
  suffix,
  sign = '',
  className = 'text-[34px] font-bold tracking-[-0.035em] text-[#0F172A]',
  symbolClassName = 'text-[0.62em] font-semibold text-[#5A616E] align-top mr-[2px]',
  animKey,
}: {
  amount: number;
  compact?: boolean;
  suffix?: string;
  sign?: '' | '+' | '-';
  className?: string;
  symbolClassName?: string;
  animKey?: string | number;
}) {
  const abs = Math.abs(Math.round(amount));
  const formatted = compact
    ? formatCompactINR(abs).replace('₹', '')
    : abs.toLocaleString('en-IN');

  return (
    <span
      key={animKey}
      className={`inline-flex items-baseline num leading-none ${
        animKey !== undefined ? 'animate-number-flip' : ''
      } ${className}`}
    >
      {sign && <span className="mr-[1px]">{sign}</span>}
      <span className={symbolClassName}>₹</span>
      <span>{formatted}</span>
      {suffix && (
        <span className="text-[12px] font-medium text-[#717D94] ml-1.5 tracking-normal">
          {suffix}
        </span>
      )}
    </span>
  );
}

/**
 * Finma Model #1252 — Soft inline pill action chip (no heavy shadow, accent ink).
 */
export function InlineChip({
  children,
  onClick,
  tone = 'terracotta',
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  tone?: 'terracotta' | 'neutral' | 'sage' | 'solid';
  className?: string;
}) {
  const toneCls =
    tone === 'solid'
      ? 'bg-[#0F172A] text-[#F2F5FF] hover:bg-[#2F333A]'
      : tone === 'sage'
      ? 'bg-[#EAF3EE] text-[#2F6B4F] hover:bg-[#E1ECDA]'
      : tone === 'neutral'
      ? 'bg-[#EDF0F5] text-[#0F172A] hover:bg-[#DADDE3]'
      : 'bg-[#E4EAFE] text-[#1E3FB8] hover:bg-[#D5DEFB]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold tracking-[-0.01em] transition-all active:scale-[0.97] cursor-pointer whitespace-nowrap ${toneCls} ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Finma Model #1251 — Bold pill progress bar with crisp track & spring entrance.
 */
export function PillProgressBar({
  percent,
  color = '#2F5BEA',
  trackColor = '#E4E6EB',
  height = 'h-3.5',
}: {
  percent: number;
  color?: string;
  trackColor?: string;
  height?: string;
}) {
  const safe = Math.min(100, Math.max(percent > 0 ? 4 : 0, Math.round(percent)));
  return (
    <div
      className={`w-full ${height} rounded-full overflow-hidden`}
      style={{ backgroundColor: trackColor }}
    >
      <div
        className="h-full rounded-full animate-bar-slide transition-all duration-300"
        style={{ width: `${safe}%`, backgroundColor: color }}
      />
    </div>
  );
}

/**
 * Finma Model #1252 — Borderless canvas KPI tile used directly on #F4F6F9.
 */
export function CanvasKPI({
  label,
  amount,
  suffix,
  amountColor = 'text-[#0F172A]',
  compact = false,
  onClick,
}: {
  label: string;
  amount: number;
  suffix?: string;
  amountColor?: string;
  compact?: boolean;
  onClick?: () => void;
}) {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-left min-w-0 ${onClick ? 'cursor-pointer group' : ''}`}
    >
      <p className="text-[11.5px] font-medium text-[#667085] leading-tight mb-1.5 truncate">
        {label}
      </p>
      <MoneyNumber
        amount={amount}
        compact={compact}
        suffix={suffix}
        className={`text-[21px] font-bold tracking-[-0.03em] ${amountColor} ${
          onClick ? 'group-hover:opacity-75 transition-opacity' : ''
        }`}
        symbolClassName="text-[0.65em] font-semibold opacity-70 align-top mr-[2px]"
      />
    </Wrapper>
  );
}
