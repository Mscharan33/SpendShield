import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { AppState, Transaction } from '../types';
import { formatINR, formatShortDate } from '../lib/format';
import { Colors } from '../theme';
import { MerchantBadge } from './MerchantBadge';
import { SheetModal } from './ui';

interface MerchantDetailModalProps {
  merchant: string | null;
  onClose: () => void;
  state: AppState;
  onToggleNecessary: (tx: Transaction) => void;
}

export function MerchantDetailModal({
  merchant,
  onClose,
  state,
  onToggleNecessary,
}: MerchantDetailModalProps) {
  const accountMap = useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const history = useMemo(() => {
    if (!merchant) return [];
    return state.transactions
      .filter((tx) => tx.type === 'expense' && tx.merchant.toLowerCase() === merchant.toLowerCase())
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [merchant, state.transactions]);

  const total = history.reduce((s, t) => s + t.amount, 0);
  const avg = history.length > 0 ? Math.round(total / history.length) : 0;

  return (
    <SheetModal
      open={Boolean(merchant)}
      onClose={onClose}
      title={merchant ?? 'Merchant details'}
      subtitle={history[0]?.category ?? 'Complete transaction history'}
    >
      {merchant && (
        <View style={{ gap: 12 }}>
          <View style={styles.summaryBox}>
            <MerchantBadge name={merchant} category={history[0]?.category} size="lg" />
            <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
              <View>
                <Text style={styles.statLabel}>Total</Text>
                <Text style={[styles.statVal, { color: Colors.primaryDark }]}>
                  {formatINR(total)}
                </Text>
              </View>
              <View>
                <Text style={styles.statLabel}>Orders</Text>
                <Text style={styles.statVal}>{history.length}</Text>
              </View>
              <View>
                <Text style={styles.statLabel}>Average</Text>
                <Text style={styles.statVal}>{formatINR(avg)}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.hint}>
            Mark any purchase as <Text style={{ color: Colors.sage, fontWeight: '700' }}>Essential</Text>{' '}
            so SpendShield never counts necessary spending as a money leak.
          </Text>

          <View style={styles.list}>
            {history.map((tx, idx) => (
              <View
                key={tx.id}
                style={[styles.row, idx > 0 && { borderTopWidth: 1, borderTopColor: '#EEF2F6' }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {tx.note || tx.merchant}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {formatShortDate(tx.date)} · {accountMap.get(tx.accountId)?.name ?? 'Account'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => onToggleNecessary(tx)}
                  style={[
                    styles.tag,
                    tx.isNecessary
                      ? { backgroundColor: '#EDF2E9', borderColor: '#C7DCBF' }
                      : { backgroundColor: '#E4EAFE', borderColor: '#D5DEFB' },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: '700',
                      color: tx.isNecessary ? Colors.sage : Colors.primaryDark,
                    }}
                  >
                    {tx.isNecessary ? 'Essential' : 'Discretionary'}
                  </Text>
                </TouchableOpacity>
                <Text style={styles.rowAmt}>{formatINR(tx.amount)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: '#D5DEFB',
    borderRadius: 18,
    padding: 14,
  },
  statLabel: { fontSize: 10.5, color: Colors.muted },
  statVal: { fontSize: 15, fontWeight: '700', color: Colors.ink, marginTop: 2 },
  hint: { fontSize: 12, color: Colors.muted, lineHeight: 17 },
  list: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E8EF',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  rowTitle: { fontSize: 13.5, fontWeight: '700', color: Colors.ink },
  rowMeta: { fontSize: 11, color: Colors.muted, marginTop: 1 },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  rowAmt: { fontSize: 13.5, fontWeight: '700', color: Colors.ink },
});
