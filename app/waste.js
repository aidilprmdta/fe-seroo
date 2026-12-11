// WasteScreen — pencatatan & riwayat waste + kehilangan (sesuai schema backend)
// Figma: 06 · Manager · Pemeriksaan waste dan kehilangan · Tablet (298:7119)
//        05 · Owner Mitra · Waste dan kehilangan · Tablet
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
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
import Modal from '../src/components/Modal';
import {
  INCIDENT_KIND,
  buildIncidentRows,
  reviewBadge,
  reviewNoteError,
  summarizeIncidents,
} from '../src/waste/incidents';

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
  const roleLabel = activeRole || 'CREW';
  const router = useRouter();
  const { width } = useWindowDimensions();
  // Figma 06 hanya mendefinisikan layout tablet 2 kolom; di bawah 1024 dua kartu
  // tidak terbaca, jadi layar memakai layout list yang sudah ada.
  const managerTablet = activeRole === 'MANAGER' && width >= 1024;
  // Figma 26:892: Owner Mitra di HP read-only — ringkasan + riwayat, tanpa keputusan review.
  const ownerPhone = isOwner && width < 768;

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
  const [success, setSuccess] = useState(null);
  // Figma 06: manager memilih satu baris tabel lalu memverifikasi di kartu kanan.
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewError, setReviewError] = useState(null);
  const [reviewAction, setReviewAction] = useState(null);
  const [formModalVisible, setFormModalVisible] = useState(false);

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
    let active = true;
    // Pola rumah: hindari setState langsung di body effect.
    Promise.resolve().then(() => {
      if (active) loadIncidents();
    });
    return () => {
      active = false;
    };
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
      setSuccess('Waste berhasil dicatat.');
      setFormModalVisible(false);
    } catch (err) {
      setError(err?.message || 'Waste gagal disimpan.');
    } finally {
      setSubmitting(false);
    }
  }, [itemName, category, quantity, unit, description, date, outletId, getWasteApi, loadIncidents]);

  const incidentRows = buildIncidentRows({ wasteRecords, lossReports });
  const incidentSummary = summarizeIncidents({ wasteRecords, lossReports });

  // Tanpa pilihan manual, panel verifikasi menunjuk laporan kehilangan tertua yang masih PENDING.
  const selectedRow =
    incidentRows.find((row) => row.id === selectedIncidentId) ||
    incidentRows.find((row) => row.kind === INCIDENT_KIND.LOSS && row.review === 'PENDING') ||
    null;
  const canVerify = Boolean(
    selectedRow && selectedRow.kind === INCIDENT_KIND.LOSS && selectedRow.review === 'PENDING',
  );
  const selectedBadge = reviewBadge(selectedRow?.review);
  const verifyStateLabel = !selectedRow
    ? 'PILIH LAPORAN'
    : selectedRow.kind === INCIDENT_KIND.WASTE
      ? 'TANPA REVIEW'
      : selectedBadge.label.toUpperCase();
  const verifyStateTone = selectedRow?.review ? selectedBadge.tone : 'default';
  const verifyNote = !selectedRow
    ? 'Pilih salah satu laporan pada tabel untuk memverifikasi.'
    : selectedRow.kind === INCIDENT_KIND.WASTE
      ? 'Waste tidak memiliki alur verifikasi pada MVP; catatan waste langsung tersimpan.'
      : 'Verifikasi mengurangi stok satu kali lewat movement LOSS. Penolakan tidak mengubah stok.';

  async function handleReview(status) {
    if (reviewAction || !canVerify) return;
    const noteError = reviewNoteError(status, reviewNote);
    if (noteError) {
      setReviewError(noteError);
      return;
    }
    setReviewError(null);
    setSuccess(null);
    setReviewAction(status);
    try {
      await getLossApi().reviewLossReport(outletId, selectedRow.id, {
        status,
        reviewNote: reviewNote.trim() || undefined,
      });
      setReviewNote('');
      setSelectedIncidentId(null);
      setSuccess(
        status === 'CONFIRMED' ? 'Laporan kehilangan disetujui.' : 'Laporan kehilangan ditolak.',
      );
      await loadIncidents();
    } catch (err) {
      setReviewError(err?.message || 'Review laporan gagal disimpan.');
    } finally {
      setReviewAction(null);
    }
  }

  const wasteFormFields = (
    <>
      <Input label="Nama item" value={itemName} onChangeText={setItemName} placeholder="Contoh: Teh tarik tumpah" />
      <Input label="Kategori" value={category} onChangeText={setCategory} placeholder="Bahan Baku / Produk Batal" />
      <Input label="Kuantitas" value={quantity} onChangeText={setQuantity} placeholder="0" keyboardType="numeric" />
      <Input label="Unit" value={unit} onChangeText={setUnit} placeholder="pcs / cup / kg" />
      <Input label="Tanggal" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" keyboardType="numeric" />
      <Input label="Deskripsi" value={description} onChangeText={setDescription} placeholder="Alasan waste (opsional)" />
    </>
  );

  return (
    <AppShell
      navRole={navRole}
      active="waste"
      title="Waste & kehilangan"
      subtitle={
        isOwner
          ? 'Ringkasan dan riwayat kejadian pada outlet yang kamu miliki.'
          : 'Tinjau laporan Crew sebelum memutuskan apakah stok perlu disesuaikan.'
      }
      roleLabel={roleLabel}
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadIncidents(); }} />}
    >
      <View style={styles.innerContent}>
        {error && <Notice message={error} type="error" />}
        {success && <Notice message={success} type="success" />}
        {managerTablet && reviewError && <Notice message={reviewError} type="error" />}

        {managerTablet ? (
          <>
            <View style={styles.managerRow}>
              <Card style={styles.reportsCard}>
                <Text style={styles.cardTitle}>Laporan masuk</Text>
                <View style={styles.headRow}>
                  <Text style={[styles.headCell, styles.colType]}>JENIS</Text>
                  <Text style={[styles.headCell, styles.colReporter]}>PELAPOR</Text>
                  <Text style={[styles.headCell, styles.colStatus]}>STATUS</Text>
                  <Text style={[styles.headCell, styles.colView]}>AKSI</Text>
                </View>
                {loading ? (
                  <View style={styles.loading}>
                    <ActivityIndicator size="large" color={colors.light.primary} />
                  </View>
                ) : incidentRows.length === 0 ? (
                  <EmptyState
                    icon={<Icon name="trash-outline" size={40} />}
                    title="Belum ada laporan"
                    subtitle="Waste dan kehilangan yang dicatat crew akan muncul di sini."
                  />
                ) : (
                  incidentRows.map((row) => {
                    const badge = reviewBadge(row.review);
                    const isSelected = selectedRow?.kind === row.kind && selectedRow?.id === row.id;
                    return (
                      <View
                        key={`${row.kind}-${row.id}`}
                        style={[styles.tableRow, isSelected && styles.tableRowActive]}
                      >
                        <TouchableOpacity
                          style={styles.tableRowSelect}
                          onPress={() => {
                            setSelectedIncidentId(row.id);
                            setReviewNote('');
                            setReviewError(null);
                            setSuccess(null);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Pilih laporan ${row.itemName}`}
                        >
                          <Text style={[styles.cellType, styles.colType]} numberOfLines={1}>
                            {row.kind === INCIDENT_KIND.LOSS ? 'Kehilangan' : 'Waste'}
                          </Text>
                          <Text style={[styles.cell, styles.colReporter]} numberOfLines={1}>
                            {row.reporter || '—'}
                          </Text>
                          <View style={styles.colStatus}>
                            <Badge
                              label={row.kind === INCIDENT_KIND.LOSS ? badge.label : 'Tanpa review'}
                              variant={row.kind === INCIDENT_KIND.LOSS ? badge.tone : 'default'}
                              size="sm"
                            />
                          </View>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.colView}
                          onPress={() =>
                            router.push({
                              pathname: '/waste-detail',
                              params: { kind: row.kind, id: row.id },
                            })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Lihat detail ${row.itemName}`}
                        >
                          <Text style={styles.cellAction}>LIHAT</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })
                )}
              </Card>

              <Card style={styles.verifyCard}>
                <Text style={styles.cardTitle}>Verifikasi laporan</Text>
                <Badge
                  label={verifyStateLabel}
                  variant={verifyStateTone}
                  size="sm"
                  style={styles.verifyState}
                />
                <Text style={styles.fieldLabel}>Alasan verifikasi</Text>
                <TextInput
                  style={[styles.reasonInput, !canVerify && styles.reasonInputDisabled]}
                  value={reviewNote}
                  onChangeText={setReviewNote}
                  editable={canVerify}
                  multiline
                  maxLength={500}
                  placeholder="Catatan untuk crew (wajib saat menolak)"
                  placeholderTextColor={colors.light.textTertiary}
                />
                <BaseButton
                  label="Verifikasi laporan"
                  onPress={() => handleReview('CONFIRMED')}
                  disabled={!canVerify}
                  loading={reviewAction === 'CONFIRMED'}
                  fullWidth
                />
                <BaseButton
                  label="Tolak laporan"
                  onPress={() => handleReview('REJECTED')}
                  disabled={!canVerify}
                  loading={reviewAction === 'REJECTED'}
                  variant="danger"
                  fullWidth
                />
                <Text style={styles.verifyNote}>{verifyNote}</Text>
              </Card>
            </View>

            <View style={styles.recordAction}>
              <BaseButton
                label="Catat waste"
                onPress={() => {
                  setError(null);
                  setSuccess(null);
                  setFormModalVisible(true);
                }}
                size="sm"
              />
            </View>

            <View style={styles.recordAction}>
              <BaseButton
                label="Catat kehilangan"
                variant="secondary"
                onPress={() => router.push('/loss-reports')}
                size="sm"
              />
            </View>
          </>
        ) : ownerPhone ? (
          <>
            {/* Figma HP (26:892): Owner Mitra read-only — ringkasan kejadian + riwayat. */}
            <Card style={styles.pendingCard}>
              <Text style={styles.pendingTitle}>Ringkasan kejadian</Text>
              {[
                { label: 'Laporan waste', value: incidentSummary.wasteCount },
                { label: 'Laporan kehilangan', value: incidentSummary.lossCount },
                { label: 'Menunggu pemeriksaan', value: incidentSummary.pendingReview },
              ].map((row) => (
                <View key={row.label}>
                  <View style={styles.ownerSummaryRow}>
                    <Text style={styles.ownerSummaryLabel}>{row.label}</Text>
                    <Text style={styles.ownerSummaryValue}>{row.value}</Text>
                  </View>
                  <View style={styles.ownerSummaryDivider} />
                </View>
              ))}
            </Card>

            <Card style={styles.pendingCard}>
              <Text style={styles.pendingTitle}>Riwayat waste &amp; kehilangan</Text>
              {loading ? (
                <View style={styles.loading}>
                  <ActivityIndicator size="large" color={colors.light.primary} />
                </View>
              ) : incidentRows.length === 0 ? (
                <EmptyState
                  icon={<Icon name="trash-outline" size={40} />}
                  title="Belum ada catatan"
                  subtitle="Waste dan kehilangan akan muncul di sini setelah dicatat."
                />
              ) : (
                incidentRows.map((row, index) => {
                  const badge = reviewBadge(row.review);
                  return (
                    <TouchableOpacity
                      key={`${row.kind}-${row.id}`}
                      style={[
                        styles.ownerIncidentRow,
                        index === incidentRows.length - 1 && styles.ownerIncidentRowLast,
                      ]}
                      onPress={() =>
                        router.push({
                          pathname: '/waste-detail',
                          params: { kind: row.kind, id: row.id },
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Detail ${
                        row.kind === INCIDENT_KIND.LOSS ? 'kehilangan' : 'waste'
                      } ${row.itemName}`}
                    >
                      <View style={styles.ownerIncidentBody}>
                        <Text style={styles.ownerIncidentTitle} numberOfLines={1}>
                          {row.kind === INCIDENT_KIND.LOSS ? 'Laporan kehilangan' : 'Laporan waste'}{' '}
                          · {row.itemName}
                        </Text>
                        <Text style={styles.ownerIncidentMeta}>
                          {(row.date || '').slice(0, 10)} · {row.reporter || '—'}
                        </Text>
                      </View>
                      {row.review ? (
                        <Badge label={badge.label} variant={badge.tone} size="sm" />
                      ) : null}
                    </TouchableOpacity>
                  );
                })
              )}
            </Card>
          </>
        ) : (
          <>
            {/* Figma HP (26:545) "Waste & kehilangan": daftar menunggu pemeriksaan →
                kartu keputusan → tombol Catat waste. Form inline lama dihapus; modal
                "＋ Catat waste" di bawah memakai field yang sama. */}
            {(() => {
              const pendingRows = incidentRows.filter(
                (row) => row.kind === INCIDENT_KIND.LOSS && row.review === 'PENDING',
              );
              const pendingRow = pendingRows[0] || null;
              if (!pendingRow) {
                return (
                  <Card style={styles.pendingCard}>
                    <Text style={styles.pendingTitle}>Laporan dan pembatalan menunggu pemeriksaan</Text>
                    <Text style={styles.pendingEmpty}>
                      Tidak ada laporan yang menunggu pemeriksaan.
                    </Text>
                  </Card>
                );
              }
              const badge = reviewBadge(pendingRow.review);
              return (
                <Card style={styles.pendingCard}>
                  <Text style={styles.pendingTitle}>Laporan dan pembatalan menunggu pemeriksaan</Text>
                  <Text style={styles.pendingAuthor}>Laporan dari {pendingRow.reporter || 'Crew'}</Text>
                  <Text style={styles.pendingMeta}>
                    Kehilangan · {pendingRow.itemName} · {pendingRow.quantity} {pendingRow.unit} ·{' '}
                    {pendingRow.category} · {(pendingRow.date || '').slice(0, 10)}
                  </Text>
                  <View style={styles.pendingBadgeRow}>
                    <Badge label={badge.label.toUpperCase()} variant={badge.tone} size="sm" />
                  </View>
                  <BaseButton
                    label="Periksa detail"
                    onPress={() =>
                      router.push({
                        pathname: '/waste-detail',
                        params: { kind: pendingRow.kind, id: pendingRow.id },
                      })
                    }
                    fullWidth
                  />
                </Card>
              );
            })()}

            <Card style={styles.pendingCard}>
              <Text style={styles.pendingTitle}>Keputusan pemeriksaan</Text>
              <Text style={styles.reviewHelp}>
                Tinjau waste, kehilangan, atau pembatalan item yang sudah mulai dibuat. Alasan wajib.
              </Text>
              <View style={styles.pendingBadgeRow}>
                <Badge label="TERVERIFIKASI" variant="success" size="sm" />
                <Badge label="BELUM TERVERIFIKASI" variant="warning" size="sm" />
              </View>
              <Text style={styles.reviewLabel}>Alasan / tindak lanjut</Text>
              <TextInput
                style={[styles.reasonInput, !canVerify && styles.reasonInputDisabled]}
                value={reviewNote}
                onChangeText={setReviewNote}
                editable={canVerify}
                multiline
                maxLength={500}
                placeholder="Wajib diisi"
                placeholderTextColor={colors.light.textTertiary}
              />
              {reviewError && <Notice message={reviewError} type="error" />}
              <BaseButton
                label="Simpan hasil pemeriksaan"
                onPress={() => handleReview('CONFIRMED')}
                disabled={!canVerify}
                loading={reviewAction === 'CONFIRMED'}
                fullWidth
              />
              <BaseButton
                label="Tolak laporan"
                onPress={() => handleReview('REJECTED')}
                disabled={!canVerify}
                loading={reviewAction === 'REJECTED'}
                variant="secondary"
                fullWidth
              />
              <Text style={styles.reviewNote}>
                Jika bahan sudah dipotong POS atau produk sudah dibuat, catat waste tanpa pengurangan
                ganda. Pembatalan setelah proses dimulai wajib diputuskan Manager dengan alasan.
              </Text>
            </Card>

            <BaseButton
              label="＋ Catat waste"
              onPress={() => {
                setError(null);
                setSuccess(null);
                setFormModalVisible(true);
              }}
              fullWidth
              size="lg"
            />
            {/* /loss-reports tetap butuh pintu masuk di HP; frame tidak memuatnya. */}
            <BaseButton
              label="Catat kehilangan"
              variant="secondary"
              onPress={() => router.push('/loss-reports')}
              fullWidth
            />

            <Text style={styles.sectionTitle}>Riwayat insiden</Text>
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
          </>
        )}

        {/* Satu modal dipakai tablet & HP; di HP dibuka tombol "＋ Catat waste". */}
        <Modal
          visible={formModalVisible}
          onClose={() => setFormModalVisible(false)}
          title="Catat Waste"
          subtitle="Waste dicatat untuk outlet aktif."
          footer={
            <BaseButton
              label="Simpan Waste"
              onPress={handleSubmit}
              loading={submitting}
              fullWidth
              size="lg"
            />
          }
        >
          <View style={styles.modalContent}>
            {error && <Notice message={error} type="error" />}
            {wasteFormFields}
          </View>
        </Modal>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  innerContent: { gap: spacing.md },
  // Figma HP (26:545): kartu "menunggu pemeriksaan" dan "keputusan pemeriksaan".
  pendingCard: { gap: spacing.sm },
  pendingTitle: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 15,
    color: colors.light.textPrimary,
  },
  pendingAuthor: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  pendingMeta: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  pendingEmpty: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    color: colors.light.textSecondary,
  },
  pendingBadgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  reviewHelp: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    lineHeight: 15,
    color: colors.light.textPrimary,
  },
  reviewLabel: {
    ...typography.fontFamily.medium,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  reviewNote: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    lineHeight: 14,
    color: colors.light.textPrimary,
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
  // Figma "06 · Manager · Pemeriksaan waste dan kehilangan · Tablet":
  // kartu daftar 600, kartu verifikasi 342, gap 20, tinggi kartu 522.
  managerRow: { flexDirection: 'row', alignItems: 'stretch', gap: 20 },
  reportsCard: { flex: 600, minHeight: 522, padding: spacing.lg },
  verifyCard: {
    flex: 342,
    minHeight: 522,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 7,
    backgroundColor: colors.light.surfaceMuted,
    marginTop: spacing.sm,
  },
  headCell: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  tableRowActive: { backgroundColor: colors.light.surfaceMuted },
  tableRowSelect: {
    flex: 34,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cell: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  cellType: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.maroon,
  },
  cellAction: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.primary,
  },
  // Proporsi kolom mengikuti Figma: 130 / 100 / 110 / 80 dari 540px konten.
  colType: { flex: 13 },
  colReporter: { flex: 10 },
  colStatus: { flex: 11 },
  colView: { flex: 8, justifyContent: 'center' },
  verifyState: { alignSelf: 'flex-start' },
  fieldLabel: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
    marginTop: spacing.sm,
  },
  reasonInput: {
    height: 64,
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
  reasonInputDisabled: { backgroundColor: colors.light.surfaceSecondary },
  verifyNote: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
  },
  recordAction: { width: 260 },
  modalContent: { gap: spacing.md },
  // Figma 26:892: ringkasan kejadian (3 baris, nilai merah) + riwayat insiden.
  ownerSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  ownerSummaryLabel: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  ownerSummaryValue: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 14,
    color: colors.light.primary,
  },
  ownerSummaryDivider: { height: 1, backgroundColor: colors.light.border },
  ownerIncidentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  ownerIncidentRowLast: { borderBottomWidth: 0 },
  ownerIncidentBody: { flex: 1, gap: 2 },
  ownerIncidentTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  ownerIncidentMeta: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
});
