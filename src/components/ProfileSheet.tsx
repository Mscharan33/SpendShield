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

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setPersona(profile.persona);
    setMonthlyBudget(String(profile.monthlyBudget));
  }, [open, profile]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onUpdateProfile({
      ...profile,
      name: name.trim() || 'Sai',
      persona,
      monthlyBudget: Math.max(1000, Number(monthlyBudget) || 30000),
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

        <button type="submit" className={`${primaryBtnCls} w-full`}>
          Save profile
        </button>
      </form>

      <div className="mt-5 pt-4 border-t border-[#E8E1D9] space-y-2">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenAccounts();
          }}
          className={`${secondaryBtnCls} w-full justify-start`}
        >
          <Wallet className="w-4 h-4 text-[#9E4529]" />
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
          <RefreshCcw className="w-4 h-4 text-[#4A6440]" />
          Restore realistic sample data
        </button>
        <button
          type="button"
          onClick={() => {
            onLoadEmptyState();
            onClose();
          }}
          className="w-full inline-flex items-center justify-start gap-2 rounded-xl border border-[#E8C8C3] bg-[#FBECE9] text-[#B43C2E] font-semibold text-[14px] px-4 py-2.5 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          Clear data (preview empty states)
        </button>
      </div>

      <p className="text-[11px] text-[#7A6F66] text-center mt-4">
        MVP local persistence · Demo data only · No bank connections or secret keys in frontend
      </p>
    </SheetModal>
  );
}
