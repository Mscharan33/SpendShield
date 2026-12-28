import React, { useEffect, useState } from 'react';
import { Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { Account, Transaction, UserPersona, UserProfile } from '../types';
import { Colors } from '../theme';
import { SheetModal, formStyles } from './ui';
import { confirmDestructive } from '../lib/confirm';
import { parseAmount } from '../lib/validate';
import { DEFAULT_CASH_REMINDER_HOUR, formatReminderHour } from '../lib/notifications';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  /** Used by Export my data. */
  transactions?: Transaction[];
  accounts?: Account[];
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

export function ProfileModal({
  open,
  onClose,
  profile,
  transactions = [],
  accounts = [],
  onUpdateProfile,
  onOpenAccounts,
  onLoadEmptyState,
  onResetDemoData,
  onShowOnboarding,
}: ProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [persona, setPersona] = useState<UserPersona>(profile.persona);
  const [monthlyBudget, setMonthlyBudget] = useState(String(profile.monthlyBudget));
  const [cashEnabled, setCashEnabled] = useState(profile.cashReminder?.enabled ?? true);
  const [cashHour, setCashHour] = useState(profile.cashReminder?.hour ?? DEFAULT_CASH_REMINDER_HOUR);

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setPersona(profile.persona);
    setMonthlyBudget(String(profile.monthlyBudget));
    setCashEnabled(profile.cashReminder?.enabled ?? true);
    setCashHour(profile.cashReminder?.hour ?? DEFAULT_CASH_REMINDER_HOUR);
  }, [open, profile]);

  function handleSave() {
    onUpdateProfile({
      ...profile,
      name: name.trim() || profile.name,
      persona,
      monthlyBudget: parseAmount(monthlyBudget) ?? profile.monthlyBudget,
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
      <View>
        <Text style={formStyles.label}>Your name</Text>
        <TextInput style={formStyles.input} value={name} onChangeText={setName} />
      </View>

      <View>
        <Text style={formStyles.label}>Profile type</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {PERSONAS.map((p) => (
            <TouchableOpacity
              key={p}
              onPress={() => setPersona(p)}
              style={[styles.pill, persona === p && styles.pillActive]}
            >
              <Text style={[styles.pillText, persona === p && styles.pillTextActive]}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View>
        <Text style={formStyles.label}>Monthly budget (₹)</Text>
        <TextInput
          style={formStyles.input}
          keyboardType="numeric"
          value={monthlyBudget}
          onChangeText={setMonthlyBudget}
        />
      </View>

      <View style={styles.reminderCard}>
        <View style={styles.reminderHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.reminderTitle}>Nightly cash check-in</Text>
            <Text style={styles.reminderSub}>
              Gentle nudge to log forgotten cash spends before bed.
            </Text>
          </View>
          <Switch
            value={cashEnabled}
            onValueChange={setCashEnabled}
            trackColor={{ false: '#D5DBE3', true: Colors.primaryTint }}
            thumbColor={cashEnabled ? Colors.primary : '#FFFFFF'}
            {...({ activeThumbColor: Colors.primary } as object)}
          />
        </View>
        {cashEnabled && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {[20, 21, 22, 23].map((h) => (
              <TouchableOpacity
                key={h}
                onPress={() => setCashHour(h)}
                style={[styles.pill, cashHour === h && styles.pillActive]}
              >
                <Text style={[styles.pillText, cashHour === h && styles.pillTextActive]}>
                  {formatReminderHour(h)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <TouchableOpacity onPress={handleSave} style={formStyles.primaryBtn}>
        <Text style={formStyles.primaryBtnText}>Save profile</Text>
      </TouchableOpacity>

      <View style={styles.divider} />

      <TouchableOpacity
        onPress={() => {
          onClose();
          onOpenAccounts();
        }}
        style={formStyles.secondaryBtn}
      >
        <Ionicons name="wallet-outline" size={16} color={Colors.inkSlate} />
        <Text style={formStyles.secondaryBtnText}>Manage linked accounts</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => {
          onClose();
          onShowOnboarding();
        }}
        style={formStyles.secondaryBtn}
      >
        <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
        <Text style={formStyles.secondaryBtnText}>Replay welcome tour</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() =>
          confirmDestructive(
            'Restore sample data?',
            'Everything you have entered will be replaced by sample data. This cannot be undone.',
            'Replace',
            () => {
              onResetDemoData();
              onClose();
            }
          )
        }
        style={formStyles.secondaryBtn}
      >
        <Ionicons name="refresh-outline" size={16} color={Colors.emerald} />
        <Text style={formStyles.secondaryBtnText}>Restore sample data</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() =>
          confirmDestructive(
            'Clear all data?',
            'All accounts, transactions, goals, subscriptions and loans will be erased. This cannot be undone.',
            'Erase',
            () => {
              onLoadEmptyState();
              onClose();
            }
          )
        }
        style={[formStyles.secondaryBtn, { borderColor: '#FECDD3', backgroundColor: Colors.roseSoft }]}
      >
        <Ionicons name="trash-outline" size={16} color={Colors.roseDark} />
        <Text style={[formStyles.secondaryBtnText, { color: Colors.roseDark }]}>
          Clear to empty state
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={async () => {
          const names = new Map(accounts.map((a) => [a.id, a.name]));
          const cell = (v: string | number | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;
          const rows = [...transactions]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((t) =>
              [t.date, t.type, t.amount, t.merchant, t.category, names.get(t.accountId) ?? '', t.paymentMethod, t.note]
                .map(cell)
                .join(',')
            );
          const csv = ['Date,Type,Amount,Merchant,Category,Account,Method,Note', ...rows].join('\n');
          try {
            await Share.share({ title: 'SpendShield transactions', message: csv });
          } catch {
            // The user closed the share sheet.
          }
        }}
        disabled={transactions.length === 0}
        style={[formStyles.secondaryBtn, transactions.length === 0 && { opacity: 0.5 }]}
      >
        <Ionicons name="download-outline" size={16} color={Colors.ink} />
        <Text style={formStyles.secondaryBtnText}>Export my data (CSV)</Text>
      </TouchableOpacity>

      <Text style={styles.privacy}>
        Your ledger stays on this phone. Only what you ask the AI coach, Smart Fill or voice features to
        process is sent to Sarvam AI.
      </Text>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  privacy: { fontSize: 11.5, lineHeight: 16, color: Colors.muted, textAlign: 'center', marginTop: 4 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surfacePill,
  },
  pillActive: { backgroundColor: Colors.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: '#475467' },
  pillTextActive: { color: '#FFFFFF' },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSlate,
    marginVertical: 6,
  },
  reminderCard: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reminderTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.ink,
  },
  reminderSub: {
    fontSize: 11.5,
    color: Colors.muted,
    marginTop: 2,
    lineHeight: 16,
  },
});
