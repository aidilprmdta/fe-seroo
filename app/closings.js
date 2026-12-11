// ClosingsScreen — closing & cash reconciliation
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, Alert, Share } from 'react-native';
import Icon from '../src/components/Icon';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { navRoleForRole } from '../src/auth/routePolicy';
import { monthlyClosingStats } from '../src/lib/calendar';
import { createClosingsApi } from '../src/api/closings';
import { createReportsApi } from '../src/api/reports';
import { createApiRequestWrapper } from '../src/api/api';
import { createReportPdf, createReportXlsx } from '../src/lib/reportFiles';
import { downloadExportFile, mimeTypeForKind } from '../src/lib/exportStorage';
import { closingExportQuery } from '../src/lib/closingExport';
import { colors, spacing, typography, radii } from '../src/theme/tokens';
import { useResponsive } from '../src/theme/responsive';
import Card from '../src/components/Card';
import ListItem from '../src/components/ListItem';
import Input from '../src/components/Input';
import DateField from '../src/components/DateField';
import BaseButton from '../src/components/BaseButton';
import Badge from '../src/components/Badge';
import EmptyState from '../src/components/EmptyState';
import ScreenFrame from '../src/components/ScreenFrame';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';
import Modal from '../src/components/Modal';
import { posOutbox } from '../src/pos/nativeOutbox';

function uuidv4() {
  const bytes = Crypto.getRandomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Native date formatting (no external deps)
function formatDate(isoString, formatStr = 'yyyy-MM-dd HH:mm') {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '-';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  if (formatStr.includes('yyyy')) formatStr = formatStr.replace('yyyy', year);
  if (formatStr.includes('MM')) formatStr = formatStr.replace('MM', month);
  if (formatStr.includes('dd')) formatStr = formatStr.replace('dd', day);
  if (formatStr.includes('HH')) formatStr = formatStr.replace('HH', hours);
  if (formatStr.includes('mm')) formatStr = formatStr.replace('mm', minutes);
  return formatStr;
}

function formatDisplayDate(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '-';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}


function formatRupiah(value) {
  if (!value) return '0';
  return Number(value).toLocaleString('id-ID');
}

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

export default function ClosingsScreen() {
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection.activeOutletId;
  const activeRole = user?.memberships?.find((m) => m.outletId === outletId)?.role || selection.activeRole;
  const isOwner = activeRole === 'OWNER_MITRA' || activeRole === 'OWNER';
  const canPerformClosing = activeRole === 'MANAGER';
  const { isTablet } = useResponsive();
  // Figma 26:929: Owner Mitra di HP read-only — status closing + unduh laporan.
  const ownerPhone = isOwner && !isTablet;
  const router = useRouter();
  const navRole = navRoleForRole(activeRole);
  const roleLabel = activeRole || 'MANAGER';
  const outletLabel =
    user?.memberships?.find((membership) => membership.outletId === outletId)
      ?.outletName || 'Outlet';

  const [closings, setClosings] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [periodKey, setPeriodKey] = useState(todayKey);
  const [openData, setOpenData] = useState({ openingCash: '' });
  const [actualCash, setActualCash] = useState('');
  const [differenceReason, setDifferenceReason] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [exportTarget, setExportTarget] = useState(null);
  const [exporting, setExporting] = useState(null); // 'pdf' | 'xlsx'
  const [closeSheet, setCloseSheet] = useState(false);
  const [monthlyOpen, setMonthlyOpen] = useState(false);
  const [monthlySubmitting, setMonthlySubmitting] = useState(false);
  const [monthlyPreview, setMonthlyPreview] = useState(null);
  const [monthlyPreviewLoading, setMonthlyPreviewLoading] = useState(false);
  const [monthlyNote, setMonthlyNote] = useState('');
  const [reopenPicker, setReopenPicker] = useState(false);
  const [outboxSummary, setOutboxSummary] = useState({
    waitingSyncCount: 0,
    needsReviewCount: 0,
    totalUnresolved: 0,
  });

  const checkPendingOutbox = useCallback(async () => {
    if (!outletId) return;
    try {
      const records = await posOutbox.listRecent({ ownerUserId: user?.id, outletId });
      const waitingSync = records.filter((r) =>
        ['queued', 'syncing', 'retryable_failure'].includes(r.status),
      );
      const needsReview = records.filter((r) => r.status === 'needs_review');
      setOutboxSummary({
        waitingSyncCount: waitingSync.length,
        needsReviewCount: needsReview.length,
        totalUnresolved: waitingSync.length + needsReview.length,
      });
    } catch {
      // Abaikan jika database outbox belum siap
    }
  }, [outletId, user]);

  const loadClosings = useCallback(async () => {
    try {
      const closingsApi = createClosingsApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await closingsApi.listClosings(outletId);
      setClosings(data.data?.closings || []);
      await checkPendingOutbox();
    } catch (err) {
      setError(err?.message || 'Daftar closing gagal dimuat.');
    } finally {
      setRefreshing(false);
    }
  }, [outletId, checkPendingOutbox]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadClosings();
    });
    return () => {
      active = false;
    };
  }, [loadClosings]);

  const handleOpenCash = useCallback(async () => {
    setError(null);
    setSuccess(null);
    if (!periodKey.trim()) {
      setError('Pilih periode (tanggal) kas awal terlebih dahulu.');
      return;
    }
    if (!(Number(openData.openingCash) >= 0) || openData.openingCash === '') {
      setError('Uang muka kas awal wajib diisi.');
      return;
    }
    try {
      const closingsApi = createClosingsApi({ request: createApiRequestWrapper(apiRequest) });
      await closingsApi.createCashOpening(outletId, {
        periodKey: periodKey.trim(),
        openingCash: Number(openData.openingCash),
      });
      // Periode dipertahankan supaya preview & rekonsiliasi memakai tanggal yang sama.
      setOpenData({ openingCash: '' });
      setSuccess(`Kas awal periode ${periodKey} tersimpan.`);
      loadClosings();
    } catch (err) {
      setError(err?.message || 'Kas awal gagal disimpan.');
    }
  }, [outletId, periodKey, openData.openingCash, loadClosings, apiRequest]);

  const handleReconcile = useCallback(async () => {
    setError(null);
    setSuccess(null);
    if (!periodKey.trim()) {
      setError('Pilih periode (tanggal) rekonsiliasi terlebih dahulu.');
      return;
    }
    if (actualCash === '' || !(Number(actualCash) >= 0)) {
      setError('Kas fisik wajib diisi.');
      return;
    }
    try {
      const closingsApi = createClosingsApi({ request: createApiRequestWrapper(apiRequest) });
      await closingsApi.createClosing(outletId, {
        clientTransactionId: uuidv4(),
        closingType: 'DAILY',
        periodKey: periodKey.trim(),
        actualCash: Number(actualCash),
        ...(differenceReason.trim() ? { differenceReason: differenceReason.trim() } : {}),
      });
      setActualCash('');
      setDifferenceReason('');
      setSuccess(`Closing periode ${periodKey} tersimpan.`);
      setCloseSheet(false);
      loadClosings();
    } catch (err) {
      setError(err?.message || 'Closing gagal disimpan.');
    }
  }, [outletId, periodKey, actualCash, differenceReason, loadClosings, apiRequest]);

  const openReopen = useCallback((closing) => {
    setReopenTarget(closing);
    setReopenReason('');
    setError(null);
  }, []);

  // Closing bulanan memakai periodKey "YYYY-MM" (Backend: getMonthlyRange).
  const monthKey = String(periodKey || '').trim().slice(0, 7);

  const handleMonthlyClose = useCallback(async () => {
    setError(null);
    setSuccess(null);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      setError('Isi periode harian (YYYY-MM-DD) agar bulan closing dapat ditentukan.');
      return;
    }
    setMonthlySubmitting(true);
    try {
      const closingsApi = createClosingsApi({ request: createApiRequestWrapper(apiRequest) });
      const result = await closingsApi.createClosing(outletId, {
        clientTransactionId: uuidv4(),
        closingType: 'MONTHLY',
        periodKey: monthKey,
        ...(monthlyNote.trim() ? { notes: monthlyNote.trim() } : {}),
      });
      setMonthlyOpen(false);
      loadClosings();
      router.replace({
        pathname: '/closing-result',
        params: {
          kind: 'monthly-closed',
          periodKey: monthKey,
          closingId: result?.record?.id || '',
          at: new Date().toISOString(),
        },
      });
    } catch (err) {
      setError(err?.message || 'Closing bulanan gagal disimpan.');
    } finally {
      setMonthlySubmitting(false);
    }
  }, [monthKey, monthlyNote, outletId, loadClosings, apiRequest, router]);

  const loadMonthlyPreview = useCallback(async () => {
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
    setMonthlyPreviewLoading(true);
    try {
      const closingsApi = createClosingsApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await closingsApi.getClosingPreview(outletId, {
        type: 'MONTHLY',
        periodKey: monthKey,
      });
      setMonthlyPreview(data?.data || null);
    } catch {
      // Ringkasan nominal gagal dimuat bukan alasan memblokir closing; nilainya tampil sebagai Rp 0.
      setMonthlyPreview(null);
    } finally {
      setMonthlyPreviewLoading(false);
    }
  }, [monthKey, outletId, apiRequest]);

  const openMonthlyReview = useCallback(() => {
    setMonthlyNote('');
    setMonthlyPreview(null);
    setError(null);
    setSuccess(null);
    setMonthlyOpen(true);
    loadMonthlyPreview();
  }, [loadMonthlyPreview]);

  const monthStats = monthlyClosingStats({ closings, monthKey });

  const [cashReviewTarget, setCashReviewTarget] = useState(null);
  const [cashReviewNote, setCashReviewNote] = useState('');
  const [savingCashReview, setSavingCashReview] = useState(false);

  const handleCashReview = useCallback(
    async (status) => {
      if (!cashReviewTarget) return;
      setError(null);
      setSavingCashReview(true);
      try {
        const closingsApi = createClosingsApi({ request: createApiRequestWrapper(apiRequest) });
        await closingsApi.updateCashDifference(outletId, cashReviewTarget.id, {
          status,
          note: cashReviewNote.trim() || undefined,
        });
        Alert.alert('Berhasil', 'Status investigasi selisih kas diperbarui.');
        setCashReviewTarget(null);
        setCashReviewNote('');
        loadClosings();
      } catch (err) {
        setError(err?.message || 'Status selisih kas gagal diperbarui.');
      } finally {
        setSavingCashReview(false);
      }
    },
    [cashReviewTarget, cashReviewNote, outletId, loadClosings],
  );

  const CASH_STATUS_LABEL = {
    BELUM_DIPERIKSA: 'Belum diperiksa',
    SEDANG_DIPERIKSA: 'Sedang diperiksa',
    SUDAH_DIKETAHUI: 'Sudah diketahui',
    BELUM_TERSELESAIKAN: 'Belum terselesaikan',
  };

  const handleReopen = useCallback(async () => {
    setError(null);
    if (reopenReason.trim().length < 5) {
      setError('Alasan reopen minimal 5 karakter.');
      return;
    }
    setReopening(true);
    try {
      const closingsApi = createClosingsApi({ request: createApiRequestWrapper(apiRequest) });
      await closingsApi.reopenClosing(outletId, reopenTarget.id, {
        clientTransactionId: uuidv4(),
        closingId: reopenTarget.id,
        reason: reopenReason.trim(),
      });
      Alert.alert('Berhasil', 'Closing berhasil dibuka kembali.');
      const reopenedKey = reopenTarget.periodKey;
      const reopenedReason = reopenReason.trim();
      setReopenTarget(null);
      loadClosings();
      router.replace({
        pathname: '/closing-result',
        params: {
          kind: 'reopened',
          periodKey: reopenedKey,
          reason: reopenedReason,
          at: new Date().toISOString(),
        },
      });
    } catch (err) {
      setError(err?.message || 'Reopen closing gagal.');
    } finally {
      setReopening(false);
    }
  }, [reopenReason, reopenTarget, outletId, loadClosings, router, apiRequest]);

  // Ekspor laporan periode closing (Figma 06 · Export controls): PDF/Excel
  // memakai generator laporan yang sama dengan layar Laporan keuangan.
  const handleExport = useCallback(
    async (kind) => {
      const query = closingExportQuery(exportTarget || closings[0]);
      if (!query) return;
      setError(null);
      setExporting(kind);
      try {
        const reportsApi = createReportsApi({ request: createApiRequestWrapper(apiRequest) });
        const response = query.isMonthly
          ? await reportsApi.getMonthlyReport(outletId, query.periodKey)
          : await reportsApi.getDailyReport(outletId, query.periodKey);
        const report = response?.data || response;
        const bytes = kind === 'pdf'
          ? createReportPdf(report, query.periodKey, outletLabel)
          : createReportXlsx(report, query.periodKey, outletLabel);
        const extension = kind === 'pdf' ? 'pdf' : 'xlsx';
        const filename = `${query.filenameBase}.${extension}`;
        const result = await downloadExportFile(
          FileSystem,
          filename,
          bytes,
          mimeTypeForKind(kind),
        );
        Alert.alert(
          result.savedToDevice ? 'Berhasil Diunduh' : 'Tersimpan di Cache',
          result.savedToDevice
            ? `${filename} berhasil disimpan ke folder perangkat Anda.`
            : `${filename} tersimpan di cache aplikasi.`,
        );
        try {
          await Share.share({ title: filename, message: filename, url: result.uri });
        } catch {
          // Share file tidak didukung di semua platform; file tetap tersimpan.
        }
      } catch (err) {
        setError(err?.message || 'Gagal membuat file laporan closing.');
      } finally {
        setExporting(null);
      }
    },
    [exportTarget, closings, outletId, apiRequest, outletLabel],
  );

  const loadPreview = useCallback(async () => {
    setError(null);
    if (!periodKey.trim()) {
      setError('Isi periode (YYYY-MM-DD) terlebih dahulu.');
      return;
    }
    setPreviewLoading(true);
    try {
      const closingsApi = createClosingsApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await closingsApi.getClosingPreview(outletId, {
        type: 'DAILY',
        periodKey: periodKey.trim(),
      });
      setPreview(data?.data || null);
    } catch (err) {
      setError(err?.message || 'Preview closing gagal dimuat.');
    } finally {
      setPreviewLoading(false);
    }
  }, [periodKey, outletId]);

  const exportQuery = closingExportQuery(exportTarget || closings[0]);
  const closedClosings = closings.filter((c) => c.status === 'CLOSED');
  const latestStatus = closings[0]?.status;
  const reopenedCount = closings.filter((c) => c.status === 'REOPENED').length;

  return (
    <AppShell
      navRole={navRole}
      active="closing"
      title={
        ownerPhone
          ? 'Closing & ekspor laporan'
          : isOwner
            ? 'Closing harian dan bulanan'
            : 'Closing & Reopen'
      }
      subtitle={
        ownerPhone
          ? 'Pantau status closing dan unduh laporan outlet yang terhubung.'
          : isOwner
            ? 'Memantau riwayat closing dan rekap selisih kas outlet.'
            : 'Closing dilakukan Manager. Tanggal tertunda tetap dapat ditutup dengan catatan.'
      }
      roleLabel={roleLabel}
      outletLabel={outletLabel}
      scopeLabel={outletLabel}
      contentStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadClosings} />}
    >
      <View style={styles.innerContent}>
        {error && <Notice message={error} type="error" />}
        {!error && success && <Notice message={success} type="success" />}

        {!ownerPhone &&
          closings[0] &&
          (closings[0].status === 'REOPENED' || Number(closings[0].unfinishedCount) > 0) && (
            <Notice
              type="warning"
              message={`Periode ${closings[0].periodKey} belum final: ${
                Number(closings[0].unfinishedCount) || 0
              } transaksi belum selesai${
                closings[0].status === 'REOPENED' ? ' dan closing sudah dibuka kembali' : ''
              }. Laporan periode ini masih dapat berubah.`}
            />
          )}

        {!ownerPhone && outboxSummary.totalUnresolved > 0 && (
          <Notice
            type="warning"
            message={
              outboxSummary.waitingSyncCount > 0 && outboxSummary.needsReviewCount > 0
                ? `Perhatian: Terdapat ${outboxSummary.waitingSyncCount} pesanan menunggu sinkronisasi dan ${outboxSummary.needsReviewCount} pesanan memerlukan peninjauan di antrean lokal. Rekap kas server belum mencakup transaksi tersebut. Pastikan kasir menyinkronkan atau meninjau transaksi sebelum closing.`
                : outboxSummary.waitingSyncCount > 0
                  ? `Perhatian: Terdapat ${outboxSummary.waitingSyncCount} pesanan di antrean lokal yang belum disinkronkan ke server. Rekap kas server belum mencakup transaksi ini.`
                  : `Perhatian: Terdapat ${outboxSummary.needsReviewCount} pesanan di antrean lokal berstatus perlu peninjauan (needs_review). Transaksi belum tercatat di server namun uang fisik kasir mungkin sudah diterima.`
            }
          />
        )}

        {ownerPhone ? (
          <>
            {/* Figma HP (26:929): status closing + bilah belum final + unduh laporan. */}
            <Card style={styles.formCard}>
              <Text style={styles.cardTitle}>Status closing</Text>
              {[
                {
                  label: 'Closing harian',
                  value:
                    latestStatus === 'CLOSED'
                      ? 'Sudah closing'
                      : latestStatus === 'REOPENED'
                        ? 'Dibuka kembali'
                        : 'Belum closing',
                },
                {
                  label: 'Closing bulanan',
                  value: monthStats.closedDays > 0 ? 'Sudah closing' : 'Belum closing',
                },
                {
                  label: 'Pemeriksaan ulang',
                  value: reopenedCount > 0 ? `${reopenedCount} periode` : 'Tidak ada data',
                },
              ].map((row) => (
                <View key={row.label}>
                  <View style={styles.ownerStatusRow}>
                    <Text style={styles.ownerStatusLabel}>{row.label}</Text>
                    <Text
                      style={[
                        styles.ownerStatusValue,
                        row.value === 'Tidak ada data' && styles.ownerStatusValueMuted,
                      ]}
                    >
                      {row.value}
                    </Text>
                  </View>
                  <View style={styles.ownerStatusDivider} />
                </View>
              ))}
            </Card>

            {closings.length > 0 && latestStatus !== 'CLOSED' && (
              <View style={styles.notFinalBar}>
                <Text style={styles.notFinalText}>BELUM CLOSING — BUKAN LAPORAN FINAL</Text>
              </View>
            )}

            <Card style={styles.formCard}>
              <Text style={styles.cardTitle}>Unduh laporan</Text>
              <Text style={styles.ownerExportHelper}>
                Pilih periode dan status closing sebelum mengunduh.
              </Text>
              <View style={styles.ownerExportRow}>
                <BaseButton
                  label="PDF"
                  onPress={() => handleExport('pdf')}
                  loading={exporting === 'pdf'}
                  disabled={!!exporting || !exportQuery}
                  size="sm"
                  variant="secondary"
                />
                <BaseButton
                  label="EXCEL"
                  onPress={() => handleExport('xlsx')}
                  loading={exporting === 'xlsx'}
                  disabled={!!exporting || !exportQuery}
                  size="sm"
                  variant="secondary"
                />
              </View>
              <Text style={styles.ownerExportNote}>
                Ekspor hanya untuk outlet yang dapat diakses Owner.
              </Text>
            </Card>
          </>
        ) : (
          <>{/* Figma "08 · Manager · Closing dan Reopen": dua kartu berdampingan di tablet. */}
            <View style={[styles.columns, !isTablet && styles.columnsStacked]}>
          <Card style={[styles.formCard, styles.cardDaily]}>
            <Text style={styles.cardTitle}>Closing harian</Text>
            {closings[0]?.periodKey ? (
              <Text style={styles.cardMeta}>Tanggal operasional · {closings[0].periodKey}</Text>
            ) : null}
            <View style={styles.cardHeadRow}>
              <Text style={[styles.statusLine, closings[0]?.status === 'CLOSED' && styles.statusLineDone]}>
                Status: {closings[0]?.status === 'CLOSED'
                  ? 'Sudah closing'
                  : closings[0]?.status === 'REOPENED'
                    ? 'Dibuka kembali'
                    : 'Belum closing'}
              </Text>
              <View style={[styles.pill, closings[0]?.status === 'CLOSED' && styles.pillDone]}>
                <Text
                  style={[
                    styles.pillText,
                    closings[0]?.status === 'CLOSED' && styles.pillTextDone,
                  ]}
                >
                  {closings[0]?.status === 'CLOSED'
                    ? 'SUDAH CLOSING'
                    : closings[0]?.status === 'REOPENED'
                      ? 'DIBUKA KEMBALI'
                      : 'BELUM CLOSING'}
                </Text>
              </View>
            </View>

            <View style={styles.checkList}>
              {[
                {
                  label: 'Transaksi tertunda',
                  value:
                    Number(closings[0]?.unfinishedCount) > 0
                      ? `${closings[0].unfinishedCount} transaksi · Perlu tindak lanjut`
                      : 'Tidak ada',
                },
                {
                  label: 'Antrean lokal belum sinkron',
                  value:
                    outboxSummary.totalUnresolved > 0
                      ? `${outboxSummary.totalUnresolved} pesanan`
                      : 'Bersih',
                },
                {
                  label: 'Selisih kas',
                  value: closings[0]?.cashDifference
                    ? `Rp ${formatRupiah(closings[0].cashDifference)} · Catat untuk diperiksa`
                    : 'Tidak ada',
                },
                {
                  label: 'Kas fisik',
                  value: actualCash === '' ? 'Belum diisi' : `Rp ${formatRupiah(actualCash)}`,
                },
              ].map((row) => (
                <View key={row.label} style={styles.checkRow}>
                  <View style={styles.checkLine}>
                    <Text style={styles.checkLabel}>{row.label}</Text>
                    <Text style={styles.checkValue} numberOfLines={1}>
                      {row.value}
                    </Text>
                  </View>
                  <View style={styles.checkDivider} />
                </View>
              ))}
            </View>

            <Input
              label="Catatan wajib jika ada transaksi tertunda / selisih"
              value={differenceReason}
              onChangeText={setDifferenceReason}
              placeholder="Tulis tindak lanjut"
            />
            <BaseButton
              label="Selesaikan closing"
              onPress={() => setCloseSheet(true)}
              disabled={!canPerformClosing}
              fullWidth
              size="md"
            />
          </Card>

          <Card style={[styles.formCard, styles.cardMonthly]}>
            <Text style={styles.cardTitle}>Closing bulanan</Text>
            <Text style={styles.policyText}>
              Sistem menampilkan hari yang belum closing. Bulanan tetap dapat ditutup dengan catatan.
            </Text>
            {(closings[0]?.status !== 'CLOSED' || Number(closings[0]?.unfinishedCount) > 0) && (
              <View style={styles.pillWarn}>
                <Text style={styles.pillWarnText}>ADA HARI BELUM CLOSING</Text>
              </View>
            )}
            <BaseButton
              label="Closing bulanan"
              onPress={openMonthlyReview}
              disabled={!canPerformClosing}
              fullWidth
              size="md"
            />
            <View style={styles.sectionDivider} />
            <Text style={styles.cardSubTitle}>Reopen periode</Text>
            <Text style={styles.guidanceText}>
              Pilih tanggal closing dan tuliskan alasan pada langkah berikutnya.
            </Text>
            <Text style={styles.warnText}>
              Laporan bulanan terkait akan ditandai perlu diperiksa ulang. Riwayat tetap tersimpan.
            </Text>
            <BaseButton
              label="Buka kembali periode"
              onPress={() => setReopenPicker(true)}
              disabled={!canPerformClosing}
              fullWidth
              size="md"
            />
          </Card>
        </View>

        <Card style={styles.formCard}>
          <Text style={styles.sectionTitle}>Preview Closing</Text>
          <BaseButton
            label="Muat Preview"
            onPress={loadPreview}
            loading={previewLoading}
            fullWidth
            size="md"
            variant="secondary"
          />
          {preview && (
            <View style={styles.previewBox}>
              <Text style={styles.previewText}>
                Periode: {preview.periodKey} ({preview.closingType})
              </Text>
              <Text style={styles.previewText}>
                Total pendapatan: Rp {formatRupiah(preview.reportSummary?.summary?.totalIncome)}
              </Text>
              <Text style={styles.previewText}>
                Total pengeluaran: Rp {formatRupiah(preview.reportSummary?.summary?.totalExpense)}
              </Text>
              <Text style={styles.previewText}>
                Saldo bersih: Rp {formatRupiah(preview.reportSummary?.summary?.netBalance)}
              </Text>
              <Text style={styles.previewText}>
                Transaksi selesai: {preview.reportSummary?.summary?.transactionCount ?? 0}
              </Text>
              <Text style={styles.previewText}>
                Transaksi belum selesai: {preview.unfinishedCount ?? 0}
              </Text>
              {preview.cashReconciliationPreview && (
                <Text style={styles.previewText}>
                  Kas diharapkan: Rp {formatRupiah(preview.cashReconciliationPreview.expectedCash)}
                </Text>
              )}
            </View>
          )}
        </Card>

        <Card style={styles.formCard}>
          <Text style={styles.sectionTitle}>Modal Awal (Cash Opening)</Text>
          <DateField
            label="Periode"
            value={periodKey}
            onChange={setPeriodKey}
            placeholder="Pilih tanggal periode"
          />
          <Input
            label="Uang Muka (Rp)"
            value={openData.openingCash}
            onChangeText={(v) => setOpenData({ ...openData, openingCash: v })}
            placeholder="0.00"
            keyboardType="numeric"
          />
          <BaseButton
            label="Simpan Modal Awal"
            onPress={handleOpenCash}
            fullWidth
            size="lg"
            variant="primary"
          />
        </Card>
          </>
        )}

        <Text style={styles.pageSection}>Riwayat Closing</Text>
        {closings.length === 0 ? (
          <EmptyState
            icon={<Icon name="bar-chart-outline" size={40} />}
            title="Belum ada closing"
            subtitle="Closing akan muncul di sini setelah diselesaikan."
          />
        ) : (
          closings.map(c => {
            const isExportTarget = (exportTarget || closings[0])?.id === c.id;
            return (
            <ListItem
              key={c.id}
              title={`Closing ${c.closingType || c.type || ''} ${c.periodKey}`}
              subtitle={`Status: ${c.status} · ${formatDisplayDate(c.closedAt || c.createdAt)}${
                c.cashDifference ? ` · Selisih kas: Rp ${formatRupiah(c.cashDifference)} (${CASH_STATUS_LABEL[c.cashDifferenceStatus] || c.cashDifferenceStatus})` : ''
              }`}
              onPress={() => setExportTarget(c)}
              right={
                <View style={styles.closingRight}>
                  {isExportTarget && <Badge label="Periode ekspor" variant="info" />}
                  <Badge
                    label={c.status === 'CLOSED' ? 'Selesai' : 'Dibuka'}
                    variant={c.status === 'CLOSED' ? 'success' : 'info'}
                  />
                  {canPerformClosing && c.cashDifference && (
                    <TouchableOpacity
                      style={styles.reopenBtn}
                      onPress={() => {
                        setCashReviewTarget(c);
                        setCashReviewNote('');
                        setError(null);
                      }}
                    >
                      <Text style={styles.reopenText}>Periksa selisih</Text>
                    </TouchableOpacity>
                  )}
                  {canPerformClosing && c.status === 'CLOSED' && (
                    <TouchableOpacity style={styles.reopenBtn} onPress={() => openReopen(c)}>
                      <Text style={styles.reopenText}>Reopen</Text>
                    </TouchableOpacity>
                  )}
                </View>
              }
            />
            );
          })
        )}

        {exportQuery && !ownerPhone && (
          <Card style={styles.formCard}>
            <Text style={styles.sectionTitle}>Ekspor laporan closing</Text>
            <Text style={styles.exportScope}>
              Periode {exportQuery.periodKey} · {exportQuery.isMonthly ? 'Bulanan' : 'Harian'} · outlet ini
            </Text>
            <View style={styles.exportRow}>
              <BaseButton
                label="PDF"
                onPress={() => handleExport('pdf')}
                loading={exporting === 'pdf'}
                disabled={!!exporting}
                size="md"
                variant="secondary"
              />
              <BaseButton
                label="Excel"
                onPress={() => handleExport('xlsx')}
                loading={exporting === 'xlsx'}
                disabled={!!exporting}
                size="md"
                variant="secondary"
              />
            </View>
            <Text style={styles.exportHint}>
              Ketuk baris riwayat untuk mengganti periode yang diekspor.
            </Text>
          </Card>
        )}
      </View>

      <Modal
        visible={closeSheet}
        onClose={() => setCloseSheet(false)}
        title="Selesaikan closing harian"
        subtitle={`Rekonsiliasi kas periode ${periodKey || '-'}`}
        footer={
          <BaseButton
            label="Selesaikan closing harian"
            onPress={handleReconcile}
            fullWidth
            size="lg"
          />
        }
      >
        <View style={styles.modalContent}>
          {error && <Notice message={error} type="error" />}
          <DateField
            label="Periode"
            value={periodKey}
            onChange={setPeriodKey}
            placeholder="Pilih tanggal periode"
          />
          <Input
            label="Kas Fisik (Rp)"
            value={actualCash}
            onChangeText={setActualCash}
            placeholder="0.00"
            keyboardType="numeric"
          />
          {differenceReason.trim() ? (
            <Text style={styles.previewText}>Catatan: {differenceReason.trim()}</Text>
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={monthlyOpen}
        onClose={() => setMonthlyOpen(false)}
        title="Tinjau closing bulanan"
        subtitle={`Periode ${monthKey || '-'} · periksa rekap sebelum menutup bulan`}
        footer={
          <View style={styles.footerRow}>
            <View style={styles.footerSecondary}>
              <BaseButton
                label="Kembali"
                onPress={() => setMonthlyOpen(false)}
                variant="secondary"
                size="md"
              />
            </View>
            <View style={styles.footerPrimary}>
              <BaseButton
                label="Konfirmasi closing bulanan"
                onPress={handleMonthlyClose}
                loading={monthlySubmitting}
                size="md"
              />
            </View>
          </View>
        }
      >
        <View style={styles.modalContent}>
          {monthlyPreviewLoading ? (
            <Text style={styles.previewText}>Memuat ringkasan periode…</Text>
          ) : null}
          <View style={styles.statsGrid}>
            {[
              { label: 'Hari telah closing', value: String(monthStats.closedDays) },
              { label: 'Hari belum closing', value: String(monthStats.openDays) },
              {
                label: 'Penjualan tercatat',
                value: `Rp ${formatRupiah(monthlyPreview?.reportSummary?.summary?.totalIncome)}`,
              },
              {
                label: 'Pengeluaran aktif',
                value: `Rp ${formatRupiah(monthlyPreview?.reportSummary?.expenseSummary?.total)}`,
              },
            ].map((stat) => (
              <View key={stat.label} style={styles.statCell}>
                <Text style={styles.statLabel}>{stat.label}</Text>
                <Text style={styles.statValue} numberOfLines={1}>{stat.value}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.policyText}>
            Bulan tetap dapat ditutup meskipun ada hari belum closing. Hari yang belum closing
            perlu disertai catatan.
          </Text>
          <Input
            label="Catatan closing bulanan"
            value={monthlyNote}
            onChangeText={setMonthlyNote}
            placeholder="Catatan untuk hari yang belum closing (jika ada)…"
            maxLength={500}
          />
          <Text style={styles.previewText}>
            Ringkasan periode, catatan, akun Manager, dan waktu closing tersimpan pada audit log.
          </Text>
        </View>
      </Modal>

      <Modal
        visible={reopenPicker}
        onClose={() => setReopenPicker(false)}
        title="Buka kembali periode"
        subtitle="Pilih closing yang akan dibuka kembali."
      >
        <View style={styles.modalContent}>
          {closedClosings.length === 0 ? (
            <Text style={styles.previewText}>Belum ada closing berstatus CLOSED.</Text>
          ) : (
            closedClosings.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={styles.pickerRow}
                onPress={() => {
                  setReopenPicker(false);
                  openReopen(c);
                }}
              >
                <Text style={styles.pickerTitle}>
                  {c.closingType || c.type || 'CLOSING'} · {c.periodKey}
                </Text>
                <Text style={styles.pickerMeta}>
                  {formatDisplayDate(c.closedAt || c.createdAt)}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </Modal>

      <Modal
        visible={!!reopenTarget}
        onClose={() => setReopenTarget(null)}
        title="Buka kembali periode"
        subtitle={`Periode ${reopenTarget?.periodKey || ''} · masukkan alasan pembukaan kembali`}
        footer={
          <View style={styles.footerRow}>
            <View style={styles.footerSecondary}>
              <BaseButton
                label="Kembali"
                onPress={() => setReopenTarget(null)}
                variant="secondary"
                size="md"
              />
            </View>
            <View style={styles.footerPrimary}>
              <BaseButton
                label="Konfirmasi buka kembali"
                onPress={handleReopen}
                loading={reopening}
                size="md"
                variant="danger"
              />
            </View>
          </View>
        }
      >
        <View style={styles.modalContent}>
          {error && <Notice message={error} type="error" />}

          <Text style={styles.modalLabel}>Tanggal closing yang akan dibuka kembali</Text>
          <View style={styles.previewBox}>
            <Text style={styles.previewText}>
              {reopenTarget?.closingType || 'DAILY'} · {reopenTarget?.periodKey || '-'}
            </Text>
          </View>

        {outboxSummary.totalUnresolved > 0 && (
          <Notice
            type="warning"
            message={
              outboxSummary.waitingSyncCount > 0 && outboxSummary.needsReviewCount > 0
                ? `Perhatian: Terdapat ${outboxSummary.waitingSyncCount} pesanan menunggu sinkronisasi dan ${outboxSummary.needsReviewCount} pesanan memerlukan peninjauan di antrean lokal. Rekap kas server belum mencakup transaksi tersebut. Pastikan kasir menyinkronkan atau meninjau transaksi sebelum closing.`
                : outboxSummary.waitingSyncCount > 0
                  ? `Perhatian: Terdapat ${outboxSummary.waitingSyncCount} pesanan di antrean lokal yang belum disinkronkan ke server. Rekap kas server belum mencakup transaksi ini.`
                  : `Perhatian: Terdapat ${outboxSummary.needsReviewCount} pesanan di antrean lokal berstatus perlu peninjauan (needs_review). Transaksi belum tercatat di server namun uang fisik kasir mungkin sudah diterima.`
            }
          />
        )}
          <Input
            label="Alasan pembukaan kembali (wajib)"
            value={reopenReason}
            onChangeText={setReopenReason}
            placeholder="Jelaskan alasan koreksi atau pembukaan kembali closing…"
            maxLength={500}
          />
          <Text style={styles.policyText}>
            Membuka kembali closing harian membuat laporan bulanan terkait perlu diperiksa ulang.
            Riwayat closing sebelumnya tidak dihapus.
          </Text>
          <Text style={styles.previewText}>
            Tanggal, alasan, akun Manager, dan waktu tindakan dicatat.
          </Text>
        </View>
      </Modal>

      <Modal
        visible={!!cashReviewTarget}
        onClose={() => setCashReviewTarget(null)}
        title="Investigasi Selisih Kas"
        subtitle={`Periode ${cashReviewTarget?.periodKey || ''} · Selisih Rp ${formatRupiah(cashReviewTarget?.cashDifference || 0)}`}
      >
        <View style={styles.modalContent}>
          {error && <Notice message={error} type="error" />}
          <Input
            label="Catatan investigasi"
            value={cashReviewNote}
            onChangeText={setCashReviewNote}
            placeholder="Hasil pemeriksaan selisih (opsional)"
          />
          <View style={styles.cashActionRow}>
            {['SEDANG_DIPERIKSA', 'SUDAH_DIKETAHUI', 'BELUM_TERSELESAIKAN'].map((status) => (
              <BaseButton
                key={status}
                label={CASH_STATUS_LABEL[status]}
                onPress={() => handleCashReview(status)}
                loading={savingCashReview}
                disabled={savingCashReview}
                variant={status === 'SUDAH_DIKETAHUI' ? 'primary' : 'secondary'}
                size="sm"
              />
            ))}
          </View>
        </View>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  innerContent: {
    gap: spacing.md,
  },
  cashActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  header: {
    gap: spacing.sm,
    justifyContent: 'center',
  },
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
  // Figma "08 · Manager · Closing dan Reopen · Tablet": kartu harian 464 + bulanan 478, gap 20.
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  columnsStacked: {
    flexDirection: 'column',
  },
  cardDaily: {
    flexGrow: 1,
    flexBasis: 380,
    alignSelf: 'stretch',
  },
  cardMonthly: {
    flexGrow: 1,
    flexBasis: 380,
    alignSelf: 'stretch',
  },
  cardHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 16,
    color: colors.light.maroon,
  },
  // Figma HP (26:627): "Tanggal operasional" + "Status: Belum closing" di kartu harian.
  cardMeta: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  statusLine: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 12,
    color: colors.light.primary,
  },
  statusLineDone: {
    color: colors.light.success,
  },
  cardSubTitle: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 14,
    color: colors.light.maroon,
  },
  pill: {
    height: 25,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    justifyContent: 'center',
    backgroundColor: colors.light.dangerSurface,
  },
  pillDone: {
    backgroundColor: colors.light.successSurface,
  },
  pillText: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 10,
    color: colors.light.danger,
  },
  pillTextDone: {
    color: colors.light.success,
  },
  pillWarn: {
    height: 25,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.light.surfaceMuted,
  },
  pillWarnText: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 10,
    color: colors.light.maroon,
  },
  checkList: {
    gap: spacing.md,
  },
  checkRow: {
    gap: spacing.sm,
  },
  checkLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  checkLabel: {
    ...typography.fontFamily.medium,
    fontSize: 13,
    color: colors.light.textPrimary,
    flexShrink: 1,
  },
  checkValue: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    color: colors.light.textSecondary,
  },
  checkDivider: {
    height: 1,
    backgroundColor: colors.light.border,
  },
  policyText: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.light.textSecondary,
  },
  modalLabel: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  guidanceText: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.light.textSecondary,
  },
  warnText: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.danger,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: colors.light.border,
    marginVertical: spacing.xs,
  },
  pickerRow: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surfaceSecondary,
    gap: 2,
  },
  pickerTitle: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 13,
    color: colors.light.textPrimary,
  },
  pickerMeta: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  formCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 14,
    color: colors.light.maroon,
  },
  pageSection: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: 14,
    color: colors.light.maroon,
    marginTop: spacing.md,
  },
  icon: {
    fontSize: 40,
  },
  closingRight: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  reopenBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    backgroundColor: colors.light.dangerSurface,
  },
  reopenText: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.danger,
  },
  modalContent: {
    padding: spacing.md,
    gap: spacing.md,
  },
  previewBox: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surfaceSecondary,
    gap: spacing.xs,
  },
  previewText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  // Figma "22 · Manager · Review closing bulanan": 4 stat dalam satu baris 952px;
  // di modal sheet sempit dibagi menjadi 2x2.
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statCell: {
    flexGrow: 1,
    flexBasis: '45%',
    padding: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.light.surfaceSecondary,
    gap: spacing.xs,
  },
  statLabel: {
    ...typography.fontFamily.medium,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  statValue: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  footerRow: { flexDirection: 'row', gap: spacing.md },
  footerSecondary: { width: 180 },
  footerPrimary: { flex: 1 },
  exportScope: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  exportRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  exportHint: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  // Figma 26:929 (Owner Mitra HP): status closing, bilah belum final, unduh laporan.
  ownerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 14,
  },
  ownerStatusLabel: {
    ...typography.fontFamily.regular,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  ownerStatusValue: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.primary,
    flexShrink: 1,
    textAlign: 'right',
  },
  ownerStatusValueMuted: { color: colors.light.textSecondary },
  ownerStatusDivider: { height: 1, backgroundColor: colors.light.border },
  notFinalBar: {
    marginHorizontal: spacing.lg,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    backgroundColor: colors.light.dangerSurface,
  },
  notFinalText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 10,
    color: colors.light.danger,
  },
  ownerExportHelper: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  ownerExportRow: { flexDirection: 'row', gap: spacing.sm },
  ownerExportNote: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
});
