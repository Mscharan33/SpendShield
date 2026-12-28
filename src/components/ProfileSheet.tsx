import React, { useEffect, useState } from 'react';
import { RefreshCcw, Sparkles, Trash2, Wallet } from 'lucide-react';
import { UserPersona, UserProfile } from '../types';
import { SheetModal, inputCls, labelCls, primaryBtnCls, secondaryBtnCls } from './SheetModal';

interface ProfileSheetProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  onUpdateProfile: (profile: UserProfile) => void;
  onOpenAccounts: () => void;
  onLoadEmptyState: () => void;
  onResetDemoData: () => void;
  onShowOnboarding: () => void;
}

const PERSONAS: UserPersona[] = [
  'College Student',
  'Fresher',
  'IT Employee',
  'Working Professional',
];

export function ProfileSheet({
  open,
  onClose,
  profile,
  onUpdateProfile,
  onOpenAccounts,
  onLoadEmptyState,
  onResetDemoData,
  onShowOnboarding,
}: ProfileSheetProps) {
  const [name, setName] = useState(profile.name);
  const [persona, setPersona] = useState<UserPersona>(profile.persona);
  const [monthlyBudget, setMonthlyBudget] = useState(String(profile.monthlyBudget));
  const [cashEnabled, setCashEnabled] = useState(profile.cashReminder?.enabled ?? true);
  const [cashHour, setCashHour] = useState(profile.cashReminder?.hour ?? 21);

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setPersona(profile.persona);
    setMonthlyBudget(String(profile.monthlyBudget));
    setCashEnabled(profile.cashReminder?.enabled ?? true);
    setCashHour(profile.cashReminder?.hour ?? 21);
  }, [open, profile]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onUpdateProfile({
      ...profile,
      name: name.trim() || 'Sai',
      persona,
      monthlyBudget: Math.max(1000, Number(monthlyBudget) || 30000),
      cashReminder: {
        ...profile.cashReminder,
        enabled: cashEnabled,
        hour: cashHour,
      },
    });
    onClose();
  }

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Profile & Settings"
      subtitle="Personalize SpendShield for your daily money rhythm."
    >
      <form onSubmit={handleSave} className="space-y-3.5">
        <div>
          <label className={labelCls} htmlFor="pf-name">Your name</label>
          <input
            id="pf-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="pf-persona">Profile type</label>
            <select
              id="pf-persona"
              value={persona}
              onChange={(e) => setPersona(e.target.value as UserPersona)}
              className={inputCls}
            >
              {PERSONAS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="pf-budget">Monthly budget (₹)</label>
            <input
              id="pf-budget"
              type="number"
              min="1000"
              step="500"
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E3E8EF] bg-[#F4F6F9] p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-bold text-[#0F172A]">Nightly cash check-in</p>
              <p className="text-[11px] text-[#656C7B] mt-0.5">
                Shows an evening prompt on Home if no cash spend is logged today.
              </p>
            </div>
            <label className="inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={cashEnabled}
                onChange={(e) => setCashEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-6 bg-[#C7CBD4] peer-checked:bg-[#2F5BEA] rounded-full relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:bg-white after:rounded-full after:transition-transform peer-checked:after:translate-x-4" />
            </label>
          </div>
          {cashEnabled && (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {[20, 21, 22, 23].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setCashHour(h)}
                  className={`px-3 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer transition-colors ${
                    cashHour === h
                      ? 'bg-[#2F5BEA] text-white'
                      : 'bg-white border border-[#E3E8EF] text-[#4B505B]'
                  }`}
                >
                  {h % 12 === 0 ? 12 : h % 12}:00 {h >= 12 ? 'PM' : 'AM'}
                </button>
              ))}
            </div>
          )}
        </div>

        <button type="submit" className={`${primaryBtnCls} w-full`}>
          Save profile
        </button>
      </form>

      <div className="mt-5 pt-4 border-t border-[#E3E8EF] space-y-2">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenAccounts();
          }}
          className={`${secondaryBtnCls} w-full justify-start`}
        >
          <Wallet className="w-4 h-4 text-[#1E3FB8]" />
          Manage bank accounts, cash & CSV import
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onShowOnboarding();
          }}
          className={`${secondaryBtnCls} w-full justify-start`}
        >
          <Sparkles className="w-4 h-4 text-[#D8A64E]" />
          Replay first-time welcome guide
        </button>
        <button
          type="button"
          onClick={() => {
            onResetDemoData();
            onClose();
          }}
          className={`${secondaryBtnCls} w-full justify-start`}
        >
          <RefreshCcw className="w-4 h-4 text-[#2F6B4F]" />
          Restore realistic sample data
        </button>
        <button
          type="button"
          onClick={() => {
            onLoadEmptyState();
            onClose();
          }}
          className="w-full inline-flex items-center justify-start gap-2 rounded-xl border border-[#E8C8C3] bg-[#FCECE9] text-[#B43C2E] font-semibold text-[14px] px-4 py-2.5 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          Clear data (preview empty states)
        </button>
      </div>

      <p className="text-[11px] text-[#656C7B] text-center mt-4">
        MVP local persistence · Demo data only · No bank connections or secret keys in frontend
      </p>
    </SheetModal>
  );
}
