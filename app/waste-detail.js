// WasteDetailScreen — detail insiden waste / kehilangan (read-only)
// Figma: 10 · Owner Mitra · Detail insiden waste dan kehilangan · Tablet
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import Icon from '../src/components/Icon';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { createWasteApi } from '../src/api/waste';
import { createLossReportsApi } from '../src/api/loss-reports';
import { createApiRequestWrapper } from '../src/api/api';
import { colors, spacing, typography } from '../src/theme/tokens';
import Card from '../src/components/Card';
import Badge from '../src/components/Badge';
import BaseButton from '../src/components/BaseButton';
import EmptyState from '../src/components/EmptyState';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';
import { INCIDENT_KIND, buildIncidentRows, reviewBadge } from '../src/waste/incidents';

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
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

export default function WasteDetailScreen() {
  const { kind = INCIDENT_KIND.WASTE, id } = useLocalSearchParams();
  const router = useRouter();
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const activeRole = user?.memberships?.find((m) => m.outletId === outletId)?.role || selection?.activeRole;
  const outletLabel =
    user?.memberships?.find((m) => m.outletId === outletId)?.outletName || 'Outlet';
  const isOwner = activeRole === 'OWNER_MITRA' || activeRole === 'OWNER';
  const navRole = isOwner ? 'ownerMitra' : activeRole === 'CREW' ? 'crew' : 'manager';
  const roleLabel = activeRole || 'CREW';
  const isLoss = kind === INCIDENT_KIND.LOSS;

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadIncident = useCallback(async () => {
    if (!id || !outletId) return;
    try {
      const request = createApiRequestWrapper(apiRequest);
      const [wasteResult, lossResult] = await Promise.allSettled([
        createWasteApi({ request }).listWaste(outletId, { pageSize: 100 }),
        createLossReportsApi({ request }).listLossReports(outletId, {}),
      ]);
      const wasteBody = wasteResult.status === 'fulfilled' ? wasteResult.value : null;
      const lossBody = lossResult.status === 'fulfilled' ? lossResult.value : null;
      // Dipetakan lewat buildIncidentRows agar format baris konsisten dengan daftar insiden.
      const rows = buildIncidentRows({
        wasteRecords: wasteBody?.data?.waste || wasteBody?.waste || [],
        lossReports: Array.isArray(lossBody) ? lossBody : lossBody?.data || [],
      });
      const found = rows.find((row) => row.kind === kind && row.id === id) || null;
      setRecord(found);
      setError(found ? null : 'Insiden tidak ditemukan pada outlet aktif.');
    } catch (err) {
      setError(err?.message || 'Detail insiden gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [id, outletId, kind, apiRequest]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  const review = isLoss ? reviewBadge(record?.review) : null;

  return (
    <AppShell
      navRole={navRole}
      active="waste"
      title={isLoss ? 'Detail Kehilangan' : 'Detail Waste'}
      subtitle="Informasi insiden dan hasil review Manager (read-only)."
      roleLabel={roleLabel}
      outletLabel={outletLabel}
      scopeLabel={outletLabel}
      contentStyle={styles.container}
    >
      {error && <Notice message={error} type="error" />}
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.light.primary} />
        </View>
      ) : !record ? (
        <EmptyState icon={<Icon name="search-outline" size={40} />} title="Insiden tidak ditemukan" subtitle="Kembali ke daftar waste untuk memilih insiden lain." />
      ) : (
        <>
          <Card style={styles.card}>
            <View style={styles.summaryHeader}>
              <Badge label={isLoss ? 'Kehilangan' : 'Waste'} variant={isLoss ? 'warning' : 'default'} size="sm" />
              {review ? <Badge label={review.label} variant={review.tone} size="sm" /> : null}
            </View>
            <Text style={styles.cardTitle}>{record.itemName}</Text>
            <Text style={styles.cardMeta}>
              {formatDate(record.date)}
              {record.reporter ? ` · dilaporkan oleh ${record.reporter}` : ''}
            </Text>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Informasi insiden</Text>
            <DetailRow label="Item" value={record.itemName} />
            <DetailRow label="Jumlah" value={`${record.quantity} ${record.unit}`.trim()} />
            <DetailRow label={isLoss ? 'Alasan' : 'Kategori'} value={record.category} />
            <DetailRow label="Keterangan" value={record.description} />
          </Card>

          {isLoss && review ? (
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Hasil review Manager</Text>
              <DetailRow label="Status" value={review.label} />
              <DetailRow label="Direview oleh" value={record.reviewedBy?.name} />
              <DetailRow label="Waktu review" value={formatDate(record.reviewedAt)} />
              <DetailRow label="Catatan" value={record.reviewNote} />
              {record.review === 'PENDING' ? (
                <Text style={styles.cardMeta}>Menunggu keputusan Manager outlet.</Text>
              ) : null}
            </Card>
          ) : null}

          {isOwner ? (
            <Card style={styles.card}>
              <Text style={styles.cardMeta}>
                Mode read-only: Owner Mitra memantau insiden dan hasil review, tetapi tidak dapat
                mencatat, mengubah, atau mereview.
              </Text>
            </Card>
          ) : null}

          <BaseButton label="Kembali ke daftar" onPress={() => router.back()} fullWidth size="lg" />
        </>
      )}
    </AppShell>
  );
}


const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  card: { padding: spacing.lg, gap: spacing.sm },
  summaryHeader: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  cardMeta: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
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
    width: 120,
  },
  detailValue: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
    flex: 1,
  },
  loading: { padding: spacing.xl, alignItems: 'center' },
  icon: { fontSize: 40 },
});

