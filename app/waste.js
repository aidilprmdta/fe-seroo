// WasteScreen — pencatatan & riwayat waste + kehilangan (sesuai schema backend)
// Figma: 05 · Owner Mitra · Waste dan kehilangan · Tablet
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, ActivityIndicator, Alert } from 'react-native';
import Icon from '../src/components/Icon';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { createWasteApi } from '../src/api/waste';
import { createLossReportsApi } from '../src/api/loss-reports';
import { createApiRequestWrapper } from '../src/api/api';
import { colors, spacing, typography, radii } from '../src/theme/tokens';
import Card from '../src/components/Card';
import ListItem from '../src/components/ListItem';
import Badge from '../src/components/Badge';
import Input from '../src/components/Input';
import BaseButton from '../src/components/BaseButton';
import EmptyState from '../src/components/EmptyState';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';
import { INCIDENT_KIND, buildIncidentRows, summarizeIncidents, reviewBadge } from '../src/waste/incidents';

function uuidv4() {
  const bytes = Crypto.getRandomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function toIsoDate(dateKey) {
  return new Date(`${dateKey}T00:00:00+07:00`).toISOString();
}

export default function WasteScreen() {
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection.activeOutletId;
  const activeRole = user?.memberships?.find((m) => m.outletId === outletId)?.role || selection.activeRole;
  const isOwner = activeRole === 'OWNER_MITRA' || activeRole === 'OWNER';
  const navRole = isOwner ? 'ownerMitra' : activeRole === 'CREW' ? 'crew' : 'manager';
  const canCreateWaste = activeRole === 'CREW' || activeRole === 'MANAGER';
  const roleLabel = activeRole || 'CREW';
  const router = useRouter();

  const [wasteRecords, setWasteRecords] = useState([]);
  const [lossReports, setLossReports] = useState([]);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('Bahan Baku');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [date, setDate] = useState(todayKey());
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const getWasteApi = useCallback(() => {
    return createWasteApi({ request: createApiRequestWrapper(apiRequest) });
  }, [apiRequest]);

  const getLossApi = useCallback(() => {
    return createLossReportsApi({ request: createApiRequestWrapper(apiRequest) });
  }, [apiRequest]);

  const loadIncidents = useCallback(async () => {
    const [wasteResult, lossResult] = await Promise.allSettled([
      getWasteApi().listWaste(outletId, { pageSize: 100 }),
      getLossApi().listLossReports(outletId, {}),
    ]);

    if (wasteResult.status === 'fulfilled') {
      const body = wasteResult.value;
      setWasteRecords(body?.data?.waste || body?.waste || []);
    } else {
      setWasteRecords([]);
    }

    if (lossResult.status === 'fulfilled') {
      const body = lossResult.value;
      setLossReports(Array.isArray(body) ? body : body?.data || []);
    } else {
      setLossReports([]);
    }

    if (wasteResult.status === 'rejected' && lossResult.status === 'rejected') {
      setError(wasteResult.reason?.message || 'Riwayat waste gagal dimuat.');
    } else {
      setError(null);
    }
    setLoading(false);
    setRefreshing(false);
  }, [outletId, getWasteApi, getLossApi]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const handleSubmit = useCallback(async () => {
    setError(null);
    if (!itemName.trim() || !category.trim() || !(Number(quantity) > 0) || !unit.trim()) {
      setError('Nama item, kategori, jumlah, dan unit wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await getWasteApi().createWaste(outletId, {
        clientTransactionId: uuidv4(),
        itemName: itemName.trim(),
        category: category.trim(),
        quantity: String(Number(quantity)),
        unit: unit.trim(),
        description: description.trim() || undefined,
        wasteDate: toIsoDate(date),
      });
      setItemName('');
      setQuantity('');
      setDescription('');
      setDate(todayKey());
      await loadIncidents();
      Alert.alert('Berhasil', 'Waste berhasil dicatat.');
    } catch (err) {
      setError(err?.message || 'Waste gagal disimpan.');
    } finally {
      setSubmitting(false);
    }
  }, [itemName, category, quantity, unit, description, date, outletId, getWasteApi, loadIncidents]);

  const stats = summarizeIncidents({ wasteRecords, lossReports });
  const incidentRows = buildIncidentRows({ wasteRecords, lossReports });

  return (
    <AppShell
      navRole={navRole}
      active="waste"
      title="Waste & Kehilangan"
      subtitle={isOwner ? 'Riwayat limbah, kehilangan bahan/produk, dan status review outlet.' : 'Pencatatan & riwayat waste outlet.'}
      roleLabel={roleLabel}
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadIncidents(); }} />}
    >
      <View style={styles.innerContent}>
        {error && <Notice message={error} type="error" />}

        <View style={styles.kpiRow}>
          <Card style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Total waste</Text>
            <Text style={styles.kpiValue}>{stats.wasteCount}</Text>
            <Text style={styles.kpiNote}>catatan limbah</Text>
          </Card>
          <Card style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Kehilangan</Text>
            <Text style={styles.kpiValue}>{stats.lossCount}</Text>
            <Text style={styles.kpiNote}>laporan kehilangan</Text>
          </Card>
          <Card style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Perlu review</Text>
            <Text style={styles.kpiValue}>{stats.pendingReview}</Text>
            <Text style={styles.kpiNote}>menunggu Manager</Text>
          </Card>
        </View>

        {canCreateWaste && (
          <Card style={styles.formCard}>
            <Text style={styles.sectionTitle}>Catat Waste</Text>
            <Input label="Nama item" value={itemName} onChangeText={setItemName} placeholder="Contoh: Teh tarik tumpah" />
            <Input label="Kategori" value={category} onChangeText={setCategory} placeholder="Bahan Baku / Produk Batal" />
            <Input label="Kuantitas" value={quantity} onChangeText={setQuantity} placeholder="0" keyboardType="numeric" />
            <Input label="Unit" value={unit} onChangeText={setUnit} placeholder="pcs / cup / kg" />
            <Input label="Tanggal" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" keyboardType="numeric" />
            <Input label="Deskripsi" value={description} onChangeText={setDescription} placeholder="Alasan waste (opsional)" />
            <BaseButton label="Simpan Waste" onPress={handleSubmit} loading={submitting} fullWidth size="lg" />
          </Card>
        )}

        <Text style={styles.sectionTitle}>Riwayat Insiden</Text>
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
          </View>
        ) : incidentRows.length === 0 ? (
          <EmptyState icon={<Icon name="trash-outline" size={40} />} title="Belum ada catatan" subtitle="Waste dan kehilangan akan muncul di sini setelah dicatat." />
        ) : (
          incidentRows.map((row) => {
            const badge = reviewBadge(row.review);
            return (
              <ListItem
                key={`${row.kind}-${row.id}`}
                title={`${row.itemName} · ${row.quantity} ${row.unit}`.trim()}
                subtitle={`${row.kind === INCIDENT_KIND.LOSS ? 'Kehilangan' : 'Waste'} · ${row.category}${row.description ? ` · ${row.description}` : ''}`}
                leading={
                  <Badge
                    label={row.kind === INCIDENT_KIND.LOSS ? 'Hilang' : 'Waste'}
                    variant={row.kind === INCIDENT_KIND.LOSS ? 'warning' : 'default'}
                    size="sm"
                  />
                }
                right={
                  <View style={styles.right}>
                    {row.review ? <Badge label={badge.label} variant={badge.tone} size="sm" /> : null}
                    <Text style={styles.date}>{(row.date || '').slice(0, 10)}</Text>
                  </View>
                }
                onPress={() =>
                  router.push({ pathname: '/waste-detail', params: { kind: row.kind, id: row.id } })
                }
              />
            );
          })
        )}
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  innerContent: { gap: spacing.md },
  header: { gap: spacing.sm },
  title: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.xxl,
    color: colors.light.textPrimary,
  },
  subtitle: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.base,
    color: colors.light.textSecondary,
  },
  formCard: { gap: spacing.md },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kpiCard: { flex: 1, minWidth: 96, gap: spacing.xs, padding: spacing.md },
  kpiLabel: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  kpiValue: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.xxl,
    color: colors.light.textPrimary,
  },
  kpiNote: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  right: { alignItems: 'flex-end', gap: spacing.xs },
  sectionTitle: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.lg,
  },
  loading: { padding: spacing.xl, alignItems: 'center' },
  icon: { fontSize: 40 },
  date: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
});
