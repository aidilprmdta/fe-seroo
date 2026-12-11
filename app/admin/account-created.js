// AccountCreatedScreen — hasil pembuatan akun Owner Pusat
// Figma: 29 · Owner Pusat · Akun berhasil dibuat · Handphone (240:63)
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, spacing, typography } from '../../src/theme/tokens';
import BaseButton from '../../src/components/BaseButton';
import AppShell from '../../src/components/AppShell';
import { ROUTES } from '../../src/auth/routePolicy';

export default function AccountCreatedScreen() {
  const { email = '-', role = '-', outlet = '-' } = useLocalSearchParams();
  const router = useRouter();

  return (
    <AppShell
      navRole="ownerPusat"
      active="akun"
      title="Akun berhasil dibuat"
      subtitle="Akun internal telah dibuat oleh Owner Pusat."
      roleLabel="OWNER PUSAT"
      outletLabel="Akses global"
      scopeLabel="Akses global"
      contentStyle={styles.container}
    >
      <View style={styles.successIcon}>
        <Text style={styles.successCheck}>✓</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.statusBadge}>
          <Text style={styles.statusBadgeText}>AKTIF</Text>
        </View>
        <Text style={styles.label}>EMAIL PENGGUNA</Text>
        <Text style={styles.email} numberOfLines={1}>
          {email}
        </Text>
        <Text style={styles.meta}>{`Role ${role} · ${outlet}`}</Text>
      </View>

      {/* Backend membuat akun dengan mustChangePassword: true (service.js). */}
      <View style={styles.guidance}>
        <Text style={styles.guidanceTitle}>Keamanan akun</Text>
        <Text style={styles.guidanceText}>
          Pengguna wajib mengganti password pada login pertama. Sampaikan kredensial awal melalui
          kanal internal yang aman. Jangan mencatat password pada audit log.
        </Text>
      </View>

      {/* Pembuatan akun menulis audit ACCOUNT_CREATED di backend. */}
      <Text style={styles.auditNote}>
        Pembuat akun, role, outlet membership, dan waktu pembuatan dicatat pada audit log.
      </Text>

      <BaseButton
        label="Kembali ke manajemen akun"
        onPress={() => router.replace(ROUTES.adminAccounts)}
        fullWidth
        size="lg"
      />
      <Text style={styles.footer}>SEROO · Owner Pusat</Text>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  // Figma 240:68: ikon sukses 88px.
  successIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.light.success,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: spacing.md,
  },
  successCheck: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 28,
    color: colors.light.surface,
  },
  // Figma 240:72: ringkasan akun 130px, radius 12.
  card: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: 7,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  statusBadgeText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.success,
  },
  label: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.textSecondary,
    marginTop: spacing.sm,
  },
  email: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.maroon,
  },
  meta: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.textSecondary,
    marginTop: spacing.xs,
  },
  // Figma 240:78: panduan keamanan 112px, radius 10, latar soft.
  guidance: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: 10,
    backgroundColor: colors.light.surfaceMuted,
  },
  guidanceTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  guidanceText: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    lineHeight: 14,
    color: colors.light.textPrimary,
  },
  auditNote: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    lineHeight: 13,
    color: colors.light.textSecondary,
  },
  footer: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 8,
    color: colors.light.textSecondary,
    textAlign: 'center',
  },
});
