// ClosingResultScreen — hasil closing bulanan & hasil buka kembali periode
// Figma: 23 · Manager · Closing bulanan berhasil (298:8273), 25 · Periode berhasil dibuka kembali (298:8339)
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from '../src/components/Icon';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { navRoleForRole } from '../src/auth/routePolicy';
import { colors, spacing, typography } from '../src/theme/tokens';
import Card from '../src/components/Card';
import Badge from '../src/components/Badge';
import BaseButton from '../src/components/BaseButton';
import AppShell from '../src/components/AppShell';

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function DetailRow({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || '-'}</Text>
    </View>
  );
}

export default function ClosingResultScreen() {
  const { kind = 'monthly-closed', periodKey, closingId, reason, at } = useLocalSearchParams();
  const router = useRouter();
  const { user, selection } = useAuth();
  const outletId = selection?.activeOutletId;
  const membership = user?.memberships?.find((m) => m.outletId === outletId);
  const outletName = membership?.outletName || 'Outlet';
  const isReopened = kind === 'reopened';

  return (
    <AppShell
      navRole={navRoleForRole(membership?.role)}
      active="closing"
      title={isReopened ? 'Periode berhasil dibuka kembali' : 'Closing bulanan berhasil'}
      subtitle={
        isReopened
          ? 'Status periode telah diperbarui.'
          : 'Penutupan periode bulanan telah disimpan.'
      }
      roleLabel={membership?.role || 'MANAGER'}
      outletLabel={outletName}
      scopeLabel={outletName}
      contentStyle={styles.container}
    >
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <Icon name={isReopened ? 'lock-open-outline' : 'checkmark-circle-outline'} size={28} />
          <Badge
            label={isReopened ? 'DIBUKA KEMBALI' : 'TERSIMPAN'}
            variant={isReopened ? 'info' : 'success'}
          />
        </View>
        <Text style={styles.title}>
          {isReopened ? 'Closing berhasil dibuka kembali' : 'Closing bulanan berhasil disimpan'}
        </Text>
        <DetailRow label="Periode" value={periodKey} />
        <DetailRow label="Outlet" value={outletName} />
        {isReopened ? (
          <DetailRow label="Alasan" value={reason} />
        ) : (
          <DetailRow
            label="Referensi closing"
            value={closingId ? `CL-M-${String(closingId).slice(-6).toUpperCase()}` : '-'}
          />
        )}
        <DetailRow label="Waktu" value={formatDateTime(at)} />
        <DetailRow label="Pelaku" value={user?.name || '-'} />
      </Card>

      <Text style={styles.note}>
        {isReopened
          ? 'Pelaku, waktu, dan alasan pembukaan kembali tersimpan pada audit log. Laporan bulanan terkait harus ditinjau ulang setelah koreksi selesai.'
          : 'Pelaku, waktu, dan catatan penutupan tersimpan pada audit log. Laporan keuangan periode memakai hasil closing bulanan ini.'}
      </Text>

      <BaseButton
        label="Kembali ke closing"
        onPress={() => router.replace('/closings')}
        size="lg"
        fullWidth
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  card: { padding: spacing.lg, gap: spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.lg,
    color: colors.light.textPrimary,
  },
  detailRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.light.divider,
  },
  detailLabel: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    width: 150,
  },
  detailValue: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
    flex: 1,
  },
  note: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
  },
});
