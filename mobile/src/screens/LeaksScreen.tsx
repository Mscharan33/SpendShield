import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale as TouchableOpacity } from '../components/motion';
import { Ionicons } from '@expo/vector-icons';
import { AppState, CategoryBudget, ExpenseCategory, Transaction } from '../types';
import {
  computeBudgetAlerts,
  computeCategoryBreakdown,
  computeFrequentSmallTransactions,
  computeMerchantSummaries,
  computeMonthlySummary,
  computeMonthlyTrend,
  computeUnusualIncreases,
} from '../lib/finance';
import { currentMonthKey, formatCompactINR, formatINR, formatShortDate } from '../lib/format';
import { Colors, Shadows } from '../theme';
import { FadeInUp, GrowBar, animateNext } from '../components/motion';
import { MerchantBadge } from '../components/MerchantBadge';
import { EmptyState, FormError, PillProgressBar, SheetModal, formStyles, ScreenHeader } from '../components/ui';
import { parseAmount } from '../lib/validate';

interface LeaksScreenProps {
  state: AppState;
  onInspectMerchant: (merchant: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onSaveBudget: (budget: CategoryBudget) => void;
}

export function LeaksScreen({
  state,
  onInspectMerchant,
  onEditTransaction,
  onSaveBudget,
}: LeaksScreenProps) {
  const [subView, setSubView] = useState<'patterns' | 'apps' | 'ledger'>('patterns');
  const [searchQuery, setSearchQuery] = useState('');
  const [necessityFilter, setNecessityFilter] = useState<'all' | 'discretionary' | 'essential'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [editingBudget, setEditingBudget] = useState<CategoryBudget | null>(null);
  const [budgetValue, setBudgetValue] = useState('');
  const [budgetError, setBudgetError] = useState('');

  const monthKey = currentMonthKey();
  const monthly = useMemo(() => computeMonthlySummary(state.transactions, monthKey), [state.transactions, monthKey]);
  const merchants = useMemo(() => computeMerchantSummaries(state.transactions, monthKey), [state.transactions, monthKey]);
  const categories = useMemo(() => computeCategoryBreakdown(state.transactions, monthKey), [state.transactions, monthKey]);
  const smallLeaks = useMemo(() => computeFrequentSmallTransactions(state.transactions, monthKey, 450, 2), [state.transactions, monthKey]);
  const budgetAlerts = useMemo(() => computeBudgetAlerts(state, monthKey), [state, monthKey]);
  const spikes = useMemo(() => computeUnusualIncreases(state.transactions, monthKey), [state.transactions, monthKey]);
  const monthlySeries = useMemo(() => computeMonthlyTrend(state.transactions, 4), [state.transactions]);
  const accountMap = useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const potentialMonthlySave = useMemo(
    () => Math.round(smallLeaks.reduce((s, g) => s + g.total * 0.4, 0)),
    [smallLeaks]
  );
  const maxMonthlyExpense = useMemo(() => Math.max(1, ...monthlySeries.map((m) => m.expenses)), [monthlySeries]);
  const maxCategory = Math.max(1, ...categories.map((c) => c.amount));

  const filteredTx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.transactions
      .filter((tx) => {
        if (q && !`${tx.merchant} ${tx.category} ${tx.note ?? ''}`.toLowerCase().includes(q)) return false;
        if (selectedCategory !== 'All' && tx.category !== selectedCategory) return false;
        if (necessityFilter === 'discretionary' && (tx.type !== 'expense' || tx.isNecessary)) return false;
        if (necessityFilter === 'essential' && (tx.type !== 'expense' || !tx.isNecessary)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.transactions, searchQuery, selectedCategory, necessityFilter]);

  function openBudgetEdit(category: ExpenseCategory, currentLimit: number) {
    setBudgetError('');
    setEditingBudget({ category, limit: currentLimit });
    setBudgetValue(String(currentLimit));
  }

  function handleBudgetSubmit() {
    if (!editingBudget) return;
    const num = parseAmount(budgetValue);
    if (num === null) return setBudgetError('Enter a limit of at least ₹1.');
    onSaveBudget({ category: editingBudget.category, limit: num });
    setEditingBudget(null);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: 112 }}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader title="Spending leaks" subtitle="Small repeat spends that add up" />
      <View style={styles.statsCard}>
        <View style={[styles.statCol]}>
          <Text style={styles.statLabel}>Non-essential this month</Text>
          <Text style={styles.statValue}>{formatINR(monthly.discretionaryExpenses)}</Text>
        </View>
        <View style={[styles.statCol, styles.statDivider]}>
          <Text style={styles.statLabel}>You could save</Text>
          <Text style={styles.statValue}>{formatINR(potentialMonthlySave)}</Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.segment}>
          {[
            { id: 'patterns', label: 'Patterns' },
            { id: 'apps', label: 'Apps' },
            { id: 'ledger', label: 'All Txns' },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              onPress={() => {
                animateNext();
                setSubView(t.id as typeof subView);
              }}
              style={[styles.segBtn, subView === t.id && styles.segBtnActive]}
            >
              <Text style={[styles.segText, subView === t.id && styles.segTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {subView === 'patterns' && (
          <View style={{ gap: 14 }}>
            {categories.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Where money is going</Text>
                {categories.slice(0, 5).map((cat) => (
                  <TouchableOpacity
                    key={cat.category}
                    onPress={() => {
                      setSelectedCategory(cat.category);
                      setSubView('ledger');
                    }}
                    style={styles.catRow}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.catName}>{cat.category}</Text>
                      <Text style={styles.catAmt}>{formatINR(cat.amount)}</Text>
                    </View>
                    <PillProgressBar percent={(cat.amount / maxCategory) * 100} height={4} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Monthly spend</Text>
                <Text style={styles.mutedSmall}>Last 4 months</Text>
              </View>
              <View style={styles.columns}>
                {monthlySeries.map((m, idx) => (
                  <View key={m.monthKey} style={styles.column}>
                    <Text style={styles.columnVal}>{formatCompactINR(m.expenses)}</Text>
                    <GrowBar
                      height={Math.max(4, Math.round((m.expenses / maxMonthlyExpense) * 96))}
                      style={[
                        styles.columnBar,
                        idx === monthlySeries.length - 1 && { backgroundColor: Colors.primary },
                      ]}
                    />
                    <Text style={styles.mutedSmall}>{m.label}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Small Leaks */}
            <View style={{ gap: 8 }}>
              <Text style={styles.sectionTitle}>Frequent small leaks</Text>
              <Text style={styles.mutedSmall}>Repeat non-essential orders ≤ ₹450</Text>
              {smallLeaks.length > 0 ? (
                smallLeaks.map((g) => (
                  <TouchableOpacity key={g.merchant} onPress={() => onInspectMerchant(g.merchant)} style={styles.listCard}>
                    <MerchantBadge name={g.merchant} category={g.category} size="md" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listTitle}>{g.merchant}</Text>
                      <Text style={styles.mutedSmall}>{g.count} small orders · Avg {formatINR(g.avg)}</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: Colors.ink }}>{formatINR(g.total)}</Text>
                    <Ionicons name="chevron-forward" size={16} color="#7A8394" />
                  </TouchableOpacity>
                ))
              ) : (
                <View style={styles.cleanBanner}>
                  <Text style={{ color: Colors.sage, fontSize: 12.5, fontWeight: '600' }}>
                    No frequent small leaks detected this month. Clean spending!
                  </Text>
                </View>
              )}
            </View>

            {/* Spikes */}
            {spikes.length > 0 && (
              <View style={styles.spikeCard}>
                <Text style={styles.sectionTitle}>Spikes vs last month</Text>
                {spikes.map((sp) => (
                  <View key={sp.category} style={styles.spikeRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listTitle}>{sp.category}</Text>
                      <Text style={styles.mutedSmall}>{formatINR(sp.prev)} → {formatINR(sp.amount)}</Text>
                    </View>
                    <View style={styles.spikePill}>
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>+{sp.pct}%</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Budget Guardrails */}
            <View style={{ gap: 8 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Budget guardrails</Text>
                <Text style={styles.mutedSmall}>Tap to edit</Text>
              </View>
              {budgetAlerts.map((b) => {
                const left = Math.max(0, b.limit - b.spent);
                const over = Math.max(0, b.spent - b.limit);
                return (
                  <TouchableOpacity
                    key={b.category}
                    onPress={() => openBudgetEdit(b.category, b.limit)}
                    style={[styles.card, { padding: 14, gap: 10 }]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.listTitle}>{b.category}</Text>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor:
                              b.status === 'exceeded' ? Colors.roseDark : b.status === 'warning' ? '#D8A64E' : Colors.sageSoft,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 10.5,
                            fontWeight: '700',
                            color: b.status === 'exceeded' ? '#FFFFFF' : b.status === 'warning' ? '#0F172A' : Colors.sage,
                          }}
                        >
                          {b.pct}% spent
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View
                        style={[
                          styles.miniStat,
                          over > 0
                            ? { backgroundColor: '#FCECE9', borderColor: Colors.roseDark }
                            : { backgroundColor: '#F8FAFC', borderColor: '#D8A64E' },
                        ]}
                      >
                        <Text style={styles.mutedSmall}>{over > 0 ? 'Over budget' : 'Left this month'}</Text>
                        <Text style={[styles.miniStatVal, over > 0 && { color: Colors.roseDark }]}>
                          {formatINR(over > 0 ? over : left)}
                        </Text>
                      </View>
                      <View style={[styles.miniStat, { backgroundColor: Colors.surfaceWarm, borderColor: 'transparent' }]}>
                        <Text style={styles.mutedSmall}>Monthly cap</Text>
                        <Text style={styles.miniStatVal}>{formatINR(b.limit)}</Text>
                      </View>
                    </View>
                    <PillProgressBar
                      percent={b.pct}
                      color={b.status === 'exceeded' ? Colors.roseDark : b.status === 'warning' ? '#D8A64E' : Colors.sageLight}
                      height={10}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {subView === 'apps' && (
          <View style={{ gap: 8 }}>
            {merchants.length === 0 && (
              <EmptyState icon="apps-outline" title="No spending yet" body="Apps and shops you pay this month appear here." />
            )}
            {merchants.map((m) => (
              <TouchableOpacity key={m.merchant} onPress={() => onInspectMerchant(m.merchant)} style={styles.listCard}>
                <MerchantBadge name={m.merchant} category={m.category} size="md" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle} numberOfLines={1}>{m.merchant}</Text>
                  <Text style={styles.mutedSmall}>{m.count} orders · Avg {formatINR(m.avgAmount)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.listTitle}>{formatINR(m.amount)}</Text>
                  {m.deltaPercent !== null && (
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: m.deltaPercent > 0 ? '#2F5BEA' : Colors.sage }}>
                      {m.deltaPercent > 0 ? '+' : ''}{m.deltaPercent}% MoM
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {subView === 'ledger' && (
          <View style={{ gap: 10 }}>
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={16} color="#7A8394" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search merchant or category…"
                placeholderTextColor="#7A8394"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(['all', 'discretionary', 'essential'] as const).map((f) => (
                  <TouchableOpacity
                    key={f}
                    onPress={() => {
                      animateNext();
                      setNecessityFilter(f);
                    }}
                    style={[styles.filterPill, necessityFilter === f && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterPillText, necessityFilter === f && { color: Colors.cream }]}>
                      {f === 'all' ? 'All' : f === 'discretionary' ? 'Discretionary' : 'Essential'}
                    </Text>
                  </TouchableOpacity>
                ))}
                {selectedCategory !== 'All' && (
                  <TouchableOpacity onPress={() => setSelectedCategory('All')} style={styles.filterPillActive}>
                    <Text style={[styles.filterPillText, { color: '#FFFFFF' }]}>{selectedCategory} ×</Text>
                  </TouchableOpacity>
                )}
              </View>
            </ScrollView>
            {filteredTx.length === 0 && (
              <EmptyState icon="search-outline" title="No transactions found" body="Try another search or filter." />
            )}
            {filteredTx.map((tx) => (
              <TouchableOpacity key={tx.id} onPress={() => onEditTransaction(tx)} style={styles.listCard}>
                <MerchantBadge name={tx.merchant} category={tx.category} size="sm" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle} numberOfLines={1}>{tx.merchant}</Text>
                  <Text style={styles.mutedSmall}>{formatShortDate(tx.date)} · {accountMap.get(tx.accountId)?.name ?? 'Account'}</Text>
                </View>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '700',
                    color: tx.type === 'income' ? Colors.sage : tx.type === 'transfer' ? Colors.muted : Colors.ink,
                  }}
                >
                  {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '' : '-'}{formatINR(tx.amount)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <SheetModal
        open={Boolean(editingBudget)}
        onClose={() => setEditingBudget(null)}
        title={`Edit ${editingBudget?.category ?? ''} budget`}
        subtitle="Get gentle warnings when you cross 80% of this monthly cap."
      >
        <View>
          <Text style={formStyles.label}>Monthly limit (₹)</Text>
          <TextInput style={formStyles.input} keyboardType="numeric" value={budgetValue} onChangeText={setBudgetValue} />
        </View>
        <FormError message={budgetError} />
        <TouchableOpacity onPress={handleBudgetSubmit} style={formStyles.primaryBtn}>
          <Text style={formStyles.primaryBtnText}>Save budget limit</Text>
        </TouchableOpacity>
      </SheetModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  statsCard: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: Colors.border, paddingVertical: 16 },
  statCol: { flex: 1, paddingHorizontal: 16 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: Colors.border },
  statLabel: { fontSize: 12, color: Colors.muted },
  statValue: { fontSize: 20, fontWeight: '700', color: Colors.ink, marginTop: 4 },
  catRow: { gap: 6, paddingTop: 14 },
  catName: { fontSize: 13, color: Colors.inkSecondary },
  catAmt: { fontSize: 13, fontWeight: '600', color: Colors.ink },
  columns: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 16 },
  column: { flex: 1, alignItems: 'center', gap: 6 },
  columnVal: { fontSize: 11.5, fontWeight: '600', color: Colors.ink },
  columnBar: { width: 28, borderRadius: 4, backgroundColor: '#E4E4E0' },
  screen: { flex: 1, backgroundColor: Colors.canvas },
  hero: { paddingHorizontal: 16, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  eyebrow: { fontSize: 10.5, fontWeight: '700', color: Colors.peachText },
  heroTitle: { fontSize: 23, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  heroSub: { fontSize: 12, color: Colors.peachText, marginTop: 4 },
  kpiRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  kpiBox: { flex: 1, backgroundColor: 'rgba(0,0,0,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', borderRadius: 16, padding: 12 },
  kpiLabel: { fontSize: 10.5, color: Colors.peachText },
  kpiVal: { fontSize: 18, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  body: { padding: 16, gap: 14 },
  segment: { flexDirection: 'row', backgroundColor: '#EDF0F5', borderRadius: 999, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  segBtnActive: { backgroundColor: '#FFFFFF' },
  segText: { fontSize: 12, fontWeight: '600', color: Colors.muted },
  segTextActive: { color: Colors.ink, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E3E8EF', padding: 16 },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: Colors.ink },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mutedSmall: { fontSize: 11, color: '#667085' },
  bubbleWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 12, paddingVertical: 12 },
  bubble: { alignItems: 'center', justifyContent: 'center', padding: 8 },
  bubbleCat: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.9)' },
  bubbleAmt: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  barTrack: { height: 38, borderRadius: 999, backgroundColor: Colors.surfaceWarm, overflow: 'hidden', justifyContent: 'center' },
  barFill: { height: '100%', borderRadius: 999, justifyContent: 'center', paddingLeft: 14 },
  barLabel: { fontSize: 12, fontWeight: '700' },
  barVal: { position: 'absolute', right: 14, fontSize: 12.5, fontWeight: '700' },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E8EF',
    padding: 12,
  },
  listTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  cleanBanner: { backgroundColor: Colors.sageSoft, borderRadius: 16, padding: 14 },
  spikeCard: { backgroundColor: '#FBF2DD', borderWidth: 1, borderColor: '#E3E8EF', borderRadius: 18, padding: 14, gap: 8 },
  spikeRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: 14, padding: 11 },
  spikePill: { backgroundColor: '#2F5BEA', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  miniStat: { flex: 1, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 8 },
  miniStatVal: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3E8EF', borderRadius: 999, paddingHorizontal: 14 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 13, color: '#0F172A' },
  filterPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: Colors.surfacePill },
  filterPillActive: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#0F172A' },
  filterPillText: { fontSize: 11.5, fontWeight: '700', color: '#475467' },
});
