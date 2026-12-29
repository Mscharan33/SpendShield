import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { Account, SavingsGoal, Transaction, UserPersona, UserProfile } from '../types';
import { Colors } from '../theme';
import { AVATAR_COLORS, AVATAR_EMOJIS, Avatar, ScreenHeader, formStyles } from './ui';
import { deleteProfilePhoto, pickProfilePhoto, PhotoSource } from '../lib/photo';
import { computeGoalSaved, computeLoggingStreak } from '../lib/finance';
import { formatCompactINR, formatINR } from '../lib/format';
import { confirmAction, confirmDestructive } from '../lib/confirm';
import { parseAmount } from '../lib/validate';
import { canReadSms, requestSmsPermission } from '../lib/smsCapture';
import { DEFAULT_CASH_REMINDER_HOUR, formatReminderHour } from '../lib/notifications';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  transactions?: Transaction[];
  accounts?: Account[];
  goals?: SavingsGoal[];
  onUpdateProfile: (profile: UserProfile) => void;
  onScanSmsNow?: () => void;
  onOpenAccounts: () => void;
  onLoadEmptyState: () => void;
  onResetDemoData: () => void;
  onShowOnboarding: () => void;
}

const PERSONAS: UserPersona[] = ['College Student', 'Fresher', 'IT Employee', 'Working Professional'];

type View_ = 'main' | 'edit' | 'budget' | 'reminders' | 'data' | 'about';

const TITLES: Record<View_, string> = {
  main: 'Profile & Settings',
  edit: 'Edit profile',
  budget: 'Monthly budget',
  reminders: 'Reminders',
  data: 'Data and reset',
  about: 'About and privacy',
};

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function Row({
  icon,
  title,
  value,
  onPress,
  right,
  danger,
}: {
  icon: IconName;
  title: string;
  value?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity onPress={onPress} disabled={!onPress} style={styles.row} accessibilityRole="button">
      <View style={[styles.rowIcon, danger && { backgroundColor: Colors.roseSoft }]}>
        <Ionicons name={icon} size={18} color={danger ? Colors.roseDark : Colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, danger && { color: Colors.roseDark }]}>{title}</Text>
        {value ? (
          <Text style={styles.rowValue} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={Colors.mutedLight} /> : null)}
    </TouchableOpacity>
  );
}

/** Full-screen page shell used by the Profile tab. */
function ScreenShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.canvas }}
      contentContainerStyle={{ paddingBottom: 120 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title={title} />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 16 }}>{children}</View>
    </ScrollView>
  );
}

export function ProfileModal({
  open,
  onClose,
  profile,
  transactions = [],
  accounts = [],
  goals = [],
  onUpdateProfile,
  onScanSmsNow,
  onOpenAccounts,
  onLoadEmptyState,
  onResetDemoData,
  onShowOnboarding,
}: ProfileModalProps) {
  const [view, setView] = useState<View_>('main');
  const [name, setName] = useState(profile.name);
  const [persona, setPersona] = useState<UserPersona>(profile.persona);
  const [email, setEmail] = useState(profile.email ?? '');
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor ?? AVATAR_COLORS[0]);
  const [monthlyBudget, setMonthlyBudget] = useState(String(profile.monthlyBudget));
  const [photoUri, setPhotoUri] = useState<string | undefined>(profile.photoUri);
  const [emoji, setEmoji] = useState<string | undefined>(profile.avatarEmoji);
  const [error, setError] = useState('');

  const cashEnabled = profile.cashReminder?.enabled ?? true;
  const cashHour = profile.cashReminder?.hour ?? DEFAULT_CASH_REMINDER_HOUR;

  useEffect(() => {
    if (!open) {
      setView('main');
      return;
    }
    setView('main');
    setName(profile.name);
    setPersona(profile.persona);
    setEmail(profile.email ?? '');
    setPhone(profile.phone ?? '');
    setAvatarColor(profile.avatarColor ?? AVATAR_COLORS[0]);
    setMonthlyBudget(String(profile.monthlyBudget));
    setPhotoUri(profile.photoUri);
    setEmoji(profile.avatarEmoji);
    setError('');
    // Only when the sheet opens: later profile changes must not discard what is being typed.
  }, [open]);

  function goTo(next: View_) {
    setError('');
    setView(next);
  }

  function saveEdit(confirmed = false) {
    const cleanEmail = email.trim();
    const cleanPhone = phone.replace(/[^\d+]/g, '');
    if (!name.trim()) return setError('Please enter your name.');
    if (cleanEmail && !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return setError('Enter a valid email address, or leave it empty.');
    }
    if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 10) {
      return setError('Enter a 10-digit mobile number, or leave it empty.');
    }
    if (!confirmed) {
      confirmAction('Save profile changes?', 'Your name, picture and details will be updated.', 'Save', () => saveEdit(true));
      return;
    }
    // A picture that was replaced or removed no longer needs to be kept.
    if (profile.photoUri && profile.photoUri !== photoUri) deleteProfilePhoto(profile.photoUri);
    onUpdateProfile({
      ...profile,
      name: name.trim(),
      persona,
      avatarColor,
      photoUri,
      avatarEmoji: photoUri ? undefined : emoji,
      email: cleanEmail || undefined,
      phone: cleanPhone || undefined,
    });
    setView('main');
  }

  async function choosePhoto(source: PhotoSource) {
    setError('');
    try {
      const uri = await pickProfilePhoto(source);
      if (uri) {
        // A photo chosen but not saved yet is dropped if another one replaces it.
        if (photoUri && photoUri !== profile.photoUri) deleteProfilePhoto(photoUri);
        setPhotoUri(uri);
        setEmoji(undefined);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open your photos. Try again.');
    }
  }

  async function toggleSmsCapture(next: boolean) {
    if (next) {
      const ok = await requestSmsPermission();
      if (!ok) {
        setError('Allow SMS access to turn this on. You can change it in your phone settings.');
        return;
      }
    }
    setError('');
    // The first scan looks back one week; later scans start where the last one ended.
    onUpdateProfile({
      ...profile,
      smsCapture: { enabled: next, lastScanAt: next ? Date.now() - 7 * 24 * 3600 * 1000 : undefined },
    });
    if (next && onScanSmsNow) onScanSmsNow();
  }

  function saveBudget(confirmed = false) {
    const value = parseAmount(monthlyBudget);
    if (!value) return setError('Enter a monthly budget of at least ₹1.');
    if (!confirmed) {
      confirmAction(
        'Change monthly budget?',
        `Your budget changes from ${formatINR(profile.monthlyBudget)} to ${formatINR(value)}.`,
        'Change',
        () => saveBudget(true)
      );
      return;
    }
    onUpdateProfile({ ...profile, monthlyBudget: value });
    setView('main');
  }

  function setReminder(next: { enabled?: boolean; hour?: number }) {
    onUpdateProfile({
      ...profile,
      cashReminder: { ...profile.cashReminder, enabled: cashEnabled, hour: cashHour, ...next },
    });
  }

  async function exportCsv() {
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
  }

  const memberSince = new Date(`${profile.joinedDate}T00:00:00`).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
  const streak = computeLoggingStreak(transactions);
  const saved = goals.reduce((sum, g) => sum + computeGoalSaved(g), 0);
  const stats = [
    { label: 'Entries', value: String(transactions.length) },
    { label: 'Day streak', value: String(streak) },
    { label: 'Saved', value: formatCompactINR(saved) },
  ];

  const back = (
    <TouchableOpacity onPress={() => goTo('main')} style={styles.back} accessibilityRole="button">
      <Ionicons name="chevron-back" size={18} color={Colors.primary} />
      <Text style={styles.backText}>Profile</Text>
    </TouchableOpacity>
  );

  return (
    <ScreenShell title={view === 'main' ? 'Profile' : TITLES[view]}>
      {view === 'main' && (
        <>
          <View style={styles.hero}>
            <View style={styles.heroAvatarRing}>
              <Avatar name={profile.name} color={profile.avatarColor} photoUri={profile.photoUri} emoji={profile.avatarEmoji} size={84} />
            </View>
            <Text style={styles.heroName} numberOfLines={1}>
              {profile.name}
            </Text>
            <Text style={styles.heroMeta} numberOfLines={1}>
              {profile.persona} · since {memberSince}
            </Text>
            {profile.email || profile.phone ? (
              <Text style={styles.heroMeta} numberOfLines={1}>
                {profile.email ?? profile.phone}
              </Text>
            ) : null}
            <TouchableOpacity onPress={() => goTo('edit')} style={styles.heroEdit} accessibilityRole="button">
              <Ionicons name="create-outline" size={15} color={Colors.primaryDark} />
              <Text style={styles.editChipText}>Edit profile</Text>
            </TouchableOpacity>
            <View style={styles.heroStats}>
              {stats.map((st, i) => (
                <View key={st.label} style={[styles.heroStat, i > 0 && styles.heroStatDivider]}>
                  <Text style={styles.heroStatValue}>{st.value}</Text>
                  <Text style={styles.heroStatLabel}>{st.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.group}>
            <Row icon="wallet-outline" title="Monthly budget" value={formatINR(profile.monthlyBudget)} onPress={() => goTo('budget')} />
            <Row
              icon="moon-outline"
              title="Nightly cash check-in"
              value={cashEnabled ? `On · ${formatReminderHour(cashHour)}` : 'Off'}
              onPress={() => goTo('reminders')}
            />
            {canReadSms && (
              <>
                <Row
                  icon="chatbubble-ellipses-outline"
                  title="Auto-capture bank SMS"
                  value={profile.smsCapture?.enabled ? 'On · suggests entries when you open the app' : 'Off'}
                  right={
                    <Switch
                      value={Boolean(profile.smsCapture?.enabled)}
                      onValueChange={toggleSmsCapture}
                      trackColor={{ false: '#D5DBE3', true: Colors.primaryTint }}
                      thumbColor={profile.smsCapture?.enabled ? Colors.primary : '#FFFFFF'}
                    />
                  }
                />
                {profile.smsCapture?.enabled && onScanSmsNow && (
                  <Row
                    icon="scan-outline"
                    title="Scan bank messages now"
                    value="Checks the last 30 days on this phone"
                    onPress={onScanSmsNow}
                  />
                )}
              </>
            )}
            <Row
              icon="business-outline"
              title="Linked accounts"
              value={`${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`}
              onPress={onOpenAccounts}
            />
          </View>

          <View style={styles.group}>
            <Row icon="download-outline" title="Export my data (CSV)" onPress={transactions.length ? exportCsv : undefined} />
            <Row
              icon="play-circle-outline"
              title="Replay welcome tour"
              onPress={() => {
                onClose();
                onShowOnboarding();
              }}
            />
            <Row icon="server-outline" title="Data and reset" onPress={() => goTo('data')} />
            <Row icon="shield-checkmark-outline" title="About and privacy" onPress={() => goTo('about')} />
          </View>
        </>
      )}

      {view === 'edit' && (
        <>
          {back}
          <View style={{ alignItems: 'center', gap: 12 }}>
            <Avatar name={name || profile.name} color={avatarColor} photoUri={photoUri} emoji={emoji} size={96} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              <TouchableOpacity onPress={() => choosePhoto('library')} style={styles.photoBtn} accessibilityRole="button">
                <Ionicons name="image-outline" size={16} color={Colors.primary} />
                <Text style={styles.photoBtnText}>Choose photo</Text>
              </TouchableOpacity>
              {Platform.OS !== 'web' && (
                <TouchableOpacity onPress={() => choosePhoto('camera')} style={styles.photoBtn} accessibilityRole="button">
                  <Ionicons name="camera-outline" size={16} color={Colors.primary} />
                  <Text style={styles.photoBtnText}>Take photo</Text>
                </TouchableOpacity>
              )}
              {(photoUri || emoji) && (
                <TouchableOpacity
                  onPress={() => {
                    setPhotoUri(undefined);
                    setEmoji(undefined);
                  }}
                  style={styles.photoBtn}
                  accessibilityRole="button"
                >
                  <Ionicons name="close-circle-outline" size={16} color={Colors.muted} />
                  <Text style={[styles.photoBtnText, { color: Colors.muted }]}>Use initials</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
          <View>
            <Text style={formStyles.label}>Or pick an animated avatar</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {AVATAR_EMOJIS.map((e) => (
                <TouchableOpacity
                  key={e}
                  onPress={() => {
                    setEmoji(e);
                    setPhotoUri(undefined);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Animated avatar ${e}`}
                  style={[styles.emojiCell, !photoUri && emoji === e && styles.emojiCellActive]}
                >
                  <Avatar name="" color={avatarColor} emoji={e} size={52} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View>
            <Text style={formStyles.label}>Your name</Text>
            <TextInput style={formStyles.input} value={name} onChangeText={setName} maxLength={30} autoCapitalize="words" />
          </View>
          <View>
            <Text style={formStyles.label}>Avatar colour</Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {AVATAR_COLORS.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setAvatarColor(c)}
                  accessibilityRole="button"
                  accessibilityLabel={`Avatar colour ${c}`}
                  style={[styles.swatch, { backgroundColor: c }, avatarColor === c && styles.swatchActive]}
                >
                  {avatarColor === c ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View>
            <Text style={formStyles.label}>Profile type</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {PERSONAS.map((p) => (
                <TouchableOpacity key={p} onPress={() => setPersona(p)} style={[styles.pill, persona === p && styles.pillActive]}>
                  <Text style={[styles.pillText, persona === p && styles.pillTextActive]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View>
            <Text style={formStyles.label}>Email (optional)</Text>
            <TextInput
              style={formStyles.input}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setError('');
              }}
              placeholder="you@example.com"
              placeholderTextColor={Colors.mutedLight}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <View>
            <Text style={formStyles.label}>Mobile (optional)</Text>
            <TextInput
              style={formStyles.input}
              value={phone}
              onChangeText={(v) => {
                setPhone(v);
                setError('');
              }}
              placeholder="+91 98765 43210"
              placeholderTextColor={Colors.mutedLight}
              keyboardType="phone-pad"
              maxLength={16}
            />
            <Text style={styles.hint}>Stays on this phone. Used only to identify you in the app.</Text>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity onPress={() => saveEdit()} style={formStyles.primaryBtn}>
            <Text style={formStyles.primaryBtnText}>Save</Text>
          </TouchableOpacity>
        </>
      )}

      {view === 'budget' && (
        <>
          {back}
          <View>
            <Text style={formStyles.label}>Monthly spending budget (₹)</Text>
            <TextInput
              style={formStyles.input}
              keyboardType="numeric"
              value={monthlyBudget}
              onChangeText={(v) => {
                setMonthlyBudget(v);
                setError('');
              }}
              maxLength={9}
            />
            <Text style={styles.hint}>Home shows how much of this is left each month.</Text>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity onPress={() => saveBudget()} style={formStyles.primaryBtn}>
            <Text style={formStyles.primaryBtnText}>Save</Text>
          </TouchableOpacity>
        </>
      )}

      {view === 'reminders' && (
        <>
          {back}
          <View style={styles.group}>
            <Row
              icon="moon-outline"
              title="Nightly cash check-in"
              value="A gentle nudge to log forgotten cash spends."
              right={
                <Switch
                  value={cashEnabled}
                  onValueChange={(v) => setReminder({ enabled: v })}
                  trackColor={{ false: '#D5DBE3', true: Colors.primaryTint }}
                  thumbColor={cashEnabled ? Colors.primary : '#FFFFFF'}
                  {...({ activeThumbColor: Colors.primary } as object)}
                />
              }
            />
          </View>
          {cashEnabled && (
            <View>
              <Text style={formStyles.label}>Remind me at</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[20, 21, 22, 23].map((h) => (
                  <TouchableOpacity key={h} onPress={() => setReminder({ hour: h })} style={[styles.pill, cashHour === h && styles.pillActive]}>
                    <Text style={[styles.pillText, cashHour === h && styles.pillTextActive]}>{formatReminderHour(h)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </>
      )}

      {view === 'data' && (
        <>
          {back}
          <View style={styles.group}>
            <Row
              icon="refresh-outline"
              title="Restore sample data"
              value="Replace everything with example entries."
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
            />
            <Row
              icon="trash-outline"
              title="Clear to empty state"
              value="Erase all entries and start fresh."
              danger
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
            />
          </View>
        </>
      )}

      {view === 'about' && (
        <>
          {back}
          <Text style={styles.aboutTitle}>SpendShield 1.0</Text>
          <Text style={styles.aboutText}>Made in India, for everyday money: spends, savings goals, recurring payments and loans in one place.</Text>
          <Text style={styles.aboutTitle}>Your privacy</Text>
          <Text style={styles.aboutText}>
            Your ledger stays on this phone. Only what you ask the AI coach, Smart Fill or voice features to process
            is sent to Sarvam AI: your question and a short summary for the coach, the text you type for Smart Fill,
            or the recording you make.
          </Text>
        </>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  screenTitle: { fontSize: 26, fontWeight: '800', color: Colors.ink, letterSpacing: -0.5 },
  hero: { backgroundColor: Colors.primary, borderRadius: 24, padding: 20, alignItems: 'center' },
  heroAvatarRing: { padding: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.25)', marginBottom: 12 },
  heroName: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  heroMeta: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 3 },
  heroEdit: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, marginTop: 14 },
  heroStats: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 18, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 16, paddingVertical: 12 },
  heroStat: { flex: 1, alignItems: 'center' },
  heroStatDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.25)' },
  heroStatValue: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroStatLabel: { fontSize: 11.5, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  identityName: { fontSize: 20, fontWeight: '800', color: Colors.ink, letterSpacing: -0.3 },
  identityMeta: { fontSize: 12.5, color: Colors.muted, marginTop: 2 },
  editChip: { backgroundColor: Colors.primaryTint, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  editChipText: { color: Colors.primaryDark, fontSize: 13, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: Colors.surfaceMuted, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, paddingVertical: 12 },
  statValue: { fontSize: 17, fontWeight: '800', color: Colors.ink },
  statLabel: { fontSize: 11.5, color: Colors.muted, marginTop: 2 },
  group: { borderWidth: 1, borderColor: Colors.border, borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  rowIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14.5, fontWeight: '600', color: Colors.ink },
  rowValue: { fontSize: 12.5, color: Colors.muted, marginTop: 2 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginLeft: -4 },
  backText: { color: Colors.primary, fontSize: 14, fontWeight: '600' },
  pill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: Colors.surfacePill },
  pillActive: { backgroundColor: Colors.primary },
  pillText: { fontSize: 12.5, fontWeight: '600', color: '#475467' },
  pillTextActive: { color: '#FFFFFF' },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: Colors.border, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  photoBtnText: { color: Colors.primary, fontSize: 13, fontWeight: '700' },
  emojiCell: { padding: 3, borderRadius: 999, borderWidth: 2, borderColor: 'transparent' },
  emojiCellActive: { borderColor: Colors.primary },
  swatch: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  swatchActive: { borderWidth: 3, borderColor: Colors.primaryTint },
  hint: { fontSize: 11.5, color: Colors.muted, marginTop: 6 },
  error: { color: Colors.roseDark, fontSize: 12.5, fontWeight: '600' },
  aboutTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink, marginTop: 4 },
  aboutText: { fontSize: 13.5, lineHeight: 20, color: Colors.inkSecondary },
});
