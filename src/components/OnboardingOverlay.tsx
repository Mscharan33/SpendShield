import React, { useState } from 'react';
import { ArrowRight, Bell, Handshake, TrendingDown } from 'lucide-react';
import { GullakArt, SpendShieldLogo } from './BrandIcons';

interface OnboardingOverlayProps {
  open: boolean;
  onFinish: () => void;
}

const SLIDES = [
  {
    title: 'Every rupee matters. Save consciously.',
    body: 'SpendShield brings the warmth of the traditional clay Gullak to your everyday money — helping you track balances, bills, and dreams in one calm app.',
    useImage: true,
    accent: '#1E3FB8',
  },
  {
    title: 'Spot money leaks without guilt.',
    body: 'Separate essential bills like rent and groceries from frequent small orders on Zomato, Blinkit, or Uber — and turn those savings straight into goals.',
    Icon: TrendingDown,
    accent: '#2F5BEA',
  },
  {
    title: 'Never miss a renewal or forget a loan.',
    body: 'Keep an honest eye on UPI AutoPay subscriptions and a permanent personal ledger for money lent to or borrowed from friends and colleagues.',
    Icons: [Bell, Handshake],
    accent: '#3E8763',
  },
];

export function OnboardingOverlay({ open, onFinish }: OnboardingOverlayProps) {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const slide = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to SpendShield"
    >
      <div className="w-full max-w-[400px] rounded-[28px] bg-[#F4F6F9] border border-[#E3E8EF] p-6 text-center shadow-[0_24px_60px_-16px_rgba(41,37,34,0.4)] animate-sheet-up">
        <div className="flex items-center justify-center gap-2 mb-5">
          <SpendShieldLogo size={34} />
          <span className="font-serif font-bold text-[20px] text-[#0F172A]">SpendShield</span>
        </div>

        <div className="h-[175px] rounded-[22px] bg-[#F2F5FF] border border-[#D5DEFB] flex items-center justify-center mb-5 overflow-hidden">
          {slide.useImage ? (
            <GullakArt className="w-[162px] h-[162px]" />
          ) : slide.Icons ? (
            <div className="flex items-center gap-4">
              {slide.Icons.map((Ic, i) => (
                <div
                  key={i}
                  className="w-16 h-16 rounded-2xl bg-white border border-[#E3E8EF] flex items-center justify-center text-[#1E3FB8] shadow-sm"
                >
                  <Ic className="w-7 h-7" />
                </div>
              ))}
            </div>
          ) : slide.Icon ? (
            <div className="w-20 h-20 rounded-3xl bg-[#E4EAFE] text-[#1E3FB8] flex items-center justify-center">
              <slide.Icon className="w-10 h-10" />
            </div>
          ) : null}
        </div>

        <h2 className="font-serif text-[23px] font-semibold text-[#0F172A] leading-snug">
          {slide.title}
        </h2>
        <p className="text-[13.5px] text-[#475467] leading-relaxed mt-2">{slide.body}</p>

        {/* Dots */}
        <div className="flex items-center justify-center gap-1.5 my-5">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Slide ${i + 1}`}
              onClick={() => setStep(i)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                i === step ? 'w-6 bg-[#1E3FB8]' : 'w-2 bg-[#CDD1D9]'
              }`}
            />
          ))}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onFinish}
            className="px-4 py-2.5 rounded-xl text-[13.5px] font-semibold text-[#475467] hover:text-[#0F172A] cursor-pointer"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => (isLast ? onFinish() : setStep((s) => s + 1))}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E3FB8] hover:bg-[#142B85] text-white font-semibold text-[14px] py-2.5 cursor-pointer"
          >
            {isLast ? 'Open SpendShield' : 'Next'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
