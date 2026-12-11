// StockRequestDetailScreen — detail & keputusan permintaan stok (Manager)
// Figma: 17 · Manager · Detail permintaan stok · Tablet (298:7827)
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TextInput, useWindowDimensions } from 'react-native';
import Icon from '../src/components/Icon';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { createStockRequestsApi } from '../src/api/stock-requests';
import { createApiRequestWrapper } from '../src/api/api';
import { colors, spacing, typography, radii } from '../src/theme/tokens';
import Card from '../src/components/Card';
import Badge from '../src/components/Badge';
import BaseButton from '../src/components/BaseButton';
import EmptyState from '../src/components/EmptyState';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';
import Modal from '../src/components/Modal';

function statusLabel(status) {
  if (status === 'PENDING') return 'Menunggu';
  if (status === 'APPROVED') return 'Disetujui';
  if (status === 'REJECTED') return 'Ditolak';
  return 'Selesai';
}

function statusTone(status) {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED') return 'danger';
  if (status === 'PENDING') return 'warning';
  return 'default';
}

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

export default function StockRequestDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { width } = useWindowDimensions();
  // Figma 17: HP menumpuk semua kartu (390px), tablet memakai dua kolom 300/636.
  const isPhone = width < 768;
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const membership = user?.memberships?.find((m) => m.outletId === outletId);
  const role = membership?.role;
  const outletName = membership?.outletName || 'Outlet';
  const isManager = role === 'MANAGER';

  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [decision, setDecision] = useState(null); // 'APPROVED' | 'REJECTED'
  const [decisionNote, setDecisionNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState(null);
  const [success, setSuccess] = useState(null);

  const loadRequest = useCallback(async () => {
    if (!outletId || !id) return;
    try {
      const api = createStockRequestsApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await api.listRequests(outletId);
      const list = data?.data?.requests || data?.requests || [];
      const found = list.find((row) => row.id === id) || null;
      setRequest(found);
      setError(found ? null : 'Permintaan tidak ditemukan pada outlet aktif.');
    } catch (err) {
      setError(err?.message || 'Detail permintaan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [outletId, id, apiRequest]);

  useEffect(() => {
    loadRequest();
  }, [loadRequest]);

  const handleDecision = useCallback(async () => {
    if (!decision || submitting || !request) return;
    if (decision === 'REJECTED' && !decisionNote.trim()) {
      setDecisionError('Alasan penolakan wajib diisi.');
      return;
    }
    setDecisionError(null);
    setSubmitting(true);
    try {
      const api = createStockRequestsApi({ request: createApiRequestWrapper(apiRequest) });
      await api.processRequest(outletId, request.id, {
        status: decision,
        decisionNote: decisionNote.trim() || undefined,
      });
      setDecision(null);
      setDecisionNote('');
      setSuccess(
        decision === 'APPROVED'
          ? 'Permintaan disetujui. Stok belum berubah sampai stok masuk dicatat.'
          : 'Permintaan ditolak.',
      );
      await loadRequest();
    } catch (err) {
      setDecisionError(err?.message || 'Keputusan gagal disimpan.');
    } finally {
      setSubmitting(false);
    }
  }, [decision, submitting, decisionNote, outletId, request, apiRequest, loadRequest]);

  const pending = request?.status === 'PENDING';
  const showActions = isManager && pending;

  return (
    <AppShell
      navRole={role === 'MANAGER' ? 'manager' : 'crew'}
      active="permintaan"
      title="Detail Permintaan Stok"
      subtitle={`Outlet: ${outletName}`}
      roleLabel={role || 'CREW'}
      outletLabel={outletName}
      scopeLabel={outletName}
      contentStyle={styles.container}
    >
      {error && <Notice message={error} type="error" />}
      {success && <Notice message={success} type="success" />}
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.light.primary} />
        </View>
      ) : !request ? (
        <EmptyState
          icon={<Icon name="cube-outline" size={40} />}
          title="Permintaan tidak ditemukan"
          subtitle="Kembali ke daftar permintaan untuk memilih permintaan lain."
        />
      ) : (
        <>
          <Card style={styles.headerCard}>
            <View style={styles.headerTop}>
              <Text style={styles.requestId}>
                REQ-{String(request.id).slice(0, 8).toUpperCase()}
              </Text>
              <Badge
                label={statusLabel(request.status)}
                variant={statusTone(request.status)}
                size="sm"
              />
            </View>
            <Text style={styles.requestDate}>Diajukan · {formatDateTime(request.createdAt)}</Text>
          </Card>

          <View style={isPhone ? styles.stack : styles.row}>
            <Card style={isPhone ? styles.requesterCardPhone : styles.requesterCard}>
              <View style={styles.requesterHeader}>
                <View style={styles.accent} />
                <Text style={styles.cardTitle}>Pemohon</Text>
              </View>
              <Text style={styles.requesterName}>{request.requestedBy?.name || '—'}</Text>
              <Text style={styles.requesterInfo}>{outletName}</Text>
            </Card>

            <Card style={isPhone ? styles.detailCardPhone : styles.detailCard}>
              <Text style={styles.cardTitle}>Rincian kebutuhan</Text>
              {(request.items || []).map((item) => (
                <View key={item.id} style={styles.itemRow}>
                  <Text style={styles.itemName} numberOfLines={1}>{item.itemName}</Text>
                  <Text style={styles.itemQty}>
                    {item.quantity} {item.unit}
                  </Text>
                </View>
              ))}
              {(request.items || []).length === 0 ? (
                <Text style={styles.mutedText}>Tidak ada item pada permintaan ini.</Text>
              ) : null}
              <Text style={styles.fieldLabel}>Alasan permintaan</Text>
              <View style={styles.reasonSurface}>
                <Text style={styles.reasonValue}>{request.note || 'Tidak ada catatan.'}</Text>
              </View>
              <Text style={styles.hint}>Periksa kebutuhan operasional.</Text>
            </Card>
          </View>

          <Text style={[styles.policyText, isPhone && styles.policyBox]}>
            Persetujuan tidak otomatis menambah saldo. Manager mencatat stok masuk setelah barang
            diterima secara fisik.
          </Text>

          {!pending ? (
            <Card style={styles.decisionCard}>
              <Text style={styles.cardTitle}>Hasil keputusan</Text>
              <Text style={styles.decisionLine}>
                {statusLabel(request.status)} · {request.processedBy?.name || '—'} ·{' '}
                {formatDateTime(request.processedAt)}
              </Text>
              {request.decisionNote ? (
                <Text style={styles.decisionNote}>Alasan: {request.decisionNote}</Text>
              ) : null}
            </Card>
          ) : null}

          {showActions ? (
            <View style={styles.actions}>
              <View style={isPhone ? styles.actionButtonPhone : styles.actionButton}>
                <BaseButton
                  label="Setujui permintaan"
                  onPress={() => {
                    setDecisionError(null);
                    setDecision('APPROVED');
                  }}
                  size="sm"
                />
              </View>
              <View style={isPhone ? styles.actionButtonPhone : styles.actionButton}>
                <BaseButton
                  label="Tolak + alasan"
                  onPress={() => {
                    setDecisionError(null);
                    setDecision('REJECTED');
                  }}
                  variant="danger"
                  size="sm"
                />
              </View>
            </View>
          ) : null}

          <Text style={styles.auditNote}>
            Keputusan tercatat di riwayat permintaan beserta pelaku, waktu, dan alasan.
          </Text>

          <BaseButton
            label="Kembali ke daftar"
            onPress={() => router.back()}
            variant="ghost"
            size="sm"
          />
        </>
      )}

      <Modal
        visible={Boolean(decision)}
        onClose={() => {
          if (!submitting) setDecision(null);
        }}
        title={decision === 'APPROVED' ? 'Setujui Permintaan' : 'Tolak Permintaan'}
        subtitle={
          decision === 'APPROVED'
            ? 'Persetujuan tidak mengubah stok. Stok masuk dicatat terpisah.'
            : 'Jelaskan alasan penolakan untuk pemohon.'
        }
        footer={
          <BaseButton
            label={decision === 'APPROVED' ? 'Setujui' : 'Tolak permintaan'}
            onPress={handleDecision}
            loading={submitting}
            fullWidth
            size="lg"
            variant={decision === 'APPROVED' ? 'primary' : 'danger'}
          />
        }
      >
        <View style={styles.modalContent}>
          {decisionError && <Notice message={decisionError} type="error" />}
          <Text style={styles.modalText}>
            {decision === 'APPROVED'
              ? 'Permintaan ditandai disetujui dan menunggu penerimaan barang fisik.'
              : 'Permintaan akan ditutup tanpa perubahan stok.'}
          </Text>
          {decision === 'REJECTED' ? (
            <TextInput
              style={styles.reasonInput}
              value={decisionNote}
              onChangeText={setDecisionNote}
              multiline
              maxLength={500}
              placeholder="Alasan penolakan (wajib)"
              placeholderTextColor={colors.light.textTertiary}
            />
          ) : null}
        </View>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  loading: { padding: spacing.xl, alignItems: 'center' },
  headerCard: { padding: spacing.lg, gap: spacing.sm },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  requestId: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  requestDate: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 20 },
  stack: { gap: spacing.md },
  // Figma: kartu pemohon 300, kartu rincian 636 (gap 20 dari 956px konten).
  requesterCard: { flex: 300, minHeight: 104, padding: spacing.lg, gap: spacing.xs },
  detailCard: { flex: 636, minHeight: 240, padding: spacing.lg, gap: spacing.sm },
  // HP (Figma 17 · Handphone): kartu ditumpuk dan accent bar 4x23 di depan judul Pemohon.
  requesterCardPhone: { minHeight: 94, padding: spacing.lg, gap: spacing.xs },
  detailCardPhone: { padding: spacing.lg, gap: spacing.sm },
  requesterHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  accent: {
    width: 4,
    height: 23,
    borderRadius: 2,
    backgroundColor: colors.light.primary,
  },
  policyBox: {
    backgroundColor: colors.light.warningSurface,
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  actionButtonPhone: { flex: 1 },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  requesterName: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  requesterInfo: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.light.divider,
  },
  itemName: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
    flex: 1,
  },
  itemQty: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.maroon,
  },
  mutedText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  fieldLabel: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.sm,
  },
  reasonSurface: {
    minHeight: 42,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surfaceSecondary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  reasonValue: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  hint: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  policyText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    lineHeight: 20,
    color: colors.light.textSecondary,
  },
  decisionCard: { padding: spacing.lg, gap: spacing.sm },
  decisionLine: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  decisionNote: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  actions: { flexDirection: 'row', gap: spacing.md },
  actionButton: { width: 240 },
  auditNote: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  modalContent: { gap: spacing.md },
  modalText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  reasonInput: {
    minHeight: 64,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    textAlignVertical: 'top',
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
});


