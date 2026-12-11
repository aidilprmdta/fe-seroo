// SelectOutletScreen — choose outlet from list
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import Icon from '../src/components/Icon';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { resolveLandingRoute, getSelectedMembership } from '../src/auth/routePolicy';
import { OutletsApi, createApiRequestWrapper } from '../src/api/api';
import EmptyState from '../src/components/EmptyState';
import ScreenFrame from '../src/components/ScreenFrame';
import { colors, spacing, typography } from '../src/theme/tokens';

// Figma 26:798: tautan pada kartu outlet hanya "Lihat ringkasan" untuk pemilik.
function isOwnerOutlet(outlet) {
  return outlet?.role === 'OWNER_MITRA' || outlet?.role === 'OWNER';
}

export default function SelectOutletScreen() {
  const router = useRouter();
  const { user, selectOutlet, status, apiRequest } = useAuth();
  const [outlets, setOutlets] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadOutlets = useCallback(async () => {
    setError(null);
    try {
      const api = new OutletsApi(createApiRequestWrapper(apiRequest));
      const data = await api.listOutlets();
      const list = Array.isArray(data?.outlets)
        ? data.outlets
        : Array.isArray(data)
        ? data
        : [];

      // Keamanan: Jika list kosong dari API, berarti user tidak memiliki outlet aktif.
      // Jangan gunakan fallback ke user.memberships karena dapat membuka akses ke outlet yang telah dicabut.
      setOutlets(list);
    } catch (err) {
      // Keamanan: Jika terjadi error jaringan/server, tampilkan error state dengan tombol coba lagi.
      // Jangan fallback ke user.memberships yang basi.
      setError(err?.message || 'Gagal memuat outlet. Periksa koneksi internet.');
      setOutlets([]);
    } finally {
      setRefreshing(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOutlets();
    });
    return () => {
      active = false;
    };
  }, [loadOutlets]);

  const handleSelect = useCallback((outlet) => {
    selectOutlet(outlet.id);
    const membership = getSelectedMembership(user?.memberships, outlet.id);
    const targetRole = outlet.role || membership?.role;
    router.replace(
      resolveLandingRoute(user?.memberships, {
        activeOutletId: outlet.id,
        activeRole: targetRole,
      }),
    );
  }, [selectOutlet, router, user?.memberships]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadOutlets();
  }, [loadOutlets]);

  if (status === 'loading') {
    return (
      <ScreenFrame>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.light.primary} />
          <Text style={styles.text}>Memuat outlet…</Text>
        </View>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {error ? (
          <EmptyState
            title="Tidak dapat memuat outlet"
            subtitle={error}
            action={
              <View style={styles.action}>
                <Text style={styles.retry} onPress={loadOutlets}>Coba lagi</Text>
              </View>
            }
          />
        ) : outlets.length === 0 ? (
          <EmptyState
            icon={<Icon name="business-outline" size={40} />}
            title="Tidak ada outlet"
            subtitle="Belum ada outlet yang terdaftar untuk akun ini."
            action={
              <View style={styles.action}>
                <Text style={styles.retry} onPress={loadOutlets}>Coba lagi</Text>
              </View>
            }
          />
        ) : (
          <>
            <Text style={styles.title}>Outlet saya</Text>
            <Text style={styles.subtitle}>
              Pilih hanya outlet yang terhubung dengan kepemilikan akun.
            </Text>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Daftar outlet terhubung</Text>

              {outlets.map((outlet) => (
                <TouchableOpacity
                  key={outlet.id}
                  style={styles.outletCard}
                  onPress={() => handleSelect(outlet)}
                  accessibilityRole="button"
                  accessibilityLabel={`Pilih ${outlet.name}`}
                >
                  <Text style={styles.outletName} numberOfLines={1}>
                    {outlet.name}
                  </Text>
                  {outlet.address ? (
                    <Text style={styles.outletAddress} numberOfLines={1}>
                      {outlet.address}
                    </Text>
                  ) : null}
                  <View style={styles.outletFooter}>
                    <View style={styles.stateBadge}>
                      <Text style={styles.stateBadgeText}>
                        {outlet.isActive === false ? 'NONAKTIF' : 'AKSES AKTIF'}
                      </Text>
                    </View>
                    <Text style={styles.outletLink}>
                      {isOwnerOutlet(outlet) ? 'Lihat ringkasan →' : 'Pilih outlet →'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}

              <View style={styles.accessNote}>
                <Text style={styles.accessNoteText}>
                  Outlet lain tidak tampil kecuali sudah ditambahkan ke membership akun ini.
                </Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.fontFamily.display,
    fontSize: 24,
    color: colors.light.textPrimary,
  },
  subtitle: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
    marginBottom: spacing.md,
  },
  // Figma 26:791: kartu 354, radius 12.
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 15,
    color: colors.light.textPrimary,
  },
  // Figma 26:793: kartu outlet 330x112, radius 12.
  outletCard: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  outletName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 13,
    color: colors.light.textPrimary,
  },
  outletAddress: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  outletFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  stateBadge: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: 13,
    height: 25,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 100,
    paddingHorizontal: spacing.md,
  },
  stateBadgeText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.primary,
  },
  outletLink: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.primary,
  },
  // Figma 26:799: catatan akses 74px, radius 8, latar background.
  accessNote: {
    borderRadius: 8,
    padding: spacing.md,
    backgroundColor: colors.light.background,
  },
  accessNoteText: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    lineHeight: 15,
    color: colors.light.textPrimary,
  },
  action: {
    marginTop: spacing.md,
  },
  retry: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.primary,
  },
});
