// HandoverScreen — serah terima shift: Crew mengirim, Manager memeriksa
// Figma: 16 · Crew · Serah terima shift (180:215), 17 · Manager · Terima serah terima (180:252)
// Model backend memakai outlet sebagai tujuan serah terima (nextOutlet = outlet yang sama);
// detail shift & penerima ditulis di ringkasan/catatan.
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
import Icon from '../src/components/Icon';
import { useAuth } from '../src/auth/AuthContext';
import { navRoleForRole } from '../src/auth/routePolicy';
import { createHandoverApi } from '../src/api/handover';
import { createApiRequestWrapper } from '../src/api/api';
import { colors, spacing, typography } from '../src/theme/tokens';
import Card from '../src/components/Card';
import Input from '../src/components/Input';
import BaseButton from '../src/components/BaseButton';
import Badge from '../src/components/Badge';
import EmptyState from '../src/components/EmptyState';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';
import Modal from '../src/components/Modal';

const STATUS_LABEL = { PENDING: 'Menunggu', ACCEPTED: 'Diterima', REJECTED: 'Ditolak', CONFIRMED: 'Disahkan' };
const STATUS_TONE = { PENDING: 'warning', ACCEPTED: 'success', REJECTED: 'danger', CONFIRMED: 'success' };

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

export default function HandoverScreen() {
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const membership = user?.memberships?.find((m) => m.outletId === outletId);
  const role = membership?.role;
  const outletName = membership?.outletName || 'Outlet';
  const isManager = role === 'MANAGER';

  const [handovers, setHandovers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [form, setForm] = useState({
    summary: '',
    cashHandover: '',
    checklistAgenda: '',
    checklistService: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewStatus, setReviewStatus] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState(null);

  const loadHandovers = useCallback(async () => {
    if (!outletId) return;
    try {
      const api = createHandoverApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await api.listHandovers(outletId);
      setHandovers(data?.data?.handovers || []);
      setError(null);
    } catch (err) {
      setError(err?.message || 'Serah terima gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId, apiRequest]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);
    if (!form.summary.trim()) {
      setError('Ringkasan shift wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const api = createHandoverApi({ request: createApiRequestWrapper(apiRequest) });
      await api.createHandover(outletId, {
        currentOutlet: outletId,
        nextOutlet: outletId,
        summary: form.summary.trim(),
        cashHandover: form.cashHandover.trim() || undefined,
        checklistAgenda: form.checklistAgenda.trim() || undefined,
        checklistService: form.checklistService.trim() || undefined,
        notes: form.notes.trim() || undefined,
      });
      setForm({
        summary: '',
        cashHandover: '',
        checklistAgenda: '',
        checklistService: '',
        notes: '',
      });
      setSuccess('Serah terima terkirim dan menunggu pemeriksaan Manager.');
      await loadHandovers();
    } catch (err) {
      setError(err?.message || 'Serah terima gagal dikirim.');
    } finally {
      setSubmitting(false);
    }
  };

  const openReview = (handover, status) => {
    setReviewTarget(handover);
    setReviewStatus(status);
    setReviewNote('');
    setReviewError(null);
  };

  const handleReview = async () => {
    if (!reviewTarget || !reviewStatus) return;
    if (reviewStatus === 'REJECTED' && !reviewNote.trim()) {
      setReviewError('Catatan penolakan wajib diisi.');
      return;
    }
    setReviewError(null);
    setReviewSaving(true);
    try {
      const api = createHandoverApi({ request: createApiRequestWrapper(apiRequest) });
      await api.reviewHandover(outletId, reviewTarget.id, {
        status: reviewStatus,
        notes: reviewNote.trim() || undefined,
      });
      setReviewTarget(null);
      setReviewStatus(null);
      setSuccess(
        reviewStatus === 'ACCEPTED' ? 'Serah terima diterima.' : 'Serah terima ditolak.',
      );
      await loadHandovers();
    } catch (err) {
      setReviewError(err?.message || 'Keputusan gagal disimpan.');
    } finally {
      setReviewSaving(false);
    }
  };

  const navRole = navRoleForRole(role);

  return (
    <AppShell
      navRole={navRole}
      active="handover"
      title="Serah terima shift"
      subtitle={
        isManager
          ? 'Periksa kas, catatan, dan checklist sebelum menerima serah terima.'
          : 'Kirim ringkasan shift agar diperiksa Manager.'
      }
      roleLabel={role || 'CREW'}
      outletLabel={outletName}
      scopeLabel={outletName}
      contentStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadHandovers();
          }}
        />
      }
    >
      {error && <Notice message={error} type="error" />}
      {success && <Notice message={success} type="success" />}

      {role === 'CREW' ? (
        <Card style={styles.formCard}>
          <Text style={styles.cardTitle}>Serah terima shift</Text>
          <Text style={styles.hint}>
            Diserahkan oleh {user?.name || '—'} · {outletName}
          </Text>
          <Input
            label="Ringkasan shift"
            value={form.summary}
            onChangeText={(v) => setForm({ ...form, summary: v })}
            placeholder="Contoh: shift pagi → sore, 2 pesanan tertunda"
          />
          <Input
            label="Kas diserahkan (Rp)"
            value={form.cashHandover}
            onChangeText={(v) => setForm({ ...form, cashHandover: v })}
            placeholder="Nominal kas fisik yang diserahkan"
            keyboardType="numeric"
          />
          <Input
            label="Checklist agenda"
            value={form.checklistAgenda}
            onChangeText={(v) => setForm({ ...form, checklistAgenda: v })}
            placeholder="Agenda atau tugas yang belum selesai"
          />
          <Input
            label="Checklist layanan"
            value={form.checklistService}
            onChangeText={(v) => setForm({ ...form, checklistService: v })}
            placeholder="Kondisi stok, waste, kebersihan outlet"
          />
          <Input
            label="Catatan untuk shift berikutnya"
            value={form.notes}
            onChangeText={(v) => setForm({ ...form, notes: v })}
            placeholder="Catatan stok, pesanan tertunda, kondisi outlet"
          />
          <BaseButton
            label="Kirim serah terima"
            onPress={handleSubmit}
            loading={submitting}
            fullWidth
            size="lg"
          />
        </Card>
      ) : null}

      <Text style={styles.sectionTitle}>Riwayat serah terima</Text>
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.light.primary} />
        </View>
      ) : handovers.length === 0 ? (
        <EmptyState
          icon={<Icon name="swap-horizontal-outline" size={40} />}
          title="Belum ada serah terima"
          subtitle="Serah terima shift akan muncul di sini setelah dikirim Crew."
        />
      ) : (
        handovers.map((handover) => (
          <Card key={handover.id} style={styles.itemCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.itemTitle}>{handover.crewName || 'Crew'}</Text>
              <Badge
                label={STATUS_LABEL[handover.status] || handover.status}
                variant={STATUS_TONE[handover.status] || 'default'}
                size="sm"
              />
            </View>
            <Text style={styles.itemMeta}>
              {formatDateTime(handover.handoverAt || handover.createdAt)}
            </Text>
            {handover.summary ? (
              <Text style={styles.itemText}>Ringkasan: {handover.summary}</Text>
            ) : null}
            {handover.cashHandover ? (
              <Text style={styles.itemText}>Kas diserahkan: {handover.cashHandover}</Text>
            ) : null}
            {handover.checklistAgenda ? (
              <Text style={styles.itemText}>Agenda: {handover.checklistAgenda}</Text>
            ) : null}
            {handover.checklistService ? (
              <Text style={styles.itemText}>Layanan: {handover.checklistService}</Text>
            ) : null}
            {handover.notes ? <Text style={styles.itemText}>Catatan: {handover.notes}</Text> : null}
            {isManager && handover.status === 'PENDING' ? (
              <View style={styles.actions}>
                <View style={styles.actionButton}>
                  <BaseButton
                    label="Terima"
                    onPress={() => openReview(handover, 'ACCEPTED')}
                    size="sm"
                  />
                </View>
                <View style={styles.actionButton}>
                  <BaseButton
                    label="Tolak"
                    onPress={() => openReview(handover, 'REJECTED')}
                    variant="danger"
                    size="sm"
                  />
                </View>
              </View>
            ) : null}
          </Card>
        ))
      )}

      <Modal
        visible={Boolean(reviewTarget)}
        onClose={() => {
          if (!reviewSaving) {
            setReviewTarget(null);
            setReviewStatus(null);
          }
        }}
        title={reviewStatus === 'ACCEPTED' ? 'Terima serah terima' : 'Tolak serah terima'}
        subtitle={reviewTarget ? `Diserahkan oleh ${reviewTarget.crewName || 'Crew'}` : ''}
        footer={
          <BaseButton
            label={reviewStatus === 'ACCEPTED' ? 'Terima' : 'Tolak serah terima'}
            onPress={handleReview}
            loading={reviewSaving}
            fullWidth
            size="lg"
            variant={reviewStatus === 'ACCEPTED' ? 'primary' : 'danger'}
          />
        }
      >
        <View style={styles.modalContent}>
          {reviewError && <Notice message={reviewError} type="error" />}
          <Text style={styles.hint}>
            {reviewStatus === 'ACCEPTED'
              ? 'Serah terima ditandai diterima beserta waktu penerimaan.'
              : 'Tulis alasan penolakan agar Crew dapat memperbaiki.'}
          </Text>
          {reviewStatus === 'REJECTED' ? (
            <Input
              label="Alasan penolakan"
              value={reviewNote}
              onChangeText={setReviewNote}
              placeholder="Contoh: kas fisik belum dihitung ulang"
              maxLength={500}
            />
          ) : null}
        </View>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  formCard: { padding: spacing.lg, gap: spacing.md },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  hint: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
  },
  sectionTitle: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.md,
  },
  loading: { padding: spacing.xl, alignItems: 'center' },
  itemCard: { padding: spacing.lg, gap: spacing.xs },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
    flex: 1,
  },
  itemMeta: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  itemText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  actionButton: { flex: 1 },
  modalContent: { padding: spacing.md, gap: spacing.md },
});
