// ProfileScreen — Profil akun (Figma 07 · Owner Mitra · Profil akun · Tablet)
import React, { useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from '../src/components/Icon';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { ROUTES } from '../src/auth/routePolicy';
import { colors, spacing, typography, radii } from '../src/theme/tokens';
import Card from '../src/components/Card';
import ListItem from '../src/components/ListItem';
import BaseButton from '../src/components/BaseButton';
import AppShell from '../src/components/AppShell';
import {
  buildProfileRows,
  profileInitials,
  roleLabel,
} from '../src/profile/details';
import { confirmAction } from '../src/lib/confirm';

function DetailRow({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const { user, logout, selection } = useAuth();
  const router = useRouter();
  const activeRole =
    user?.memberships?.find((m) => m.outletId === selection?.activeOutletId)?.role ||
    selection?.activeRole;
  const isAdmin = activeRole === 'ADMIN_PUSAT';
  const isOwner = activeRole === 'OWNER_MITRA' || activeRole === 'OWNER';
  const navRole = isAdmin ? 'ownerPusat' : isOwner ? 'ownerMitra' : activeRole === 'CREW' ? 'crew' : 'manager';
  const outletLabel =
    (user?.memberships || []).find((m) => m.outletId === selection?.activeOutletId)?.outletName ||
    'Outlet';
  const rows = buildProfileRows({ user, selection });
  // Figma 68:2: pemilik melihat ringkasan kepemilikan, bukan penugasan operasional.
  const ownerRows = [
    { key: 'outlet', label: 'Outlet milik', value: outletLabel },
    { key: 'hakAkses', label: 'Hak akses', value: 'Ringkasan dan laporan read-only' },
    { key: 'transaksi', label: 'Transaksi', value: 'Hanya outlet yang dimiliki' },
    {
      key: 'jaringan',
      label: 'Data jaringan',
      value: 'Tidak memiliki akses agregat seluruh jaringan',
    },
  ];
  const visibleRows = isOwner ? ownerRows : rows;
  // Figma 68:153: Owner Pusat melihat ruang lingkup kewenangan, bukan penugasan outlet.
  const adminRows = [
    { key: 'master', label: 'Master menu', value: 'Kelola katalog brand' },
    { key: 'harga', label: 'Harga', value: 'Kelola harga resmi' },
    { key: 'akun', label: 'Akun', value: 'Buat dan kelola akun' },
    { key: 'membership', label: 'Membership', value: 'Tetapkan akses outlet' },
  ];
  const cardRows = isAdmin ? adminRows : visibleRows;

  const handleChangePassword = useCallback(() => {
    router.push(ROUTES.changePassword);
  }, [router]);

  const handleLogout = async () => {
    const ok = await confirmAction({
      title: 'Keluar dari Seroo?',
      message: 'Anda akan diminta login kembali.',
      confirmLabel: 'Keluar',
      destructive: true,
    });
    if (ok) logout();
  };

  return (
    <AppShell
      navRole={navRole}
      active="profil"
      title="Profil akun"
      subtitle={
        isAdmin
          ? 'Informasi akun dan kewenangan administrasi brand.'
          : isOwner
            ? 'Informasi pemilik dan outlet yang terhubung.'
            : 'Informasi akun dan outlet yang menjadi tanggung jawabmu.'
      }
      roleLabel={roleLabel(activeRole)}
      outletLabel={outletLabel}
      scopeLabel={outletLabel}
      contentStyle={styles.container}
    >
      <Card style={styles.identityCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profileInitials(user?.name)}</Text>
        </View>
        <View style={styles.identityBody}>
          <Text style={styles.identityName}>{user?.name || 'Pengguna'}</Text>
          <Text style={styles.identityMeta}>{user?.email || '-'}</Text>
          <Text style={styles.identityRole}>
            {isAdmin ? `${roleLabel(activeRole).toUpperCase()} · GLOBAL` : roleLabel(activeRole)}
          </Text>
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>
          {isAdmin
            ? 'Ruang lingkup akun'
            : isOwner
              ? 'Kepemilikan & akses'
              : 'Penugasan'}
        </Text>
        {cardRows.map((row) => (
          <DetailRow key={row.label} label={row.label} value={row.value} />
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>
          {isAdmin ? 'Batas akses keuangan' : isOwner ? 'Batas kewenangan' : 'Keamanan akun'}
        </Text>
        <Text style={styles.cardNote}>
          {isAdmin
            ? 'Akun pusat mengelola brand dan akun, bukan agregat laporan keuangan outlet. Data keuangan dilihat oleh Owner Mitra sesuai outlet miliknya.'
            : isOwner
              ? 'Tidak dapat mencatat transaksi, mengubah stok, mengedit pengeluaran, atau mengubah keanggotaan outlet dari akun ini.'
              : 'Role dan membership outlet diatur administrator. Pastikan outlet aktif benar sebelum melakukan koreksi transaksi atau stok.'}
        </Text>
        {isAdmin ? (
          <BaseButton
            label="Keamanan akun"
            onPress={handleChangePassword}
            fullWidth
            variant="secondary"
            size="lg"
          />
        ) : null}
        <BaseButton
          label="Keluar dari akun"
          onPress={handleLogout}
          fullWidth
          variant="danger"
          size="lg"
        />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Aksi</Text>
        {isAdmin ? null : (
          <ListItem
            title="Ubah Password"
            subtitle="Ganti password saat ini"
            leading={<Icon name="key-outline" size={18} />}
            onPress={handleChangePassword}
          />
        )}
        <ListItem
          title="Pusat bantuan"
          subtitle="FAQ dan panduan akun"
          leading={<Icon name="help-circle-outline" size={18} />}
          onPress={() => router.push(ROUTES.helpFaq)}
        />
      </Card>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: radii.full,
    backgroundColor: colors.light.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 16,
    color: colors.light.maroon,
  },
  identityBody: { flex: 1, gap: spacing.xs },
  identityName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.lg,
    color: colors.light.textPrimary,
  },
  identityMeta: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  // Figma HP (64:607): role tampil maroon tebal di bawah email.
  identityRole: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  card: { gap: spacing.sm },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  cardNote: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.divider,
  },
  detailLabel: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  detailValue: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
    flex: 1,
    textAlign: 'right',
  },
});
