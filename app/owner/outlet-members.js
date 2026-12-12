// OutletMembersScreen — kelola anggota outlet (Owner Mitra / Admin Pusat)
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity } from 'react-native';
import Icon from '../../src/components/Icon';
import { useAuth } from '../../src/auth/AuthContext';
import { getOutletLabel } from '../../src/auth/routePolicy';
import { createOutletAccessApi } from '../../src/api/outlets';
import { createApiRequestWrapper } from '../../src/api/api';
import { confirmAction } from '../../src/lib/confirm';
import Notice from '../../src/components/Notice';
import Badge from '../../src/components/Badge';
import EmptyState from '../../src/components/EmptyState';
import AppShell from '../../src/components/AppShell';
import { colors, spacing, typography, radii } from '../../src/theme/tokens';

// Akun baru hanya dibuat Admin Pusat; Owner Mitra di sini hanya mencabut akses staf.
// Role ini hanya bisa dicabut Admin Pusat; Owner Mitra tidak diberi aksi cabut.
const PROTECTED_ROLES = ['OWNER_MITRA', 'OWNER', 'ADMIN_PUSAT'];

export default function OutletMembersScreen() {
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const outletName = getOutletLabel(user, outletId);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadMembers = useCallback(async () => {
    try {
      const api = createOutletAccessApi({ request: createApiRequestWrapper(apiRequest) });
      const response = await api.getMembers(outletId);
      setMembers(response?.data?.members || []);
    } catch (err) {
      setError(err?.message || 'Daftar anggota gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleRemove = useCallback(async (member) => {
    const confirmed = await confirmAction({
      title: 'Cabut akses',
      message: `Hapus akses ${member.name} dari outlet ini?`,
      confirmLabel: 'Cabut',
      destructive: true,
    });
    if (!confirmed) return;
    try {
      const api = createOutletAccessApi({ request: createApiRequestWrapper(apiRequest) });
      await api.removeMember(outletId, member.userId);
      loadMembers();
    } catch (err) {
      setError(err?.message || 'Gagal mencabut akses.');
    }
  }, [outletId, loadMembers]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadMembers();
  }, [loadMembers]);

  return (
    <AppShell
      navRole="ownerMitra"
      active="outlet"
      title="Kelola Anggota Outlet"
      subtitle={`Outlet: ${outletName}`}
      roleLabel="OWNER MITRA"
      outletLabel={outletName}
      scopeLabel={outletName}
      contentStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
    >
      {error && <Notice message={error} type="error" />}

      <Text style={styles.sectionTitle}>Anggota Saat Ini</Text>
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.light.primary} />
        </View>
      ) : members.length === 0 ? (
        <EmptyState
          icon={<Icon name="people-outline" size={40} />}
          title="Belum ada anggota"
          subtitle="Akun staf dibuat oleh Admin Pusat, lalu ditugaskan ke outlet ini."
        />
      ) : (
        members.map((member) => (
          <View key={member.membershipId} style={styles.memberRow}>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>{member.name}</Text>
              <Text style={styles.memberEmail}>{member.email}</Text>
              <Badge label={member.role} />
            </View>
            {PROTECTED_ROLES.includes(member.role) ? null : (
              <TouchableOpacity style={styles.removeBtn} onPress={() => handleRemove(member)}>
                <Text style={styles.removeText}>Cabut</Text>
              </TouchableOpacity>
            )}
          </View>
        ))
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  sectionTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.lg,
  },
  loading: { padding: spacing.xl, alignItems: 'center' },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    backgroundColor: colors.light.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
  },
  memberInfo: { gap: spacing.xs, flex: 1 },
  memberName: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  memberEmail: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  removeBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.light.dangerSurface,
  },
  removeText: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.danger,
  },
});
