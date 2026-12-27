import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UserPersona, UserProfile } from '../types';
import { Colors } from '../theme';
import { SheetModal, formStyles } from './ui';
import { confirmDestructive } from '../lib/confirm';
import { parseAmount } from '../lib/validate';

interface ProfileModalProps {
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

export function ProfileModal({
  open,
  onClose,
  profile,
  onUpdateProfile,
  onOpenAccounts,
  onLoadEmptyState,
  onResetDemoData,
  onShowOnboarding,
}: ProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [persona, setPersona] = useState<UserPersona>(profile.persona);
  const [monthlyBudget, setMonthlyBudget] = useState(String(profile.monthlyBudget));

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setPersona(profile.persona);
    setMonthlyBudget(String(profile.monthlyBudget));
  }, [open, profile]);

  function handleSave() {
    onUpdateProfile({
      ...profile,
      name: name.trim() || profile.name,
      persona,
      monthlyBudget: parseAmount(monthlyBudget) ?? profile.monthlyBudget,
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
        <Ionicons name="information-circle-outline" size={16} color={Colors.terracotta} />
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
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surfacePill,
  },
  pillActive: { backgroundColor: Colors.terracotta },
  pillText: { fontSize: 12, fontWeight: '600', color: '#4A4E55' },
  pillTextActive: { color: '#FFFFFF' },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSlate,
    marginVertical: 6,
  },
});
