// NotificationsScreen — Figma 171:294 · Inbox & Notifikasi (data nyata dari backend)
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { useAuth } from '../src/auth/AuthContext';
import { createApiRequestWrapper } from '../src/api/api';
import { createNotificationsApi } from '../src/notifications/api';
import { groupByDay } from '../src/notifications/grouping';
import ScreenFrame from '../src/components/ScreenFrame';
import ActivityNav from '../src/components/ActivityNav';
import Notice from '../src/components/Notice';
import { colors, spacing, typography, radii } from '../src/theme/tokens';

// Figma "Inbox & Notifikasi": dua pill filter, bukan filter per tipe.
const FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'unread', label: 'Belum dibaca' },
];

const TYPE_LABEL = {
  STOCK: 'PERSEDIAAN',
  WASTE: 'OPERASIONAL',
  LOSS_REPORT: 'KEHILANGAN',
  QRIS_PENDING: 'PEMBAYARAN',
};

const SEVERITY_COLOR = {
  CRITICAL: colors.light.danger,
  WARNING: colors.light.maroon,
  INFO: colors.light.textSecondary,
};

function formatTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// Backend menurunkan unreadCount dari severity !== INFO; tidak ada flag baca
// per item, jadi filter "Belum dibaca" memakai aturan yang sama.
function isUnread(item) {
  return item.severity !== 'INFO';
}

export default function NotificationsScreen() {
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const role = user?.memberships?.find((m) => m.outletId === outletId)?.role || selection?.activeRole;
  const roleLabel = role === 'ADMIN_PUSAT' ? 'OWNER PUSAT'
    : role === 'OWNER_MITRA' || role === 'OWNER' ? 'OWNER MITRA'
    : role === 'MANAGER' ? 'MANAGER' : 'CREW OUTLET';

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({ count: 0, unreadCount: 0 });
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const loadNotifications = useCallback(async () => {
    if (!outletId) {
      setError('Pilih outlet aktif terlebih dahulu.');
      setLoading(false);
      return;
    }
    try {
      const api = createNotificationsApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await api.getNotifications(outletId);
      setItems(data.notifications);
      setSummary({ count: data.count, unreadCount: data.unreadCount });
      setError(null);
    } catch (err) {
      setError(err?.message || 'Notifikasi gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId, apiRequest]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadNotifications();
    });
    return () => {
      active = false;
    };
  }, [loadNotifications]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadNotifications();
  }, [loadNotifications]);

  const visibleItems = filter === 'unread' ? items.filter(isUnread) : items;
  const selected = visibleItems.find((item) => item.id === selectedId) ?? null;

  // Figma "Inbox & Notifikasi · Tablet": daftar dikelompokkan per hari.
  const groups = useMemo(() => groupByDay(visibleItems), [visibleItems]);

  return (
    <ScreenFrame>
      <View style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.brandRow}>
            <Text style={styles.brand}>Seroo.</Text>
            <Text style={styles.role}>{roleLabel}</Text>
          </View>
          <Text style={styles.scope}>Konten mengikuti role dan outlet aktif</Text>
          <View style={styles.divider} />
          <View style={styles.titleRow}>
            <Text style={styles.title}>Notifikasi</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{summary.unreadCount} PERLU TINDAKAN</Text>
            </View>
          </View>

          <View style={styles.chips}>
            {FILTERS.map((item) => {
              const active = filter === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => setFilter(item.key)}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {error ? (
            <Notice message={error} type="error" />
          ) : loading ? (
            <Text style={styles.emptyText}>Memuat notifikasi...</Text>
          ) : visibleItems.length === 0 ? (
            <Text style={styles.emptyText}>
              {filter === 'unread'
                ? 'Tidak ada notifikasi yang perlu tindakan.'
                : 'Tidak ada notifikasi untuk outlet ini.'}
            </Text>
          ) : isWide ? (
            <View style={styles.columns}>
              <View style={styles.panel}>
                {groups.map((group) => (
                  <View key={group.day} style={styles.group}>
                    <Text style={styles.groupTitle}>{group.day}</Text>
                    {group.items.map((item) => {
                      const active = item.id === selectedId;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => setSelectedId(item.id)}
                          style={[styles.row, active && styles.rowActive]}
                        >
                          <Text style={styles.rowTitle}>{item.title}</Text>
                          <Text style={styles.rowBody} numberOfLines={2}>
                            {TYPE_LABEL[item.type] || item.type} · {item.body}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}
              </View>

              <View style={styles.panel}>
                <Text style={styles.panelKicker}>DETAIL NOTIFIKASI</Text>
                {selected ? (
                  <View style={styles.detail}>
                    <Text style={styles.detailTitle}>{selected.title}</Text>
                    <Text style={styles.detailBody}>{selected.body}</Text>
                    <Text style={styles.detailMeta}>
                      {TYPE_LABEL[selected.type] || selected.type} ·{' '}
                      {formatTime(selected.createdAt)}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.detail}>
                    <Text style={styles.detailTitle}>
                      Pilih notifikasi untuk melihat detail
                    </Text>
                    <Text style={styles.detailBody}>
                      Tampilan detail menampilkan waktu, sumber, outlet terkait, dan
                      tindakan lanjutan sesuai akses.
                    </Text>
                    <Text style={styles.detailStrong}>
                      Akses data mengikuti role dan outlet aktif.
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ) : (
            visibleItems.map((item) => (
              <View key={item.id} style={styles.card}>
                <Text
                  style={[
                    styles.cardTag,
                    { color: SEVERITY_COLOR[item.severity] || colors.light.maroon },
                  ]}
                >
                  {isUnread(item)
                    ? `BARU · ${TYPE_LABEL[item.type] || item.type}`
                    : TYPE_LABEL[item.type] || item.type}
                </Text>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardBody}>{item.body}</Text>
                <Text style={styles.cardTime}>{formatTime(item.createdAt)}</Text>
              </View>
            ))
          )}

          <Text style={styles.footer}>Notifikasi dibatasi oleh role dan outlet pengguna.</Text>
        </ScrollView>
        <ActivityNav />
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.light.background },
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xl },
  brandRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  brand: { ...typography.fontFamily.display, fontSize: 28, color: colors.light.primary },
  role: { ...typography.fontFamily.bold, fontWeight: typography.weights.bold, fontSize: 9, color: colors.light.textSecondary, marginBottom: spacing.sm },
  scope: { ...typography.fontFamily.medium, fontSize: 10, color: colors.light.maroon, marginTop: spacing.sm },
  divider: { height: 1, backgroundColor: colors.light.border, marginVertical: spacing.md },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...typography.fontFamily.display, fontSize: 25, color: colors.light.textPrimary },
  badge: { backgroundColor: colors.light.surfaceMuted, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  badgeText: { ...typography.fontFamily.bold, fontWeight: typography.weights.bold, fontSize: 9, color: colors.light.maroon },
  chips: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md },
  // Pill filter 34px radius 17, sama dengan layar Audit.
  pill: { height: 34, paddingHorizontal: spacing.lg, justifyContent: 'center', borderRadius: 17, borderWidth: 1, borderColor: colors.light.border, backgroundColor: colors.light.surface },
  pillActive: { backgroundColor: colors.light.primary, borderColor: colors.light.primary },
  pillText: { ...typography.fontFamily.semibold, fontWeight: typography.weights.semibold, fontSize: 11, color: colors.light.textSecondary },
  pillTextActive: { color: colors.light.onPrimary },
  columns: { flexDirection: 'row', gap: spacing.xl, alignItems: 'flex-start' },
  panel: { flex: 1, backgroundColor: colors.light.surface, borderWidth: 1, borderColor: colors.light.border, borderRadius: radii.md, padding: spacing.lg, gap: spacing.sm },
  group: { gap: spacing.xs },
  groupTitle: { ...typography.fontFamily.bold, fontWeight: typography.weights.bold, fontSize: 9, letterSpacing: 0.6, color: colors.light.textSecondary, marginTop: spacing.xs },
  row: { paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radii.sm, gap: 2 },
  rowActive: { backgroundColor: colors.light.surfaceMuted },
  rowTitle: { ...typography.fontFamily.display, fontSize: 14, color: colors.light.textPrimary },
  rowBody: { ...typography.fontFamily.regular, fontSize: 11, lineHeight: 16, color: colors.light.textSecondary },
  panelKicker: { ...typography.fontFamily.bold, fontWeight: typography.weights.bold, fontSize: 9, letterSpacing: 0.6, color: colors.light.textSecondary },
  detail: { gap: spacing.sm },
  detailTitle: { ...typography.fontFamily.display, fontSize: 22, lineHeight: 28, color: colors.light.textPrimary },
  detailBody: { ...typography.fontFamily.regular, fontSize: 12, lineHeight: 18, color: colors.light.textSecondary },
  detailStrong: { ...typography.fontFamily.bold, fontWeight: typography.weights.bold, fontSize: 11, color: colors.light.maroon },
  detailMeta: { ...typography.fontFamily.medium, fontSize: 10, color: colors.light.maroon },
  card: { backgroundColor: colors.light.surface, borderWidth: 1, borderColor: colors.light.border, borderRadius: radii.lg - 1, padding: spacing.md, gap: 5, marginBottom: spacing.sm },
  cardTag: { ...typography.fontFamily.bold, fontWeight: typography.weights.bold, fontSize: 9, color: colors.light.maroon },
  cardTitle: { ...typography.fontFamily.display, fontSize: 14, color: colors.light.textPrimary },
  cardBody: { ...typography.fontFamily.regular, fontSize: 9, color: colors.light.textSecondary },
  cardTime: { ...typography.fontFamily.regular, fontSize: 8, color: colors.light.textSecondary },
  emptyText: { ...typography.fontFamily.regular, fontSize: 10, color: colors.light.textSecondary, textAlign: 'center', marginTop: spacing.lg },
  footer: { ...typography.fontFamily.regular, fontSize: 9, color: colors.light.textSecondary, textAlign: 'center', marginTop: spacing.lg },
});
