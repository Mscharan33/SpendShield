import React from 'react';
import {
  ArrowLeftRight,
  Car,
  Cloud,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Music,
  Package,
  Play,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Tv,
  UtensilsCrossed,
  Wallet,
  Zap,
} from 'lucide-react';

interface BrandStyle {
  bg: string;
  fg: string;
  monogram?: string;
  Icon?: React.ComponentType<{ className?: string }>;
}

const MERCHANT_MAP: { match: RegExp; style: BrandStyle }[] = [
  { match: /zomato/i, style: { bg: '#FCEAE8', fg: '#B92C23', monogram: 'Z' } },
  { match: /swiggy/i, style: { bg: '#FDF0E4', fg: '#B84D14', monogram: 'S' } },
  { match: /amazon/i, style: { bg: '#F7EFE4', fg: '#292522', monogram: 'a' } },
  { match: /blinkit/i, style: { bg: '#FBF4D9', fg: '#7A5B0B', monogram: 'B' } },
  { match: /zepto/i, style: { bg: '#F1EAF7', fg: '#5D2E8C', monogram: 'Z' } },
  { match: /bigbasket/i, style: { bg: '#EDF3E7', fg: '#416327', monogram: 'bb' } },
  { match: /uber/i, style: { bg: '#ECEAE6', fg: '#292522', Icon: Car } },
  { match: /ola|rapido/i, style: { bg: '#FBF4DC', fg: '#6B5211', Icon: Car } },
  { match: /netflix/i, style: { bg: '#FBEAE8', fg: '#A81C1C', monogram: 'N' } },
  { match: /spotify/i, style: { bg: '#E9F4EC', fg: '#1D6B3B', Icon: Music } },
  { match: /youtube/i, style: { bg: '#FCECEB', fg: '#A82424', Icon: Play } },
  { match: /hotstar|jiohotstar/i, style: { bg: '#EAF0F9', fg: '#1B4379', Icon: Tv } },
  { match: /cult/i, style: { bg: '#EFEBE7', fg: '#292522', Icon: Dumbbell } },
  { match: /icloud|google one/i, style: { bg: '#EAF2FA', fg: '#285A84', Icon: Cloud } },
  { match: /rent|flat/i, style: { bg: '#F4EDE4', fg: '#7C4D33', Icon: Home } },
  { match: /bescom|electric|airtel|wifi|fiber|bill/i, style: { bg: '#FBF3DF', fg: '#8B6217', Icon: Zap } },
  { match: /apollo|pharmacy|health|doctor/i, style: { bg: '#EBF3EE', fg: '#396548', Icon: HeartPulse } },
  { match: /udemy|course|education|college/i, style: { bg: '#F2ECF6', fg: '#5E3D75', Icon: GraduationCap } },
  { match: /salary|payroll|infosys|stipend/i, style: { bg: '#EDF2E9', fg: '#446338', Icon: Wallet } },
  { match: /→|transfer/i, style: { bg: '#F3EEE8', fg: '#665E57', Icon: ArrowLeftRight } },
  { match: /chai|cafe|starbucks|coffee/i, style: { bg: '#F7EFE6', fg: '#7C492A', Icon: UtensilsCrossed } },
  { match: /laptop|phone|gadget/i, style: { bg: '#EFEBE6', fg: '#4E433B', Icon: Laptop } },
];

export function MerchantBadge({
  name,
  category,
  size = 'md',
}: {
  name: string;
  category?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const matched = MERCHANT_MAP.find((m) => m.match.test(name));
  const dims =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl text-xs'
      : size === 'lg'
      ? 'w-12 h-12 rounded-2xl text-base'
      : 'w-10 h-10 rounded-[14px] text-sm';

  const iconDims = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-[18px] h-[18px]';

  if (matched) {
    const { bg, fg, monogram, Icon } = matched.style;
    return (
      <div
        className={`${dims} flex items-center justify-center shrink-0 font-bold tracking-tight border border-black/[0.04]`}
        style={{ backgroundColor: bg, color: fg }}
        aria-hidden="true"
      >
        {Icon ? <Icon className={iconDims} /> : <span>{monogram}</span>}
      </div>
    );
  }

  // Fallback based on category
  const FallbackIcon = getCategoryIcon(category ?? '');
  return (
    <div
      className={`${dims} flex items-center justify-center shrink-0 bg-[#F4EFE8] text-[#665E57] border border-[#E8E1D9]`}
      aria-hidden="true"
    >
      <FallbackIcon className={iconDims} />
    </div>
  );
}

export function getCategoryIcon(category: string): React.ComponentType<{ className?: string }> {
  const c = category.toLowerCase();
  if (c.includes('food')) return UtensilsCrossed;
  if (c.includes('grocer')) return ShoppingBasket;
  if (c.includes('transport') || c.includes('travel')) return Car;
  if (c.includes('shop')) return ShoppingBag;
  if (c.includes('subscri')) return Tv;
  if (c.includes('bill')) return Zap;
  if (c.includes('rent') || c.includes('hous')) return Home;
  if (c.includes('health')) return HeartPulse;
  if (c.includes('edu')) return GraduationCap;
  if (c.includes('gadget') || c.includes('phone')) return Smartphone;
  if (c.includes('salary') || c.includes('income') || c.includes('refund')) return Wallet;
  if (c.includes('transfer')) return ArrowLeftRight;
  return Package;
}
