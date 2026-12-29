import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { Account, Transaction, TransactionType } from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/seed';
import { guessCategory } from '../lib/finance';
import { generateId, todayISO } from '../lib/format';
import { isSarvamConfigured, parseNaturalExpense, transcribeAudio } from '../lib/sarvam';
import { parseExpenseOffline } from '../lib/localParse';
import { haptics } from '../lib/haptics';
import { MAX_RECORDING_MS, startRecording, stopRecording } from '../lib/audio';
import { Colors } from '../theme';
import { FormError, SheetModal, formStyles } from './ui';
import { confirmAction, confirmDestructive } from '../lib/confirm';
import { isValidISODate, parseAmount } from '../lib/validate';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  defaultType?: TransactionType;
  defaultPaymentMethod?: Transaction['paymentMethod'];
  editingTx?: Transaction | null;
  onSave: (tx: Transaction) => void;
  onDelete?: (txId: string) => void;
  onOpenAccounts: () => void;
}

const QUICK_MERCHANTS = ['Zomato', 'Swiggy', 'Blinkit', 'Uber', 'Amazon', 'Chai'];
const AI_EXAMPLES = ['Zomato pe 350 kharch kiye', 'Chai 25 cash', 'Salary 45000 received'];

export function QuickAddModal({
  open,
  onClose,
  accounts,
  defaultType = 'expense',
  defaultPaymentMethod,
  editingTx,
  onSave,
  onDelete,
  onOpenAccounts,
}: QuickAddModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<string>('Food & Dining');
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id ?? accounts[0]?.id ?? '');
  const [paymentMethod, setPaymentMethod] =
    useState<NonNullable<Transaction['paymentMethod']>>('UPI');
  const [isNecessary, setIsNecessary] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [aiInput, setAiInput] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [aiSuccess, setAiSuccess] = useState('');
  const [voice, setVoice] = useState<'idle' | 'starting' | 'recording' | 'transcribing'>('idle');
  const recordingRef = useRef<Awaited<ReturnType<typeof startRecording>> | null>(null);
  const recordingTimer = useRef<ReturnType<typeof setTimeout>>();
  const sarvamReady = isSarvamConfigured();
  // Bumped whenever the sheet reopens, so a slow AI reply cannot fill a different entry.
  const parseRequest = useRef(0);

  async function handleAiParse(sampleText?: string) {
    const raw = (sampleText ?? aiInput).trim();
    if (!raw || aiParsing) return;
    const requestId = ++parseRequest.current;
    setError('');
    setAiSuccess('');
    setAiParsing(true);
    try {
      const draft = await parseNaturalExpense(raw);
      if (requestId !== parseRequest.current) return;
      setType(draft.type);
      setAmount(String(draft.amount));
      setMerchant(draft.merchant);
      setCategory(draft.category);
      setIsNecessary(draft.isNecessary);
      if (draft.paymentMethod) {
        setPaymentMethod(draft.paymentMethod);
        if (draft.paymentMethod === 'Cash') {
          const cashAcc = accounts.find((a) => a.type === 'cash');
          if (cashAcc) setAccountId(cashAcc.id);
        }
      }
      setNote(draft.note ?? raw);
      setAiInput('');
      setAiSuccess(
        `Filled: ${draft.merchant} · ₹${draft.amount} · ${draft.category}${
          draft.paymentMethod ? ` · ${draft.paymentMethod}` : ''
        }`
      );
    } catch (e) {
      if (requestId !== parseRequest.current) return;
      // The AI could not be reached: read simple entries on the phone so the app still works.
      const offline = parseExpenseOffline(raw, guessCategory);
      if (offline) {
        setType(offline.type);
        setAmount(String(offline.amount));
        setMerchant(offline.merchant);
        setCategory(offline.category);
        setIsNecessary(offline.isNecessary);
        if (offline.paymentMethod) {
          setPaymentMethod(offline.paymentMethod);
          if (offline.paymentMethod === 'Cash') {
            const cashAcc = accounts.find((a) => a.type === 'cash');
            if (cashAcc) setAccountId(cashAcc.id);
          }
        }
        setNote(raw);
        setAiInput('');
        setAiSuccess(
          `AI unavailable, filled on your phone: ${offline.merchant} · ₹${offline.amount} · ${offline.category}. Please check it.`
        );
      } else {
        setError(e instanceof Error ? e.message : 'Sarvam parse failed.');
      }
    } finally {
      if (requestId === parseRequest.current) setAiParsing(false);
    }
  }

  /** Turns the microphone off and throws the audio away. */
  function discardRecording() {
    clearTimeout(recordingTimer.current);
    const recording = recordingRef.current;
    recordingRef.current = null;
    if (recording) stopRecording(recording).catch(() => {});
  }

  async function finishRecording() {
    clearTimeout(recordingTimer.current);
    const recording = recordingRef.current;
    if (!recording) return;
    recordingRef.current = null;
    const requestId = parseRequest.current;
    setVoice('transcribing');
    try {
      const transcript = await transcribeAudio(await stopRecording(recording));
      if (requestId !== parseRequest.current) return;
      setVoice('idle');
      setAiInput(transcript);
      await handleAiParse(transcript);
    } catch (e) {
      if (requestId !== parseRequest.current) return;
      setVoice('idle');
      setError(e instanceof Error ? e.message : 'Voice entry failed.');
    }
  }

  async function handleMic() {
    if (voice === 'recording') return finishRecording();
    if (voice !== 'idle' || aiParsing) return;
    const requestId = parseRequest.current;
    setError('');
    setAiSuccess('');
    setVoice('starting');
    try {
      const recording = await startRecording();
      recordingRef.current = recording;
      // The sheet may have closed while the permission prompt was up.
      if (requestId !== parseRequest.current) return discardRecording();
      setVoice('recording');
      recordingTimer.current = setTimeout(finishRecording, MAX_RECORDING_MS);
    } catch (e) {
      if (requestId !== parseRequest.current) return;
      setVoice('idle');
      setError(e instanceof Error ? e.message : 'Could not start the microphone.');
    }
  }

  useEffect(() => () => discardRecording(), []);

  useEffect(() => {
    parseRequest.current += 1;
    discardRecording();
    setVoice('idle');
    if (!open) return;
    setError('');
    setAiInput('');
    setAiSuccess('');
    setAiParsing(false);
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setMerchant(editingTx.merchant);
      setCategory(editingTx.category);
      setDate(editingTx.date);
      setAccountId(editingTx.accountId);
      setToAccountId(editingTx.toAccountId ?? accounts[1]?.id ?? '');
      setPaymentMethod(editingTx.paymentMethod ?? 'UPI');
      setIsNecessary(Boolean(editingTx.isNecessary));
      setNote(editingTx.note ?? '');
    } else {
      setType(defaultType);
      setAmount('');
      setMerchant('');
      setCategory(
        defaultType === 'income'
          ? 'Salary'
          : defaultType === 'transfer'
          ? 'Self Transfer'
          : 'Food & Dining'
      );
      setDate(todayISO());
      const preferredMethod = defaultPaymentMethod ?? 'UPI';
      const cashAcc =
        preferredMethod === 'Cash' ? accounts.find((a) => a.type === 'cash') : undefined;
      setAccountId(cashAcc?.id ?? accounts[0]?.id ?? '');
      setToAccountId(accounts[1]?.id ?? accounts[0]?.id ?? '');
      setPaymentMethod(preferredMethod);
      setIsNecessary(false);
      setNote('');
    }
  }, [open, editingTx, defaultType, defaultPaymentMethod, accounts]);

  function handleMerchantChange(val: string) {
    setMerchant(val);
    if (type === 'expense' && val.length >= 3) {
      const suggested = guessCategory(val);
      if ((EXPENSE_CATEGORIES as readonly string[]).includes(suggested)) {
        setCategory(suggested);
        if (['Rent & Housing', 'Bills & Utilities', 'Health', 'Education'].includes(suggested)) {
          setIsNecessary(true);
        }
      }
    }
  }

  function handleSubmit(confirmed = false) {
    const num = parseAmount(amount);
    if (num === null) {
      setError('Enter an amount of at least ₹1.');
      return;
    }
    if (accounts.length === 0) {
      setError('Add a bank account or cash wallet first.');
      return;
    }
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      setError('Choose two different accounts for a self-transfer.');
      return;
    }
    if (!isValidISODate(date.trim())) {
      setError('Enter the date as YYYY-MM-DD, e.g. 2026-01-31.');
      return;
    }
    if (!accounts.some((a) => a.id === accountId)) {
      setError('Choose an account for this entry.');
      return;
    }
    if (editingTx && !confirmed) {
      confirmAction(
        'Save changes?',
        'This updates the entry and your balances and totals.',
        'Save',
        () => handleSubmit(true)
      );
      return;
    }
    const fromName = accounts.find((a) => a.id === accountId)?.name ?? 'Account';
    const toName = accounts.find((a) => a.id === toAccountId)?.name ?? 'Account';
    const finalMerchant =
      type === 'transfer' ? `${fromName} → ${toName}` : merchant.trim() || category;

    onSave({
      ...editingTx,
      id: editingTx?.id ?? generateId('tx'),
      type,
      amount: num,
      date: date.trim(),
      time: editingTx?.time ?? new Date().toTimeString().slice(0, 5),
      merchant: finalMerchant,
      category: type === 'transfer' ? 'Self Transfer' : category,
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      paymentMethod,
      isNecessary: type === 'expense' ? isNecessary : undefined,
      note: note.trim() || undefined,
    });
    onClose();
  }

  const cats = type === 'income' ? [...INCOME_CATEGORIES] : [...EXPENSE_CATEGORIES];

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title={editingTx ? 'Edit transaction' : 'Quick add'}
      subtitle="Track expenses, income, or self-transfers."
    >
      {/* Type Segment */}
      <View style={styles.segment}>
        {(['expense', 'income', 'transfer'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => {
              setType(t);
              setCategory(t === 'income' ? 'Salary' : t === 'transfer' ? 'Self Transfer' : 'Food & Dining');
            }}
            style={[styles.segBtn, type === t && styles.segBtnActive]}
          >
            <Text style={[styles.segText, type === t && styles.segTextActive]}>
              {t === 'expense' ? 'Expense' : t === 'income' ? 'Income' : 'Transfer'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {!editingTx && (
        <View style={styles.aiBox}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 }}>
            <Ionicons name="create-outline" size={13} color={Colors.primary} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.primaryDark, flex: 1 }}>
              Smart Fill · type it the way you say it
            </Text>
          </View>
          {!sarvamReady && (
            <Text style={{ fontSize: 10.5, color: Colors.goldDark, marginBottom: 6, lineHeight: 14 }}>
              Add EXPO_PUBLIC_SARVAM_API_KEY in mobile/.env to enable live AI parsing.
            </Text>
          )}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TextInput
              style={[formStyles.input, { flex: 1, paddingVertical: 8, fontSize: 12.5 }]}
              placeholder='e.g. "Zomato pe 350 kharch kiye"'
              value={aiInput}
              onChangeText={setAiInput}
              editable={voice !== 'transcribing' && !aiParsing}
              returnKeyType="done"
              onSubmitEditing={() => handleAiParse()}
            />
            {sarvamReady && (
              <TouchableOpacity
                onPress={handleMic}
                disabled={voice === 'starting' || voice === 'transcribing' || aiParsing}
                style={[styles.micBtn, voice === 'recording' && styles.micBtnActive]}
                accessibilityRole="button"
                accessibilityLabel={voice === 'recording' ? 'Stop recording' : 'Speak an entry'}
              >
                {voice === 'transcribing' ? (
                  <ActivityIndicator size="small" color={Colors.primary} />
                ) : (
                  <Ionicons
                    name={voice === 'recording' ? 'stop' : 'mic-outline'}
                    size={18}
                    color={voice === 'recording' ? '#FFFFFF' : Colors.primary}
                  />
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => handleAiParse()}
              disabled={aiParsing || !aiInput.trim()}
              style={[styles.aiBtn, (aiParsing || !aiInput.trim()) && { opacity: 0.5 }]}
            >
              {aiParsing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' }}>Fill</Text>
              )}
            </TouchableOpacity>
          </View>
          {sarvamReady && (
            <Text style={styles.voiceHint} accessibilityLiveRegion="polite">
              {voice === 'recording'
                ? 'Listening… tap stop when you are done'
                : voice === 'transcribing'
                ? 'Writing it down with Saaras…'
                : 'Or tap the mic and say it. Your recording goes to Sarvam AI.'}
            </Text>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 7 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {AI_EXAMPLES.map((ex) => (
                <TouchableOpacity
                  key={ex}
                  disabled={aiParsing}
                  onPress={() => {
                    setAiInput(ex);
                    if (sarvamReady) handleAiParse(ex);
                  }}
                  style={styles.aiExampleChip}
                >
                  <Text style={styles.aiExampleText}>{ex}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
          {aiSuccess ? (
            <Text style={styles.aiSuccessText}>✓ {aiSuccess}</Text>
          ) : null}
        </View>
      )}

      <View>
        <Text style={formStyles.label}>Amount (₹)</Text>
        <TextInput
          style={[formStyles.input, { fontSize: 22, fontWeight: '700' }]}
          keyboardType="numeric"
          placeholder="0"
          value={amount}
          onChangeText={setAmount}
        />
      </View>

      {type !== 'transfer' && (
        <View>
          <Text style={formStyles.label}>Merchant / Description</Text>
          <TextInput
            style={formStyles.input}
            placeholder={type === 'income' ? 'e.g., Infosys Salary' : 'e.g., Zomato, Uber, Chai'}
            value={merchant}
            onChangeText={handleMerchantChange}
          />
          {type === 'expense' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {QUICK_MERCHANTS.map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => handleMerchantChange(m)}
                    style={styles.pill}
                  >
                    <Text style={styles.pillText}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          )}
        </View>
      )}

      {type !== 'transfer' && (
        <View>
          <Text style={formStyles.label}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {cats.map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setCategory(c)}
                  style={[styles.pill, category === c && styles.pillActive]}
                >
                  <Text style={[styles.pillText, category === c && styles.pillTextActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

      <View>
        <View style={styles.rowBetween}>
          <Text style={formStyles.label}>{type === 'transfer' ? 'From account' : 'Account'}</Text>
          <TouchableOpacity
            onPress={() => {
              onClose();
              onOpenAccounts();
            }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: Colors.primaryDark }}>
              Manage accounts
            </Text>
          </TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {accounts.map((a) => (
              <TouchableOpacity
                key={a.id}
                onPress={() => setAccountId(a.id)}
                style={[styles.pill, accountId === a.id && styles.pillActive]}
              >
                <Text style={[styles.pillText, accountId === a.id && styles.pillTextActive]}>
                  {a.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      {type === 'transfer' && (
        <View>
          <Text style={formStyles.label}>To account</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {accounts.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  onPress={() => setToAccountId(a.id)}
                  style={[styles.pill, toAccountId === a.id && styles.pillActive]}
                >
                  <Text style={[styles.pillText, toAccountId === a.id && styles.pillTextActive]}>
                    {a.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={formStyles.label}>Date (YYYY-MM-DD)</Text>
          <TextInput style={formStyles.input} value={date} onChangeText={setDate} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={formStyles.label}>Note (optional)</Text>
          <TextInput
            style={formStyles.input}
            placeholder="Add context"
            value={note}
            onChangeText={setNote}
          />
        </View>
      </View>

      {type === 'expense' && (
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: Colors.ink }}>
              Essential expense
            </Text>
            <Text style={{ fontSize: 11, color: Colors.muted }}>
              Excluded from money leak warnings
            </Text>
          </View>
          <Switch
            value={isNecessary}
            onValueChange={setIsNecessary}
            trackColor={{ false: '#D5DBE3', true: '#6EE7B7' }}
            thumbColor={isNecessary ? Colors.emerald : '#FFFFFF'}
          />
        </View>
      )}

      <FormError message={error} />

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        {editingTx && onDelete && (
          <TouchableOpacity
            onPress={() =>
              confirmDestructive(
                'Delete transaction?',
                `${editingTx.merchant} will be removed and balances recalculated.`,
                'Delete',
                () => {
                  onDelete(editingTx.id);
                  onClose();
                }
              )
            }
            style={styles.deleteBtn}
            accessibilityRole="button"
            accessibilityLabel="Delete transaction"
          >
            <Ionicons name="trash-outline" size={18} color={Colors.roseDark} />
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={() => handleSubmit()} style={[formStyles.primaryBtn, { flex: 1 }]}>
          <Text style={formStyles.primaryBtnText}>
            {editingTx ? 'Save changes' : 'Save transaction'}
          </Text>
        </TouchableOpacity>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  micBtn: { width: 40, borderRadius: 10, borderWidth: 1, borderColor: Colors.primary, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  micBtnActive: { backgroundColor: Colors.rose, borderColor: Colors.rose },
  voiceHint: { fontSize: 11, color: Colors.muted, marginTop: 6 },
  segment: {
    flexDirection: 'row',
    backgroundColor: '#EDF0F5',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  segText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.muted,
  },
  segTextActive: {
    color: Colors.ink,
    fontWeight: '700',
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surfacePill,
  },
  pillActive: {
    backgroundColor: Colors.primary,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475467',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.borderSlate,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  deleteBtn: {
    width: 48,
    borderRadius: 16,
    backgroundColor: '#FCECE9',
    borderWidth: 1,
    borderColor: '#E8C8C3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBox: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderRadius: 14,
    padding: 10,
  },
  aiBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiExampleChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  aiExampleText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
  aiSuccessText: {
    marginTop: 7,
    fontSize: 11,
    fontWeight: '700',
    color: Colors.emerald,
  },
});
