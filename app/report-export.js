// ReportExportScreen — konfirmasi "Laporan siap diekspor"
// Figma: 09 · Owner Mitra · Laporan siap diekspor · Tablet
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, Share, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import { useAuth } from '../src/auth/AuthContext';
import { navRoleForRole } from '../src/auth/routePolicy';
import { colors, spacing, typography } from '../src/theme/tokens';
import Card from '../src/components/Card';
import Badge from '../src/components/Badge';
import BaseButton from '../src/components/BaseButton';
import AppShell from '../src/components/AppShell';
import Notice from '../src/components/Notice';

export default function ReportExportScreen() {
  const { period = '-', kind = 'pdf', filename = '', uri = '', saved = 'false' } = useLocalSearchParams();
  const router = useRouter();
  const { user, selection } = useAuth();
  const outletId = selection?.activeOutletId;
  const activeRole = user?.memberships?.find((m) => m.outletId === outletId)?.role || selection?.activeRole;
  const navRole = navRoleForRole(activeRole);
  const roleLabel = activeRole || 'Manager';
  const outletName = (user?.memberships ?? []).find((m) => m.outletId === outletId)?.outletName;

  const [shareError, setShareError] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [fileReady, setFileReady] = useState(false);

  const fallbackDir = FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
  const fileUri =
    typeof uri === 'string' && uri
      ? uri
      : filename
        ? `${fallbackDir}${filename}`
        : null;

  useEffect(() => {
    let cancelled = false;
    if (!fileUri) return undefined;
    if (Platform.OS === 'web') {
      Promise.resolve().then(() => {
        if (!cancelled) setFileReady(saved === 'true' || Boolean(fileUri));
      });
      return () => {
        cancelled = true;
      };
    }
    FileSystem.getInfoAsync(fileUri)
      .then((info) => {
        if (!cancelled) setFileReady(Boolean(info?.exists));
      })
      .catch(() => {
        if (!cancelled) setFileReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fileUri, saved]);

  const handleShare = useCallback(async () => {
    if (!fileUri || !fileReady) return;
    setSharing(true);
    setShareError(null);
    try {
      if (Platform.OS === 'web') {
        // navigator.share tidak bisa membagikan berkas lokal; unduh ulang agar bisa dilampirkan manual.
        const link = document.createElement('a');
        link.href = fileUri;
        link.download = filename || 'laporan-seroo';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        await Share.share({ title: filename, message: filename, url: fileUri });
      }
    } catch (err) {
      setShareError(err?.message || 'Berbagi file tidak didukung di perangkat ini.');
    } finally {
      setSharing(false);
    }
  }, [fileUri, fileReady, filename]);

  return (
    <AppShell
      navRole={navRole}
      active="laporan"
      title="Laporan siap diekspor"
      subtitle="Ringkasan sesuai outlet dan periode yang dipilih."
      roleLabel={roleLabel}
      outletLabel={outletId || 'Outlet'}
      scopeLabel={outletId || 'Outlet'}
      contentStyle={styles.container}
    >
      <View style={styles.innerContent}>
        {shareError && <Notice message={shareError} type="error" />}

        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.exportStatus}>
              <Text style={styles.exportStatusText}>SIAP DIEKSPOR</Text>
            </View>
            <Badge label={kind === 'pdf' ? 'PDF' : 'Excel'} size="sm" />
          </View>
          <Text style={styles.cardHeading}>Ringkasan laporan</Text>
          <Text style={styles.cardMeta}>Outlet · {outletName || outletId || '-'}</Text>
          <Text style={styles.cardMeta}>Periode · {period}</Text>
          <Text style={styles.cardMetaSmall}>
            Data penjualan, pengeluaran, stok, dan closing yang tersedia.
          </Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Berkas</Text>
          <Text style={styles.cardMeta}>{filename || 'Nama berkas tidak tersedia'}</Text>
          <Text style={styles.cardMeta}>
            {saved === 'true'
              ? 'Berkas sudah diunduh ke folder perangkat Anda.'
              : fileReady
                ? 'Tersimpan di cache perangkat. Gunakan tombol bagikan untuk mengirim ke penyimpanan atau aplikasi lain.'
                : 'Berkas belum ditemukan di perangkat. Buka laporan dan unduh ulang.'}
          </Text>
        </Card>

        <BaseButton
          label={Platform.OS === 'web' ? 'Unduh berkas' : 'Bagikan berkas'}
          onPress={handleShare}
          loading={sharing}
          disabled={!fileReady || sharing}
          fullWidth
          size="lg"
          variant="primary"
        />
        <BaseButton
          label="Kembali ke laporan"
          onPress={() => router.back()}
          fullWidth
          size="lg"
          variant="secondary"
        />

        {/* Frame menulis ekspor tercatat di audit log; ekspor di aplikasi dibuat lokal. */}
        <Text style={styles.auditNote}>
          Berkas dibuat di perangkat; unduhan tidak tercatat di audit log server.
        </Text>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  innerContent: { gap: spacing.md },
  card: { gap: spacing.sm },
  headerRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  // Figma 243:97: pil status ekspor 24px radius 7, latar soft.
  exportStatus: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: 7,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  exportStatusText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.maroon,
  },
  cardHeading: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 13,
    color: colors.light.maroon,
  },
  cardMetaSmall: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
  auditNote: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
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
});
