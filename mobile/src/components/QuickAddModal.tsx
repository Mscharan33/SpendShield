import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Account, Transaction, TransactionType } from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/seed';
import { guessCategory } from '../lib/finance';
import { generateId, todayISO } from '../lib/format';
import { parseNaturalExpense } from '../lib/sarvam';
import { Colors } from '../theme';
import { SheetModal, formStyles } from './ui';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  defaultType?: TransactionType;
  editingTx?: Transaction | null;
  onSave: (tx: Transaction) => void;
  onDelete?: (txId: string) => void;
  onOpenAccounts: () => void;
}

const QUICK_MERCHANTS = ['Zomato', 'Swiggy', 'Blinkit', 'Uber', 'Amazon', 'Chai'];

export function QuickAddModal({
  open,
  onClose,
  accounts,
  defaultType = 'expense',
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

  async function handleAiParse() {
    if (!aiInput.trim()) return;
    setError('');
    setAiParsing(true);
    try {
      const draft = await parseNaturalExpense(aiInput);
      setType(draft.type);
      setAmount(String(draft.amount));
      setMerchant(draft.merchant);
      setCategory(draft.category);
      setIsNecessary(draft.isNecessary);
      setNote(draft.note ?? aiInput.trim());
      setAiInput('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sarvam parse failed.');
    } finally {
      setAiParsing(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setError('');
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
      setAccountId(accounts[0]?.id ?? '');
      setToAccountId(accounts[1]?.id ?? accounts[0]?.id ?? '');
      setPaymentMethod('UPI');
      setIsNecessary(false);
      setNote('');
    }
  }, [open, editingTx, defaultType, accounts]);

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

  function handleSubmit() {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter an amount greater than ₹0.');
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
    const fromName = accounts.find((a) => a.id === accountId)?.name ?? 'Account';
    const toName = accounts.find((a) => a.id === toAccountId)?.name ?? 'Account';
    const finalMerchant =
      type === 'transfer' ? `${fromName} → ${toName}` : merchant.trim() || category;

    onSave({
      id: editingTx?.id ?? generateId('tx'),
      type,
      amount: Math.round(num),
      date,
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

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {!editingTx && (
        <View style={styles.aiBox}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 }}>
            <Ionicons name="sparkles" size={13} color={Colors.terracotta} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: Colors.terracottaDark }}>
              Smart Fill with Sarvam 105B (English / Hinglish)
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TextInput
              style={[formStyles.input, { flex: 1, paddingVertical: 8, fontSize: 12.5 }]}
              placeholder='e.g. "Zomato pe 350 kharch kiye"'
              value={aiInput}
              onChangeText={setAiInput}
            />
            <TouchableOpacity
              onPress={handleAiParse}
              disabled={aiParsing || !aiInput.trim()}
              style={[styles.aiBtn, (aiParsing || !aiInput.trim()) && { opacity: 0.5 }]}
            >
              {aiParsing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' }}>Fill</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View>
        <Text style={formStyles.label}>Amount (₹)</Text>
        <TextInput
          style={[formStyles.input, { fontSize: 22, fontWeight: '800' }]}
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
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: Colors.terracottaDark }}>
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
            trackColor={{ false: '#CBD5E1', true: '#6EE7B7' }}
            thumbColor={isNecessary ? Colors.emerald : '#FFFFFF'}
          />
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        {editingTx && onDelete && (
          <TouchableOpacity
            onPress={() => {
              onDelete(editingTx.id);
              onClose();
            }}
            style={styles.deleteBtn}
          >
            <Ionicons name="trash-outline" size={18} color={Colors.roseDark} />
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={handleSubmit} style={[formStyles.primaryBtn, { flex: 1 }]}>
          <Text style={formStyles.primaryBtnText}>
            {editingTx ? 'Save changes' : 'Save transaction'}
          </Text>
        </TouchableOpacity>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    backgroundColor: '#EFEAE2',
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
    backgroundColor: Colors.terracotta,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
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
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.roseDark,
    backgroundColor: Colors.roseSoft,
    padding: 10,
    borderRadius: 12,
  },
  aiBox: {
    backgroundColor: Colors.terracottaSoft,
    borderWidth: 1,
    borderColor: Colors.terracottaBorder,
    borderRadius: 14,
    padding: 10,
  },
  aiBtn: {
    backgroundColor: Colors.terracotta,
    borderRadius: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
