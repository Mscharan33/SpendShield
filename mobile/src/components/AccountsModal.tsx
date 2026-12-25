import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Account, AccountPurpose, AccountType, AppState, Transaction } from '../types';
import { computeAccountBalance, parseBankStatementCSV, ParsedCSVRow } from '../lib/finance';
import { formatINR, generateId } from '../lib/format';
import { Colors } from '../theme';
import { SheetModal, formStyles } from './ui';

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
  const parsedRows = useMemo<ParsedCSVRow[]>(() => parseBankStatementCSV(csvText), [csvText]);

  function handleImportCommit() {
    const targetAcc = importAccountId || state.accounts[0]?.id;
    if (!targetAcc || parsedRows.length === 0) return;
    const newTxs: Transaction[] = parsedRows.map((row) => ({
      id: generateId('imp'),
      type: row.type,
      amount: row.amount,
      date: row.date,
      merchant: row.merchant,
      category: row.category,
      accountId: targetAcc,
      paymentMethod: 'NetBanking',
      imported: true,
    }));
    onImportTransactions(newTxs);
    setCsvText('');
    setTab('list');
    onToast(`Imported ${newTxs.length} transactions`);
  }

  function handleAdd() {
    if (!name.trim()) return;
    onAddAccount({
      id: generateId('acc'),
      name: name.trim(),
      institution: institution.trim() || (type === 'cash' ? 'Physical Cash' : 'Bank'),
      lastFour: lastFour.trim().slice(-4) || undefined,
      type,
      purpose,
      openingBalance: Number(openingBalance) || 0,
      color: type === 'cash' ? '#D8A64E' : type === 'wallet' ? '#66845A' : '#C65D35',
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
          <Text style={[styles.segText, tab === 'import' && styles.segTextActive]}>Import CSV</Text>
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
                    color={Colors.terracottaDark}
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
                    onPress={() => {
                      onDeleteAccount(acc.id);
                      onToast(`Removed ${acc.name}`);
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
          <TouchableOpacity onPress={handleAdd} style={formStyles.primaryBtn}>
            <Text style={formStyles.primaryBtnText}>Add account</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {tab === 'import' ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={formStyles.label}>Paste bank CSV</Text>
            <TouchableOpacity onPress={() => setCsvText(SAMPLE_CSV)}>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: Colors.terracottaDark }}>
                Load sample CSV
              </Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={[formStyles.input, { height: 110, textAlignVertical: 'top', fontSize: 12 }]}
            multiline
            placeholder="Date,Description,Amount,Type"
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
                        (importAccountId || state.accounts[0]?.id) === a.id && styles.pillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          (importAccountId || state.accounts[0]?.id) === a.id && styles.pillTextActive,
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
                      color: r.type === 'income' ? Colors.sage : Colors.terracottaDark,
                    }}
                  >
                    {r.type === 'income' ? '+' : '-'}
                    {formatINR(r.amount)}
                  </Text>
                </View>
              ))}
            </View>
          )}
          <TouchableOpacity
            onPress={handleImportCommit}
            disabled={parsedRows.length === 0 || state.accounts.length === 0}
            style={[
              formStyles.primaryBtn,
              (parsedRows.length === 0 || state.accounts.length === 0) && { opacity: 0.45 },
            ]}
          >
            <Ionicons name="cloud-upload-outline" size={16} color="#FFFFFF" />
            <Text style={formStyles.primaryBtnText}>
              Import {parsedRows.length} transaction{parsedRows.length === 1 ? '' : 's'}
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
    backgroundColor: '#EFEAE2',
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
    backgroundColor: Colors.terracottaSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accName: { fontSize: 14, fontWeight: '700', color: Colors.inkSlate },
  accMeta: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  accBal: { fontSize: 14.5, fontWeight: '800', color: Colors.inkSlate },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surfacePill,
  },
  pillActive: { backgroundColor: Colors.terracotta },
  pillText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  pillTextActive: { color: '#FFFFFF' },
});
