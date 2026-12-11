// ExpenseResultScreen — hasil koreksi & pembatalan pengeluaran
// Figma: "Manager · Koreksi pengeluaran berhasil · Handphone",
//        "Manager · Pengeluaran berhasil dibatalkan · Handphone"
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { navRoleForRole } from '../src/auth/routePolicy';
import { colors, spacing, typography, radii } from '../src/theme/tokens';
import Card from '../src/components/Card';
import BaseButton from '../src/components/BaseButton';
import AppShell from '../src/components/AppShell';

function formatRupiah(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number.toLocaleString('id-ID') : '0';
}

export default function ExpenseResultScreen() {
  const {
    kind = 'corrected',
    category,
    previousAmount,
    newAmount,
    amount,
    reason,
  } = useLocalSearchParams();
  const router = useRouter();
  const { user, selection } = useAuth();
  const outletId = selection?.activeOutletId;
  const membership = user?.memberships?.find((m) => m.outletId === outletId);
  const outletName = membership?.outletName || 'Outlet';
  const isCancelled = kind === 'cancelled';

  return (
    <AppShell
      navRole={navRoleForRole(membership?.role)}
      active="biaya"
      title={isCancelled ? 'Pembatalan tersimpan' : 'Koreksi tersimpan'}
      subtitle={
        isCancelled
          ? 'Ringkasan hasil pembatalan catatan biaya.'
          : 'Ringkasan perubahan catatan pengeluaran.'
      }
      roleLabel={membership?.role || 'MANAGER'}
      outletLabel={outletName}
      scopeLabel={outletName}
      contentStyle={styles.container}
    >
      <Card style={styles.card}>
        <View
          style={[styles.kicker, isCancelled ? styles.kickerDanger : null]}
        >
          <Text
            style={[
              styles.kickerText,
              isCancelled ? styles.kickerTextDanger : null,
            ]}
          >
            {isCancelled ? 'PENGELUARAN DIBATALKAN' : 'KOREKSI TERSIMPAN'}
          </Text>
        </View>

        <Text style={styles.title}>
          {isCancelled
            ? 'Pembatalan berhasil dicatat'
            : 'Koreksi berhasil disimpan'}
        </Text>

        <Text style={styles.meta}>
          {isCancelled
            ? `${category || 'Pengeluaran'} · Rp ${formatRupiah(amount)}`
            : category || 'Pengeluaran'}
        </Text>

        {isCancelled ? (
          <>
            <Text style={styles.fieldLabel}>Alasan pembatalan</Text>
            <Text style={styles.fieldValue}>{reason || '-'}</Text>
          </>
        ) : (
          <>
            <Text style={styles.fieldLabel}>
              Nominal sebelumnya · Rp {formatRupiah(previousAmount)}
            </Text>
            <Text style={styles.fieldValue}>
              Nominal terbaru · Rp {formatRupiah(newAmount)}
            </Text>
            <Text style={styles.fieldLabel}>Alasan: {reason || '-'}</Text>
          </>
        )}

        <View style={styles.divider} />
        <Text style={styles.note}>
          {isCancelled
            ? 'Catatan tidak dihapus. Status tersimpan pada audit log.'
            : 'Perubahan dicatat pada audit log.'}
        </Text>
      </Card>

      <BaseButton
        label="Kembali ke riwayat biaya"
        onPress={() => router.replace('/expenses')}
        size="lg"
        variant="secondary"
        fullWidth
      />

      <Text style={styles.footer}>
        {isCancelled
          ? 'Dampak pada rekap mengikuti kebijakan pembukuan outlet.'
          : 'Nilai sebelum dan sesudah perubahan tetap dapat ditelusuri.'}
      </Text>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  card: { padding: spacing.lg, gap: spacing.sm },
  kicker: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surfaceMuted,
  },
  kickerDanger: { backgroundColor: colors.light.dangerSurface },
  kickerText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 9,
    letterSpacing: 0.6,
    color: colors.light.maroon,
  },
  kickerTextDanger: { color: colors.light.dangerText },
  title: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.lg,
    color: colors.light.textPrimary,
  },
  meta: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  fieldLabel: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.xs,
  },
  fieldValue: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
    marginTop: spacing.xs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.light.divider,
    marginVertical: spacing.sm,
  },
  note: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
  },
  footer: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
  },
});
