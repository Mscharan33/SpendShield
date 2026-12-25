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
  className = 'text-[34px] font-bold tracking-[-0.035em] text-[#292522]',
  symbolClassName = 'text-[0.62em] font-semibold text-[#6C645C] align-top mr-[2px]',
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
        <span className="text-[12px] font-medium text-[#8C8279] ml-1.5 tracking-normal">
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
      ? 'bg-[#292522] text-[#FFF7ED] hover:bg-[#3A342F]'
      : tone === 'sage'
      ? 'bg-[#ECF2E8] text-[#49633F] hover:bg-[#E1ECDA]'
      : tone === 'neutral'
      ? 'bg-[#F2EDE6] text-[#292522] hover:bg-[#E7E0D6]'
      : 'bg-[#F7E8DE] text-[#9E4529] hover:bg-[#F0D9CA]';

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
  color = '#C65D35',
  trackColor = '#EFE9E0',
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
 * Finma Model #1252 — Borderless canvas KPI tile used directly on #FAF8F4.
 */
export function CanvasKPI({
  label,
  amount,
  suffix,
  amountColor = 'text-[#292522]',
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
      <p className="text-[11.5px] font-medium text-[#7A7169] leading-tight mb-1.5 truncate">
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
