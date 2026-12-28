import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { Account, AccountPurpose, AccountType, AppState, Transaction } from '../types';
import {
  computeAccountBalance,
  isHeaderLine,
  parseBankStatementCSV,
  ParsedCSVRow,
} from '../lib/finance';
import { SAMPLE_BANK_MESSAGES, parseBankMessages } from '../lib/bankMessages';
import { todayISO } from '../lib/format';
import { formatINR, generateId } from '../lib/format';
import { Colors } from '../theme';
import { FormError, SheetModal, formStyles } from './ui';
import { confirmDestructive } from '../lib/confirm';

interface AccountsModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  onAddAccount: (acc: Account) => void;
  onDeleteAccount: (id: string) => void;
  onImportTransactions: (txs: Transaction[]) => void;
  onToast: (message: string) => void;
}

const PURPOSES: AccountPurpose[] = ['Salary', 'Daily UPI', 'Savings', 'Pocket Money', 'Cash Wallet', 'Bills & Mandates'];

const SAMPLE_CSV = `Date,Description,Amount,Type
2026-12-20,Zomato Order,345,DR
2026-12-21,Blinkit Groceries,490,DR
2026-12-22,Uber Ride,280,DR
2026-12-23,Freelance Design Payout,3500,CR`;

export function AccountsModal({
  open,
  onClose,
  state,
  onAddAccount,
  onDeleteAccount,
  onImportTransactions,
  onToast,
}: AccountsModalProps) {
  const [tab, setTab] = useState<'list' | 'add' | 'import'>('list');
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [lastFour, setLastFour] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [purpose, setPurpose] = useState<AccountPurpose>('Daily UPI');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [csvText, setCsvText] = useState('');
  const [importAccountId, setImportAccountId] = useState(state.accounts[0]?.id ?? '');
  const [addError, setAddError] = useState('');
  const csvRows = useMemo<ParsedCSVRow[]>(() => parseBankStatementCSV(csvText), [csvText]);
  // Not a CSV? Treat the paste as bank SMS or UPI alerts, read on this phone.
  const messageRows = useMemo<ParsedCSVRow[]>(
    () => (csvRows.length === 0 ? parseBankMessages(csvText, todayISO()) : []),
    [csvText, csvRows.length]
  );
  const fromMessages = csvRows.length === 0 && messageRows.length > 0;
  const parsedRows = fromMessages ? messageRows : csvRows;
  // The chosen account may have been deleted since it was picked.
  const targetAccountId = state.accounts.some((a) => a.id === importAccountId)
    ? importAccountId
    : state.accounts[0]?.id;

  // Skip rows already in this account, so pasting a statement twice cannot double count.
  // Each existing entry cancels only one matching row: two identical purchases are both real.
  const newRows = useMemo(() => {
    const key = (t: { type: string; date: string; amount: number; merchant: string }) =>
      `${t.type}|${t.date}|${t.amount}|${t.merchant.toLowerCase()}`;
    const existing = new Map<string, number>();
    for (const t of state.transactions) {
      // Only earlier imports count: a hand-typed entry is not proof the row is a repeat.
      if (t.accountId !== targetAccountId || !t.imported) continue;
      existing.set(key(t), (existing.get(key(t)) ?? 0) + 1);
    }
    return parsedRows.filter((r) => {
      const left = existing.get(key(r)) ?? 0;
      if (left > 0) existing.set(key(r), left - 1);
      return left === 0;
    });
  }, [parsedRows, state.transactions, targetAccountId]);
  const duplicateCount = parsedRows.length - newRows.length;
  const unreadCount = fromMessages
    ? 0
    : Math.max(
    0,
    csvText.split(/\r?\n/).filter((l) => l.trim() && !isHeaderLine(l)).length -
      parsedRows.length
  );

  function handleImportCommit() {
    if (!targetAccountId || newRows.length === 0) return;
    const newTxs: Transaction[] = newRows.map((row) => ({
      id: generateId('imp'),
      type: row.type,
      amount: row.amount,
      date: row.date,
      merchant: row.merchant,
      category: row.category,
      accountId: targetAccountId,
      isNecessary: ['Groceries', 'Rent & Housing', 'Bills & Utilities', 'Health'].includes(
        row.category
      ),
      paymentMethod: /upi|vpa/i.test(row.raw) ? 'UPI' : 'NetBanking',
      imported: true,
    }));
    onImportTransactions(newTxs);
    setCsvText('');
    setTab('list');
    onToast(`Imported ${newTxs.length} transactions`);
  }

  function handleAdd() {
    if (!name.trim()) {
      setAddError('Give the account a name.');
      return;
    }
    const balance = Number(openingBalance.replace(/[₹,\s]/g, '') || '0');
    if (!Number.isFinite(balance)) {
      setAddError('Opening balance must be a number.');
      return;
    }
    setAddError('');
    onAddAccount({
      id: generateId('acc'),
      name: name.trim(),
      institution: institution.trim() || (type === 'cash' ? 'Physical Cash' : 'Bank'),
      lastFour: lastFour.trim().slice(-4) || undefined,
      type,
      purpose,
      openingBalance: balance,
      color: type === 'cash' ? '#D8A64E' : type === 'wallet' ? '#66845A' : '#2F5BEA',
    });
    onToast(`Added account "${name.trim()}"`);
    setName('');
    setInstitution('');
    setLastFour('');
    setOpeningBalance('0');
    setTab('list');
  }

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Accounts & Wallets"
      subtitle="Balances are computed deterministically from your ledger."
    >
      <View style={styles.segment}>
        <TouchableOpacity
          onPress={() => setTab('list')}
          style={[styles.segBtn, tab === 'list' && styles.segBtnActive]}
        >
          <Text style={[styles.segText, tab === 'list' && styles.segTextActive]}>
            Linked ({state.accounts.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('add')}
          style={[styles.segBtn, tab === 'add' && styles.segBtnActive]}
        >
          <Text style={[styles.segText, tab === 'add' && styles.segTextActive]}>Add new</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('import')}
          style={[styles.segBtn, tab === 'import' && styles.segBtnActive]}
        >
          <Text style={[styles.segText, tab === 'import' && styles.segTextActive]}>Import</Text>
        </TouchableOpacity>
      </View>

      {tab === 'list' ? (
        <View style={{ gap: 10 }}>
          {state.accounts.map((acc) => {
            const bal = computeAccountBalance(acc, state.transactions);
            return (
              <View key={acc.id} style={styles.accCard}>
                <View style={styles.accIcon}>
                  <Ionicons
                    name={
                      acc.type === 'cash'
                        ? 'cash-outline'
                        : acc.type === 'wallet'
                        ? 'wallet-outline'
                        : 'business-outline'
                    }
                    size={18}
                    color={Colors.primaryDark}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.accName}>{acc.name}</Text>
                  <Text style={styles.accMeta}>
                    {acc.institution}
                    {acc.lastFour ? ` ••${acc.lastFour}` : ''} · {acc.purpose}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={styles.accBal}>{formatINR(bal)}</Text>
                  <TouchableOpacity
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${acc.name}`}
                    onPress={() => {
                      const linked = state.transactions.filter(
                        (t) => t.accountId === acc.id || t.toAccountId === acc.id
                      ).length;
                      confirmDestructive(
                        `Remove ${acc.name}?`,
                        linked > 0
                          ? `Its balance leaves your total. ${linked} linked transaction${
                              linked === 1 ? ' stays' : 's stay'
                            } in your history.`
                          : 'Its balance leaves your total.',
                        'Remove',
                        () => {
                          onDeleteAccount(acc.id);
                          onToast(`Removed ${acc.name}`);
                        }
                      );
                    }}
                  >
                    <Ionicons name="trash-outline" size={14} color={Colors.mutedLight} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
          {state.accounts.length === 0 && (
            <Text style={{ textAlign: 'center', color: Colors.muted, paddingVertical: 20 }}>
              No accounts yet. Tap &ldquo;Add new&rdquo; to begin.
            </Text>
          )}
        </View>
      ) : tab === 'add' ? (
        <View style={{ gap: 12 }}>
          <View>
            <Text style={formStyles.label}>Account name</Text>
            <TextInput
              style={formStyles.input}
              placeholder="e.g., HDFC Salary, Paytm Wallet"
              value={name}
              onChangeText={setName}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={formStyles.label}>Bank / Institution</Text>
              <TextInput
                style={formStyles.input}
                placeholder="e.g., HDFC Bank"
                value={institution}
                onChangeText={setInstitution}
              />
            </View>
            <View style={{ width: 96 }}>
              <Text style={formStyles.label}>Last 4</Text>
              <TextInput
                style={formStyles.input}
                placeholder="4821"
                maxLength={4}
                keyboardType="numeric"
                value={lastFour}
                onChangeText={setLastFour}
              />
            </View>
          </View>
          <View>
            <Text style={formStyles.label}>Type</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['bank', 'cash', 'wallet'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setType(t)}
                  style={[styles.pill, type === t && styles.pillActive]}
                >
                  <Text style={[styles.pillText, type === t && styles.pillTextActive]}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View>
            <Text style={formStyles.label}>Purpose</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {PURPOSES.map((p) => (
                <TouchableOpacity
                  key={p}
                  onPress={() => setPurpose(p)}
                  style={[styles.pill, purpose === p && styles.pillActive]}
                >
                  <Text style={[styles.pillText, purpose === p && styles.pillTextActive]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View>
            <Text style={formStyles.label}>Opening balance (₹)</Text>
            <TextInput
              style={formStyles.input}
              keyboardType="numeric"
              value={openingBalance}
              onChangeText={setOpeningBalance}
            />
          </View>
          <FormError message={addError} />
          <TouchableOpacity onPress={handleAdd} style={formStyles.primaryBtn}>
            <Text style={formStyles.primaryBtnText}>Add account</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {tab === 'import' ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={formStyles.label}>Paste bank CSV or SMS alerts</Text>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <TouchableOpacity onPress={() => setCsvText(SAMPLE_CSV)}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: Colors.primaryDark }}>Sample CSV</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setCsvText(SAMPLE_BANK_MESSAGES)}>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: Colors.primaryDark }}>Sample SMS</Text>
              </TouchableOpacity>
            </View>
          </View>
          <TextInput
            style={[formStyles.input, { height: 110, textAlignVertical: 'top', fontSize: 12 }]}
            multiline
            placeholder={"Paste a bank statement (Date,Description,Amount,Type)\nor copy your bank and UPI SMS alerts here"}
            value={csvText}
            onChangeText={setCsvText}
          />
          {state.accounts.length > 0 && (
            <View>
              <Text style={formStyles.label}>Import into account</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {state.accounts.map((a) => (
                    <TouchableOpacity
                      key={a.id}
                      onPress={() => setImportAccountId(a.id)}
                      style={[
                        styles.pill,
                        targetAccountId === a.id && styles.pillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          targetAccountId === a.id && styles.pillTextActive,
                        ]}
                      >
                        {a.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}
          {parsedRows.length > 0 && (
            <View style={{ backgroundColor: Colors.surfaceWarm, borderRadius: 14, padding: 12, gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.ink }}>
                Preview: {parsedRows.length} rows detected
              </Text>
              {parsedRows.slice(0, 4).map((r, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 11.5, color: Colors.muted, flex: 1 }} numberOfLines={1}>
                    {r.date} · {r.merchant}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color: r.type === 'income' ? Colors.sage : Colors.primaryDark,
                    }}
                  >
                    {r.type === 'income' ? '+' : '-'}
                    {formatINR(r.amount)}
                  </Text>
                </View>
              ))}
            </View>
          )}
          {csvText.trim() && (unreadCount > 0 || duplicateCount > 0) ? (
            <FormError
              message={[
                unreadCount > 0
                  ? `${unreadCount} line(s) could not be read (need date, description, amount).`
                  : '',
                duplicateCount > 0 ? `${duplicateCount} row(s) already imported, skipping.` : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          ) : null}
          <TouchableOpacity
            onPress={handleImportCommit}
            disabled={newRows.length === 0 || state.accounts.length === 0}
            style={[
              formStyles.primaryBtn,
              (newRows.length === 0 || state.accounts.length === 0) && { opacity: 0.45 },
            ]}
          >
            <Ionicons name="cloud-upload-outline" size={16} color="#FFFFFF" />
            <Text style={formStyles.primaryBtnText}>
              Import {newRows.length} transaction{newRows.length === 1 ? '' : 's'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    backgroundColor: '#EDF0F5',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  segBtnActive: { backgroundColor: '#FFFFFF' },
  segText: { fontSize: 12.5, fontWeight: '600', color: Colors.muted },
  segTextActive: { color: Colors.ink, fontWeight: '700' },
  accCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.borderSlate,
    borderRadius: 16,
    padding: 13,
  },
  accIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accName: { fontSize: 14, fontWeight: '700', color: Colors.inkSlate },
  accMeta: { fontSize: 11.5, color: '#667085', marginTop: 2 },
  accBal: { fontSize: 14.5, fontWeight: '700', color: Colors.inkSlate },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surfacePill,
  },
  pillActive: { backgroundColor: Colors.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: '#475467' },
  pillTextActive: { color: '#FFFFFF' },
});
