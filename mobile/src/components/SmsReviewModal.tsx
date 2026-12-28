import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { Account } from '../types';
import { Colors } from '../theme';
import { SheetModal, formStyles } from './ui';
import { MerchantBadge } from './MerchantBadge';
import { formatINR } from '../lib/format';
import { SmsDraft } from '../lib/smsCapture';

interface Props {
  drafts: SmsDraft[];
  accounts: Account[];
  onAdd: (selected: SmsDraft[]) => void;
  onClose: () => void;
}

export function SmsReviewModal({ drafts, accounts, onAdd, onClose }: Props) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => setPicked(new Set(drafts.map((d) => d.id))), [drafts]);

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const chosen = drafts.filter((d) => picked.has(d.id));
  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'Account';

  return (
    <SheetModal
      open={drafts.length > 0}
      onClose={onClose}
      title="New from your bank messages"
      subtitle="Read on this phone. Untick anything that is not right."
    >
      <View style={{ gap: 8 }}>
        {drafts.map((d) => {
          const on = picked.has(d.id);
          return (
            <TouchableOpacity
              key={d.id}
              onPress={() => toggle(d.id)}
              style={[styles.row, !on && { opacity: 0.5 }]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? Colors.primary : Colors.mutedLight} />
              <MerchantBadge name={d.row.merchant} category={d.row.category} size="sm" />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {d.row.merchant}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {d.row.date} · {d.row.category} · {accountName(d.accountId)}
                </Text>
              </View>
              <Text style={[styles.amount, { color: d.row.type === 'income' ? '#0F7B55' : Colors.ink }]}>
                {d.row.type === 'income' ? '+' : '-'}
                {formatINR(d.row.amount)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <TouchableOpacity
        onPress={() => onAdd(chosen)}
        disabled={chosen.length === 0}
        style={[formStyles.primaryBtn, chosen.length === 0 && { opacity: 0.45 }]}
      >
        <Text style={formStyles.primaryBtnText}>
          Add {chosen.length} {chosen.length === 1 ? 'entry' : 'entries'}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onClose} style={formStyles.secondaryBtn}>
        <Text style={{ fontWeight: '700', color: Colors.ink }}>Skip these</Text>
      </TouchableOpacity>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: Colors.border, borderRadius: 14, padding: 10, backgroundColor: '#FFFFFF' },
  name: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  meta: { fontSize: 11.5, color: Colors.muted, marginTop: 2 },
  amount: { fontSize: 14, fontWeight: '800' },
});
