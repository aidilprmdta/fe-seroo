// CrewReceiptPreviewScreen — struk dari transaksi yang dipilih + cetak/bagikan
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, Share, ActivityIndicator, Platform, TouchableOpacity } from 'react-native';
import * as Print from 'expo-print';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
import { colors, spacing, typography } from '../../src/theme/tokens';
import Card from '../../src/components/Card';
import BaseButton from '../../src/components/BaseButton';
import AppShell from '../../src/components/AppShell';
import EmptyState from '../../src/components/EmptyState';
import Notice from '../../src/components/Notice';
import { createOrdersApi } from '../../src/api/orders';
import { createApiRequestWrapper } from '../../src/api/api';
import { printHtmlViaIframe } from '../../src/lib/printReceipt';
import { buildReceiptSummary, extractOrderFromResponse } from '../../src/pos/receiptState';
import { getOutletLabel, paymentMethodLabel } from '../../src/auth/routePolicy';

function formatRupiah(value) {
  if (!value) return '0';
  return Number(value).toLocaleString('id-ID');
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"]/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]
  ));
}

export default function CrewReceiptPreviewScreen() {
  const { orderId, id } = useLocalSearchParams();
  const targetOrderId = typeof orderId === 'string' ? orderId : typeof id === 'string' ? id : null;
  const router = useRouter();
  const { user, selection, apiRequest } = useAuth();
  const outletId = selection?.activeOutletId;
  const outletName = getOutletLabel(user, outletId);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(targetOrderId));
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState(null);

  const loadOrder = useCallback(async () => {
    if (!outletId || !targetOrderId) {
      setOrder(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const api = createOrdersApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await api.getOrder(outletId, targetOrderId);
      const fetchedOrder = extractOrderFromResponse(data);
      if (!fetchedOrder) {
        throw new Error('Data transaksi tidak ditemukan.');
      }
      setOrder(fetchedOrder);
    } catch (err) {
      setOrder(null);
      setError(err?.message || 'Struk gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [outletId, targetOrderId, apiRequest]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadOrder();
      }
    });
    return () => {
      active = false;
    };
  }, [loadOrder]);

  const receipt = buildReceiptSummary(order);
  const items = receipt?.items ?? [];
  const subtotal = receipt?.subtotal ?? 0;
  const total = receipt?.total ?? 0;
  const createdAt = receipt?.createdAt ?? null;
  const cashier = receipt?.cashierName ?? '-';
  const payments = Array.isArray(order?.payments) ? order.payments : [];
  // Baris OrderPayment memakai field `paymentMethod` (bukan `method`).
  const paymentLines = payments.length
    ? payments.map((payment) => ({
        label: paymentMethodLabel(payment.paymentMethod ?? payment.method),
        value: formatRupiah(payment.amount),
      }))
    : [{ label: 'Pembayaran', value: paymentMethodLabel(order?.paymentMethod) }];

  // Baris add-on per item: "+ Jelly x1".
  const itemAddOnLines = (item) =>
    (Array.isArray(item.addOns) ? item.addOns : []).map(
      (addOn) => `+ ${addOn.addOnName || addOn.name} x${addOn.quantity ?? 1}`,
    );

  const itemTotal = (item) =>
    item.subtotal ?? Number(item.unitPrice || 0) * Number(item.quantity || 0);

  const buildReceiptText = () =>
    [
      'Seroo',
      outletName,
      createdAt ? createdAt.toLocaleString('id-ID') : '',
      `Kasir: ${cashier}`,
      '',
      ...items.flatMap((item) => [
        `${item.productName}${item.variantName ? ` (${item.variantName})` : ''} ${item.quantity} x ${formatRupiah(item.unitPrice)} = ${formatRupiah(itemTotal(item))}`,
        ...itemAddOnLines(item).map((line) => `  ${line}`),
      ]),
      '',
      `Subtotal: ${formatRupiah(subtotal)}`,
      ...paymentLines.map((line) => `${line.label}: ${line.value}`),
      `Total: ${formatRupiah(total)}`,
      '',
      'Terima kasih sudah berbelanja!',
    ].join('\n');

  const buildReceiptHtml = () =>
    `<html><head><meta charset="utf-8" /><style>
      @page { size: 58mm auto; margin: 3mm; }
      * { box-sizing: border-box; }
      body {
        font-family: monospace;
        font-size: 11px;
        line-height: 1.35;
        width: 52mm;
        max-width: 100%;
        margin: 0 auto;
        padding: 2mm 0;
        color: #000;
      }
      h1 { font-size: 15px; text-align: center; margin: 0 0 4px; }
      .center { text-align: center; }
      table { width: 100%; border-collapse: collapse; }
      td { vertical-align: top; padding: 2px 0; word-break: break-word; }
      .right { text-align: right; white-space: nowrap; padding-left: 6px; }
      hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
    </style></head><body>
      <h1>Seroo</h1>
      <div class="center">${escapeHtml(outletName)}</div>
      <div class="center">${escapeHtml(createdAt ? createdAt.toLocaleString('id-ID') : '')}</div>
      <div class="center">Kasir: ${escapeHtml(cashier)}</div>
      <hr />
      <table>
        ${items
          .map(
            (item) => `<tr><td>${escapeHtml(item.productName)}${
              item.variantName ? ` (${escapeHtml(item.variantName)})` : ''
            }<br /><small>${item.quantity} x ${formatRupiah(item.unitPrice)}</small>${itemAddOnLines(
              item,
            )
              .map((line) => `<br /><small>${escapeHtml(line)}</small>`)
              .join('')}</td><td class="right">${formatRupiah(itemTotal(item))}</td></tr>`,
          )
          .join('')}
      </table>
      <hr />
      <table>
        <tr><td>Subtotal</td><td class="right">${formatRupiah(subtotal)}</td></tr>
        ${paymentLines
          .map(
            (line) =>
              `<tr><td>${escapeHtml(line.label)}</td><td class="right">${escapeHtml(line.value)}</td></tr>`,
          )
          .join('')}
        <tr><td><b>Total</b></td><td class="right"><b>${formatRupiah(total)}</b></td></tr>
      </table>
      <hr />
      <div class="center">Terima kasih sudah berbelanja!</div>
    </body></html>`;

  const handlePrint = async () => {
    if (!order) return;
    setPrinting(true);
    try {
      const html = buildReceiptHtml();
      if (Platform.OS === 'web' && printHtmlViaIframe(html)) return;
      await Print.printAsync({ html });
    } catch {
      Alert.alert(
        'Cetak gagal',
        'Perangkat ini belum punya layanan cetak. Pasang print service/printer, atau gunakan Bagikan Struk.',
      );
    } finally {
      setPrinting(false);
    }
  };

  const handleShare = async () => {
    if (!order) return;
    try {
      await Share.share({ message: buildReceiptText() });
    } catch {
      // Pengguna menutup dialog bagikan.
    }
  };

  return (
    <AppShell
      navRole="crew"
      active="recept"
      title="Preview Struk"
      subtitle={receipt ? `Order #${receipt.orderNumber} · cetak atau bagikan.` : 'Pilih transaksi untuk mencetak struk.'}
      roleLabel="CREW · OUTLET"
      outletLabel={outletName}
      scopeLabel={outletName}
      contentStyle={styles.container}
    >
      <View style={styles.scrollContent}>
        {error && <Notice message={error} type="error" />}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
            <Text style={styles.text}>Memuat struk…</Text>
          </View>
        ) : !targetOrderId ? (
          <EmptyState
            title="Pilih transaksi terlebih dahulu"
            subtitle="Buka struk dari Riwayat Pesanan atau Detail Transaksi agar sesuai dengan pesanan yang dipilih."
            action={(
              <BaseButton
                label="Buka Riwayat Pesanan"
                onPress={() => router.push('/crew/orders')}
                variant="primary"
                size="md"
              />
            )}
          />
        ) : !order ? (
          <EmptyState
            title="Struk tidak tersedia"
            subtitle="Data transaksi yang dipilih tidak dapat dimuat."
            action={(
              <BaseButton
                label="Coba Lagi"
                onPress={loadOrder}
                variant="outline"
                size="md"
              />
            )}
          />
        ) : (
          <>
            <Card style={styles.receiptCard}>
              <View style={styles.receiptTop}>
                <Text style={styles.receiptTitle}>Seroo</Text>
                <Text style={styles.receiptOutlet}>{outletName}</Text>
                <Text style={styles.receiptDate}>
                  {createdAt ? createdAt.toLocaleString('id-ID') : '—'}
                </Text>
                <Text style={styles.receiptCashier}>Kasir: {cashier}</Text>
              </View>

              <View style={styles.receiptDivider} />

              {items.map((item, idx) => (
                <View key={item.id || idx} style={styles.receiptItemRow}>
                  <View style={styles.receiptItemMain}>
                    <Text style={styles.receiptItemName}>
                      {item.productName}
                      {item.variantName ? ` · ${item.variantName}` : ''}
                    </Text>
                    <Text style={styles.receiptItemMeta}>
                      {item.quantity} × {formatRupiah(item.unitPrice)}
                    </Text>
                    {itemAddOnLines(item).map((line, addOnIdx) => (
                      <Text key={addOnIdx} style={styles.receiptAddOn}>
                        {line}
                      </Text>
                    ))}
                  </View>
                  <Text style={styles.receiptItemPrice}>
                    {formatRupiah(itemTotal(item))}
                  </Text>
                </View>
              ))}

              <View style={styles.receiptDivider} />

              <View style={styles.receiptTotalRow}>
                <Text style={styles.receiptTotalLabel}>Subtotal</Text>
                <Text style={styles.receiptTotalValue}>{formatRupiah(subtotal)}</Text>
              </View>
              <View style={styles.receiptDivider} />
              {paymentLines.map((line, idx) => (
                <View key={idx} style={styles.receiptTotalRow}>
                  <Text style={styles.receiptTotalLabel}>{line.label}</Text>
                  <Text style={styles.receiptTotalValue}>{line.value}</Text>
                </View>
              ))}
              <View style={styles.receiptTotalRow}>
                <Text style={[styles.receiptTotalLabel, styles.receiptTotalLabelBold]}>Total</Text>
                <Text style={[styles.receiptTotalValue, styles.receiptTotalValueBold]}>
                  {formatRupiah(total)}
                </Text>
              </View>

              <View style={styles.receiptBottom}>
                <Text style={styles.receiptNote}>
                  Status pembayaran: {receipt?.paymentStatus || '—'}
                </Text>
                <Text style={styles.receiptSignature}>Terima kasih sudah berbelanja!</Text>
              </View>
            </Card>

            <View style={styles.buttonRow}>
              <View style={styles.actionButton}>
                <BaseButton
                  label="Cetak Struk"
                  onPress={handlePrint}
                  loading={printing}
                  disabled={printing}
                  fullWidth
                  size="lg"
                />
              </View>
              <View style={styles.actionButton}>
                <BaseButton
                  label="Bagikan Struk"
                  onPress={handleShare}
                  variant="secondary"
                  fullWidth
                  size="lg"
                />
              </View>
            </View>

            {/* Figma "26 · Preview struk": "Back to transaction detail". */}
            <TouchableOpacity
              style={styles.backLink}
              onPress={() =>
                router.replace({
                  pathname: '/crew/transaction-detail',
                  params: { orderId: order.id },
                })
              }
              accessibilityRole="button"
            >
              <Text style={styles.backLinkText}>← Kembali ke detail transaksi</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg },
  scrollContent: { paddingBottom: spacing.lg, gap: spacing.md },
  loading: { paddingVertical: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  text: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  receiptCard: {
    // Figma "26 · Preview struk": kertas struk 620x540, bukan melebar penuh.
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.light.surface,
  },
  receiptTop: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  receiptTitle: {
    ...typography.fontFamily.display,
    fontSize: 22,
    color: colors.light.textPrimary,
    fontWeight: 'bold',
  },
  receiptOutlet: {
    ...typography.fontFamily.medium,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  receiptDate: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
  receiptCashier: {
    ...typography.fontFamily.regular,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
  receiptItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  receiptItemMain: {
    flex: 1,
    gap: 2,
  },
  receiptItemName: {
    ...typography.fontFamily.medium,
    fontSize: 11,
    color: colors.light.textPrimary,
  },
  receiptItemMeta: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  receiptAddOn: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  receiptItemPrice: {
    ...typography.fontFamily.bold,
    fontSize: 11,
    color: colors.light.textPrimary,
  },
  // Garis putus-putus seperti struk kertas.
  receiptDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.light.border,
    marginVertical: spacing.sm,
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  receiptTotalLabel: {
    ...typography.fontFamily.medium,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  receiptTotalLabelBold: {
    ...typography.fontFamily.medium,
    fontSize: 10,
    color: colors.light.textPrimary,
  },
  receiptTotalValue: {
    ...typography.fontFamily.bold,
    fontSize: 12,
    color: colors.light.textSecondary,
  },
  receiptTotalValueBold: {
    ...typography.fontFamily.bold,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
  receiptBottom: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  receiptNote: {
    ...typography.fontFamily.regular,
    fontSize: 8,
    color: colors.light.textSecondary,
    textAlign: 'center',
  },
  receiptSignature: {
    ...typography.fontFamily.medium,
    fontSize: 10,
    color: colors.light.textSecondary,
    textAlign: 'center',
  },
  buttonRow: {
    // Figma: dua tombol 190x46 berdampingan, terpusat di bawah kertas struk.
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
  },
  actionButton: { width: 190 },
  backLink: { alignSelf: 'center', paddingVertical: spacing.sm },
  backLinkText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.primary,
  },
});
