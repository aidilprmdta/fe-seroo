// AppShell — navigasi & header sesuai Figma: bottom nav (HP) / sidebar (Tablet)
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import ScreenFrame from './ScreenFrame';
import FadeIn from './FadeIn';
import Icon from './Icon';
import { useAuth } from '../auth/AuthContext';
import { createApiRequestWrapper } from '../api/api';
import { createNotificationsApi } from '../notifications/api';
import { confirmAction } from '../lib/confirm';
import { colors, spacing, typography, radii } from '../theme/tokens';

export const NAV = {
  crew: {
    phone: [
      { key: 'beranda', label: 'Beranda', icon: 'home-outline', route: '/crew' },
      { key: 'menu', label: 'Menu', icon: 'grid-outline', route: '/crew/pos' },
      { key: 'qris', label: 'Verif QRIS', icon: 'checkmark-circle-outline', route: '/crew/qris-verify' },
      { key: 'pesanan', label: 'Pesanan', icon: 'list-outline', route: '/crew/orders' },
      { key: 'stok', label: 'Stok', icon: 'cube-outline', route: '/stock-requests' },
      { key: 'waste', label: 'Waste', icon: 'alert-circle-outline', route: '/waste' },
      { key: 'handover', label: 'Serah terima', icon: 'swap-horizontal-outline', route: '/handover' },
    ],
    tablet: [
      { key: 'beranda', label: 'Beranda', icon: 'home-outline', route: '/crew' },
      { key: 'menu', label: 'Kasir', icon: 'grid-outline', route: '/crew/pos' },
      { key: 'pesanan', label: 'Pesanan Saya', icon: 'list-outline', route: '/crew/orders' },
      { key: 'stok', label: 'Status Stok', icon: 'cube-outline', route: '/inventory' },
      { key: 'waste', label: 'Waste & Kehilangan', icon: 'alert-circle-outline', route: '/waste' },
      { key: 'permintaan', label: 'Permintaan Stok', icon: 'arrow-up-circle-outline', route: '/stock-requests' },
      { key: 'handover', label: 'Serah terima', icon: 'swap-horizontal-outline', route: '/handover' },
      { key: 'profil', label: 'Profil', icon: 'person-circle-outline', route: '/profile' },
    ],
  },
  manager: {
    phone: [
      { key: 'beranda', label: 'Beranda', icon: 'home-outline', route: '/manager/dashboard' },
      { key: 'transaksi', label: 'Transaksi', icon: 'list-outline', route: '/manager/transactions' },
      { key: 'stok', label: 'Stok', icon: 'grid-outline', route: '/inventory' },
      { key: 'biaya', label: 'Biaya', icon: 'cash-outline', route: '/expenses' },
      { key: 'closing', label: 'Closing', icon: 'checkmark-circle-outline', route: '/closings' },
      { key: 'selisih', label: 'Selisih kas', icon: 'alert-circle-outline', route: '/manager/cash-difference' },
      { key: 'aktivitas', label: 'Aktivitas', icon: 'time-outline', route: '/manager/audit' },
      { key: 'laporan', label: 'Laporan', icon: 'list-outline', route: '/reports' },
      { key: 'waste', label: 'Waste', icon: 'alert-circle-outline', route: '/waste' },
    ],
    tablet: [
      { key: 'beranda', label: 'Beranda', icon: 'home-outline', route: '/manager/dashboard' },
      { key: 'menu', label: 'Menu outlet', icon: 'grid-outline', route: '/manager/availability' },
      { key: 'stok', label: 'Inventaris', icon: 'cube-outline', route: '/inventory' },
      { key: 'waste', label: 'Waste / kehilangan', icon: 'alert-circle-outline', route: '/waste' },
      { key: 'biaya', label: 'Pengeluaran', icon: 'cash-outline', route: '/expenses' },
      { key: 'closing', label: 'Closing', icon: 'checkmark-circle-outline', route: '/closings' },
      { key: 'laporan', label: 'Laporan', icon: 'list-outline', route: '/reports' },
      { key: 'transaksi', label: 'Transaksi', icon: 'list-outline', route: '/manager/transactions' },
      { key: 'selisih', label: 'Selisih kas', icon: 'alert-circle-outline', route: '/manager/cash-difference' },
      { key: 'aktivitas', label: 'Aktivitas', icon: 'time-outline', route: '/manager/audit' },
      { key: 'permintaan', label: 'Permintaan stok', icon: 'arrow-up-circle-outline', route: '/stock-requests' },
      { key: 'handover', label: 'Serah terima', icon: 'swap-horizontal-outline', route: '/handover' },
      { key: 'profil', label: 'Profil', icon: 'person-circle-outline', route: '/profile' },
    ],
  },
  ownerMitra: {
    phone: [
      { key: 'ringkasan', label: 'Ringkasan', icon: 'home-outline', route: '/owner/dashboard' },
      { key: 'menu', label: 'Menu', icon: 'grid-outline', route: '/admin/catalog' },
      { key: 'laporan', label: 'Laporan', icon: 'list-outline', route: '/reports' },
      { key: 'stok', label: 'Stok', icon: 'grid-outline', route: '/inventory' },
      { key: 'closing', label: 'Closing', icon: 'checkmark-circle-outline', route: '/closings' },
      { key: 'waste', label: 'Waste', icon: 'alert-circle-outline', route: '/waste' },
    ],
    tablet: [
      { key: 'ringkasan', label: 'Ringkasan', icon: 'home-outline', route: '/owner/dashboard' },
      { key: 'menu', label: 'Menu & harga', icon: 'grid-outline', route: '/admin/catalog' },
      { key: 'outlet', label: 'Outlet saya', icon: 'location-outline', route: '/owner/outlet-members' },
      { key: 'laporan', label: 'Laporan keuangan', icon: 'list-outline', route: '/reports' },
      { key: 'stok', label: 'Persediaan', icon: 'grid-outline', route: '/inventory' },
      { key: 'waste', label: 'Waste / kehilangan', icon: 'alert-circle-outline', route: '/waste' },
      { key: 'closing', label: 'Closing & ekspor', icon: 'checkmark-circle-outline', route: '/closings' },
      { key: 'aktivitas', label: 'Aktivitas', icon: 'time-outline', route: '/manager/audit' },
      { key: 'profil', label: 'Profil', icon: 'person-circle-outline', route: '/profile' },
    ],
  },
  ownerPusat: {
    phone: [
      { key: 'ringkasan', label: 'Ringkasan', icon: 'home-outline', route: '/admin/dashboard' },
      { key: 'menu', label: 'Master Menu', icon: 'grid-outline', route: '/admin/catalog' },
      { key: 'akun', label: 'Akun', icon: 'people-outline', route: '/admin/accounts' },
      { key: 'outlet', label: 'Outlet', icon: 'location-outline', route: '/admin/outlets' },
      { key: 'resep', label: 'Resep', icon: 'flask-outline', route: '/admin/recipes' },
      { key: 'bahan', label: 'Bahan baku', icon: 'cube-outline', route: '/admin/ingredients' },
      { key: 'keamanan', label: 'Keamanan', icon: 'shield-checkmark-outline', route: '/admin/audit' },
    ],
    tablet: [
      { key: 'ringkasan', label: 'Ringkasan', icon: 'home-outline', route: '/admin/dashboard' },
      { key: 'menu', label: 'Master menu & harga', icon: 'grid-outline', route: '/admin/catalog' },
      { key: 'akun', label: 'Manajemen akun', icon: 'people-outline', route: '/admin/accounts' },
      { key: 'outlet', label: 'Outlet & membership', icon: 'location-outline', route: '/admin/outlets' },
      { key: 'resep', label: 'Bahan baku & resep', icon: 'flask-outline', route: '/admin/recipes' },
      { key: 'bahan', label: 'Master bahan baku', icon: 'cube-outline', route: '/admin/ingredients' },
      { key: 'keamanan', label: 'Keamanan akun', icon: 'shield-checkmark-outline', route: '/admin/audit' },
      { key: 'profil', label: 'Profil', icon: 'person-circle-outline', route: '/profile' },
    ],
  },
};

export default function AppShell({
  navRole,
  active,
  title,
  subtitle,
  roleLabel,
  outletLabel = 'Outlet',
  scopeLabel,
  refreshControl,
  children,
  contentStyle,
}) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { user, selection, apiRequest, logout } = useAuth();
  const outletId = selection?.activeOutletId;
  const membership = user?.memberships?.find((item) => item.outletId === outletId);
  // Beberapa layar masih mengirim id internal sebagai label; jangan tampilkan itu.
  const outletNameOrNull = (value) => {
    if (!value || value === 'Outlet' || value === outletId) return null;
    return /^c[a-z0-9]{20,}$/i.test(value) ? null : value;
  };
  const outletName =
    outletNameOrNull(outletLabel) || membership?.outletName || 'Outlet';
  const scopeName = outletNameOrNull(scopeLabel) || outletName;
  // Identitas ditampilkan sebagai nama & nama outlet, bukan id internal / role mentah.
  const displayName = user?.name || roleLabel || 'Seroo';
  const initials = (value) =>
    String(value || 'S')
      .split(/[\s_]+/)
      .filter(Boolean)
      .map((word) => word[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  const isTablet = width >= 768;
  const items = NAV[navRole]?.[isTablet ? 'tablet' : 'phone'] || [];
  const avatarInitials = initials(displayName);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnread = useCallback(async () => {
    if (!outletId || !apiRequest) return;
    try {
      const api = createNotificationsApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await api.getNotifications(outletId);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // Badge hanya penambah informasi; gagal memuat tidak perlu mengganggu layar.
      setUnreadCount(0);
    }
  }, [outletId, apiRequest]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadUnread();
      }
    });
    return () => {
      active = false;
    };
  }, [loadUnread]);

  const renderBell = () => (
    <TouchableOpacity
      style={styles.bell}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      onPress={() => router.push('/notifications')}
      accessibilityLabel={`Notifikasi, ${unreadCount} perlu tindakan`}
    >
      <Icon name="notifications-outline" size={18} />
      {unreadCount > 0 && (
        <View style={styles.bellBadge}>
          <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const handleLogout = async () => {
    const ok = await confirmAction({
      title: 'Keluar dari Seroo?',
      message: 'Anda akan diminta login kembali.',
      confirmLabel: 'Keluar',
      destructive: true,
    });
    if (ok) logout();
  };

  const renderNavItem = (item, tablet = false) => {
    const isActive = item.key === active;
    if (tablet) {
      return (
        <TouchableOpacity
          key={item.key}
          style={[styles.tabletNavItem, isActive && styles.tabletNavActive]}
          onPress={() => router.push(item.route)}
        >
          <View style={[styles.navDot, isActive && styles.navDotActive]} />
          <Text style={[styles.tabletNavText, isActive && styles.tabletNavTextActive]}>
            {item.label}
          </Text>
        </TouchableOpacity>
      );
    }
    return (
      <TouchableOpacity
        key={item.key}
        style={[styles.navItem, isActive && styles.navActive]}
        onPress={() => router.push(item.route)}
      >
        <Icon
          name={item.icon}
          size={18}
          color={isActive ? colors.light.primary : colors.light.textSecondary}
        />
        <Text style={[styles.navLabel, isActive && styles.navTextActive]}>{item.label}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenFrame animated={false}>
      {isTablet ? (
        <View style={styles.tabletRow}>
          <View style={[styles.sidebar, { width: Math.min(222, Math.max(200, width * 0.19)) }]}>
            <View style={styles.tabletSidebarHeader}>
              <Text style={styles.tabletWordmark}>Seroo.</Text>
              <Text style={styles.tabletRole}>{roleLabel || navRole?.toUpperCase()}</Text>
            </View>

            <ScrollView
              style={styles.tabletNav}
              contentContainerStyle={styles.tabletNavContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.tabletNavSection}>MENU UTAMA</Text>
              {items.map((item) => renderNavItem(item, true))}
            </ScrollView>

            <View style={styles.sidebarProfile}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(displayName)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName} numberOfLines={1}>{displayName}</Text>
                <Text style={styles.profileOutlet} numberOfLines={1}>{outletName}</Text>
              </View>
            </View>
            <View style={styles.sidebarFooter}>
              <TouchableOpacity onPress={() => router.push('/profile')}>
                <Text style={styles.sidebarFooterLink}>Akun</Text>
              </TouchableOpacity>
              <Text style={styles.sidebarFooterDot}>·</Text>
              <TouchableOpacity onPress={handleLogout}>
                <Text style={styles.sidebarFooterLink}>Keluar</Text>
              </TouchableOpacity>
            </View>
          </View>

          <FadeIn style={styles.tabletMain}>
            <View style={styles.topbar}>
              <Text style={styles.breadcrumb}>
                {(roleLabel || 'Seroo').toLowerCase()}  /  {title || 'Beranda'}
              </Text>
              <View style={styles.phoneHeaderActions}>
                {(user?.memberships?.length ?? 0) > 1 ? (
                  <TouchableOpacity
                    style={styles.outletBadge}
                    onPress={() => router.push('/select-outlet')}
                    accessibilityRole="button"
                    accessibilityLabel={`Ganti outlet, sekarang ${outletName}`}
                  >
                    <Text style={styles.outletBadgeText} numberOfLines={1}>{outletName}</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.outletBadge}>
                    <Text style={styles.outletBadgeText} numberOfLines={1}>{outletName}</Text>
                  </View>
                )}
                {renderBell()}
              </View>
            </View>

            <ScrollView
              style={styles.tabletScroll}
              contentContainerStyle={[styles.tabletContent, contentStyle]}
              showsVerticalScrollIndicator={false}
              refreshControl={refreshControl}
            >
              <Text style={styles.tabletTitle}>{title}</Text>
              {subtitle ? <Text style={styles.tabletSubtitle}>{subtitle}</Text> : null}
              {children}
              <View style={{ height: spacing.xl }} />
            </ScrollView>
          </FadeIn>
        </View>
      ) : (
        <FadeIn style={styles.phoneRoot}>
          <ScrollView
            style={styles.phoneScroll}
            contentContainerStyle={[styles.phoneContent, contentStyle, styles.phoneContentBottom]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
          >
            <View style={styles.phoneHeader}>
              <View style={styles.phoneBrand}>
                <Text style={styles.phoneBrandTop}>Teh Tarik</Text>
                <Text style={styles.phoneWordmark}>Seroo.</Text>
                <Text style={styles.phoneAuthentic}>AUTHENTIC</Text>
                <Text style={styles.phoneRole}>{roleLabel || navRole?.toUpperCase()}</Text>
              </View>
              <View style={styles.phoneHeaderActions}>
                {renderBell()}
                <View style={styles.phoneScope}>
                  <Text style={styles.phoneScopeText} numberOfLines={1}>
                    {scopeName}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.phoneAvatar}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                  onPress={() => router.push('/profile')}
                  accessibilityLabel="Buka profil"
                >
                  <Text style={styles.phoneAvatarText}>{avatarInitials}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.phoneTitle}>{title}</Text>
            {subtitle ? <Text style={styles.phoneSubtitle}>{subtitle}</Text> : null}

            {children}
            <View style={{ height: spacing.lg }} />
          </ScrollView>

          <View style={styles.bottomNav}>{items.map((item) => renderNavItem(item))}</View>
        </FadeIn>
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  bell: {
    width: 32,
    height: 32,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: colors.light.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 8,
    color: colors.light.surface,
  },
  phoneRoot: { flex: 1, backgroundColor: colors.light.background },
  phoneScroll: { flex: 1 },
  phoneContent: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: 104 },
  phoneContentBottom: { paddingBottom: 104 },
  phoneHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  phoneBrand: { flex: 1 },
  phoneBrandTop: {
    ...typography.fontFamily.displayItalic,
    fontSize: 11,
    color: colors.light.primary,
  },
  phoneWordmark: {
    ...typography.fontFamily.display,
    fontSize: 24,
    lineHeight: 26,
    color: colors.light.primary,
  },
  phoneAuthentic: {
    ...typography.fontFamily.regular,
    fontSize: 6,
    letterSpacing: 1.6,
    color: colors.light.textSecondary,
    marginTop: 1,
  },
  phoneHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  phoneAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneAvatarText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 10,
    color: colors.light.primary,
  },
  phoneRole: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 9,
    color: colors.light.textSecondary,
    marginTop: spacing.xs,
  },
  phoneScope: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    maxWidth: 110,
    flexShrink: 1,
  },
  phoneScopeText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
    textAlign: 'center',
  },
  phoneTitle: {
    ...typography.fontFamily.display,
    fontSize: 25,
    color: colors.light.textPrimary,
    marginBottom: spacing.xs,
  },
  phoneSubtitle: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.light.textSecondary,
    marginBottom: spacing.lg,
  },
  bottomNav: {
    position: 'absolute',
    left: 9,
    right: 9,
    bottom: 8,
    height: 58,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    justifyContent: 'space-between',
  },
  navItem: {
    flex: 1,
    height: 48,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  navActive: { backgroundColor: colors.light.surfaceMuted },
  navLabel: {
    ...typography.fontFamily.medium,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
  navTextActive: { color: colors.light.primary },

  tabletRow: { flex: 1, flexDirection: 'row', backgroundColor: colors.light.background },
  sidebar: {
    backgroundColor: colors.light.maroon,
    borderRightWidth: 1,
    borderRightColor: colors.light.onBrandOverlay,
  },
  tabletSidebarHeader: {
    backgroundColor: colors.light.surface,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  tabletWordmark: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 28,
    color: colors.light.primary,
  },
  tabletRole: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 10,
    color: colors.light.textSecondary,
    marginTop: spacing.xs,
  },
  tabletNav: { flex: 1, paddingHorizontal: spacing.md, paddingTop: spacing.lg },
  tabletNavContent: { gap: spacing.xs, paddingBottom: spacing.md },
  tabletNavSection: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 9,
    letterSpacing: 1,
    color: colors.light.goldBorder,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
  },
  tabletNavItem: {
    height: 42,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 14,
  },
  tabletNavActive: { backgroundColor: colors.light.onBrandOverlay },
  navDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.light.onBrandOverlaySubtle },
  navDotActive: { backgroundColor: colors.light.goldBorder },
  tabletNavText: {
    ...typography.fontFamily.medium,
    fontSize: 13,
    color: colors.light.surface,
  },
  tabletNavTextActive: { color: colors.light.goldBorder },
  sidebarProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.light.onBrandShade,
    borderWidth: 1,
    borderColor: colors.light.onBrandBorder,
    borderRadius: radii.md,
    padding: spacing.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.light.onBrandOverlayStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 12,
    color: colors.light.surface,
  },
  profileName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.surface,
  },
  profileOutlet: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.goldBorder,
  },
  sidebarFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  sidebarFooterLink: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.goldBorder,
  },
  sidebarFooterDot: {
    fontSize: 11,
    color: colors.light.goldBorder,
  },
  tabletMain: { flex: 1 },
  topbar: {
    height: 70,
    backgroundColor: colors.light.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 30,
  },
  breadcrumb: {
    ...typography.fontFamily.medium,
    fontSize: 13,
    color: colors.light.textSecondary,
  },
  outletBadge: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  outletBadgeText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.maroon,
  },
  tabletScroll: { flex: 1 },
  tabletContent: { paddingHorizontal: 30, paddingTop: 34, paddingBottom: spacing.xxl },
  tabletTitle: {
    ...typography.fontFamily.display,
    fontSize: 30,
    color: colors.light.textPrimary,
    marginBottom: spacing.xs,
  },
  tabletSubtitle: {
    ...typography.fontFamily.regular,
    fontSize: 13,
    color: colors.light.textSecondary,
    marginBottom: spacing.xl,
  },
});
