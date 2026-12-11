// CrewPOSScreen — POS lengkap: katalog + add-on + keranjang + pembayaran + kirim order
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity, Alert, AppState, Image, useWindowDimensions } from 'react-native';
import Icon from '../../src/components/Icon';
import { useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';
import * as Network from 'expo-network';
import { useAuth } from '../../src/auth/AuthContext';
import { createCatalogApi } from '../../src/api/catalog';
import { createOrdersApi } from '../../src/api/orders';
import { createApiRequestWrapper } from '../../src/api/api';
import { colors, spacing, typography, radii } from '../../src/theme/tokens';
import Input from '../../src/components/Input';
import BaseButton from '../../src/components/BaseButton';
import Notice from '../../src/components/Notice';
import EmptyState from '../../src/components/EmptyState';
import AppShell from '../../src/components/AppShell';
import OfflineBanner from '../../src/components/OfflineBanner';
import Modal from '../../src/components/Modal';
import { posOutbox } from '../../src/pos/nativeOutbox';
import { createPosSyncService } from '../../src/pos/syncService';
import { migrateJsonQueueToSqlite } from '../../src/pos/migration';
import { createNetworkMonitor } from '../../src/pos/networkMonitor';
import { parseCatalogResponse, filterProducts, formatVariantSummary } from '../../src/pos/catalogState';

function formatRupiah(value) {
  if (!value) return '0';
  return Number(value).toLocaleString('id-ID');
}

function money(value) {
  return Number(value).toFixed(2).replace(/\.00$/, '');
}

function uuidv4() {
  const bytes = Crypto.getRandomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function cartKey(variantId, addOns) {
  const ids = (addOns || []).map((a) => a.id).sort().join(',');
  return `${variantId}:${ids}`;
}

// Keputusan Pra-UAT 12: antrean offline > 24 jam menahan transaksi baru.
async function blockIfQueueStale({ posOutbox, ownerUserId, outletId, setOrderError }) {
  const { stale } = await posOutbox.isQueueStale({ ownerUserId, outletId });
  if (!stale) return false;
  setOrderError(
    'Antrean transaksi offline sudah lebih dari 24 jam. Sinkronkan transaksi lama sebelum membuat pesanan baru.',
  );
  return true;
}

export default function CrewPOSScreen() {
  const { user, selection, apiRequest } = useAuth();
  const router = useRouter();
  const ownerUserId = user?.id;
  const outletId = selection?.activeOutletId;
  const activeOutletName =
    user?.memberships?.find((m) => m.outletId === outletId)?.outletName || outletId || 'Outlet';
  const activeRole =
    selection?.activeRole ||
    user?.memberships?.find((m) => m.outletId === outletId)?.role;
  const isManager = activeRole === 'MANAGER';
  const [view, setView] = useState('catalog');
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let alive = true;
    Network.getNetworkStateAsync()
      .then((state) => { if (alive) setOnline(Boolean(state.isConnected)); })
      .catch(() => { if (alive) setOnline(false); });
    return () => { alive = false; };
  }, []);
  const [catalogData, setCatalogData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);
  const [cart, setCart] = useState([]);
  const [selectedAddOns, setSelectedAddOns] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paidAmount, setPaidAmount] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState(null);
  const [queueCount, setQueueCount] = useState(0);
  const [needsReviewCount, setNeedsReviewCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [reviewItems, setReviewItems] = useState([]);
  const [selectedReviewOrder, setSelectedReviewOrder] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [resolvingReview, setResolvingReview] = useState(false);
  const [search, setSearch] = useState('');
  const [optionsProduct, setOptionsProduct] = useState(null);
  const [optionsVariantId, setOptionsVariantId] = useState(null);
  const [optionsQuantity, setOptionsQuantity] = useState(1);

  const loadCatalog = useCallback(async ({ isRefresh = false } = {}) => {
    if (!outletId) {
      setCatalogData(null);
      setCatalogError('Outlet aktif tidak ditemukan pada sesi pengguna.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setCatalogError(null);
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const catalogApi = createCatalogApi({ request: createApiRequestWrapper(apiRequest) });
      const response = await catalogApi.getCatalog(outletId);
      const parsed = parseCatalogResponse(response, outletId);
      setCatalogData(parsed);
    } catch (err) {
      setCatalogData(null);
      setCatalogError(err?.message || 'Katalog gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [outletId, apiRequest]);

  const handleRetryCatalog = useCallback(() => {
    loadCatalog({ isRefresh: false });
  }, [loadCatalog]);

  const handleRefreshCatalog = useCallback(() => {
    loadCatalog({ isRefresh: true });
  }, [loadCatalog]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadCatalog({ isRefresh: false });
      }
    });
    return () => {
      active = false;
    };
  }, [loadCatalog]);

  const activeCatalog = catalogData?.outletId === outletId ? catalogData : null;
  const { width } = useWindowDimensions();
  // Figma memakai split layout katalog + keranjang pada tablet (>=1024 dp).
  const wide = width >= 1024;
  const filteredProducts = filterProducts(activeCatalog?.products ?? [], search);

  const isOnline = useCallback(async () => {
    try {
      const state = await Network.getNetworkStateAsync();
      return Boolean(state.isConnected && state.isInternetReachable !== false);
    } catch {
      return false;
    }
  }, []);

  const getSyncService = useCallback(() => {
    const ordersApi = createOrdersApi({ request: createApiRequestWrapper(apiRequest) });
    return createPosSyncService({ outbox: posOutbox, ordersApi });
  }, [apiRequest]);

  const refreshQueueSummary = useCallback(async () => {
    if (!ownerUserId || !outletId) return;
    try {
      const service = getSyncService();
      const summary = await service.getQueueSummary({ ownerUserId, outletId });
      setQueueCount(summary.pending);
      setNeedsReviewCount(summary.needsReview);
    } catch {
      // Abaikan error saat summary dibaca
    }
  }, [ownerUserId, outletId, getSyncService]);

  const syncQueue = useCallback(async (force = false) => {
    if (!ownerUserId || !outletId) return;
    const reachable = await isOnline();
    setOnline(reachable);
    if (!reachable) {
      await refreshQueueSummary();
      return;
    }

    setSyncing(true);
    try {
      const service = getSyncService();
      await service.syncQueue({ ownerUserId, outletId, force });
    } finally {
      setSyncing(false);
      await refreshQueueSummary();
    }
  }, [ownerUserId, outletId, isOnline, getSyncService, refreshQueueSummary]);

  const openReviewDetails = useCallback(async () => {
    if (!ownerUserId || !outletId) return;
    try {
      const recent = await posOutbox.listRecent({ ownerUserId, outletId });
      const items = recent.filter((r) => r.status === 'needs_review');
      setReviewItems(items);
      if (items.length > 0) {
        setSelectedReviewOrder(items[0]);
      }
      setReviewModalVisible(true);
    } catch {
      // Abaikan error saat membaca rincian review
    }
  }, [ownerUserId, outletId]);

  // Keputusan Pra-UAT 10: ulangi sinkron setelah penyebab penolakan diperbaiki.
  const handleRetryReview = useCallback(async () => {
    const record = selectedReviewOrder;
    if (!record) return;
    try {
      await posOutbox.retryNow({
        clientTransactionId: record.clientTransactionId,
        ownerUserId,
        outletId,
      });
      setReviewModalVisible(false);
      await refreshQueueSummary();
      await syncQueue(true);
    } catch (err) {
      setOrderError(err?.message || 'Gagal menyinkronkan ulang transaksi.');
    }
  }, [selectedReviewOrder, ownerUserId, outletId, refreshQueueSummary, syncQueue]);

  // Keputusan Pra-UAT 11: tutup kasus dengan catatan audit, data tidak dihapus.
  const handleResolveReview = useCallback(async () => {
    const record = selectedReviewOrder;
    if (!record) return;
    setResolvingReview(true);
    try {
      await posOutbox.resolveManually({
        clientTransactionId: record.clientTransactionId,
        ownerUserId,
        outletId,
        note: reviewNote,
      });
      setReviewModalVisible(false);
      setReviewNote('');
      await refreshQueueSummary();
    } catch (err) {
      setOrderError(err?.message || 'Gagal menandai transaksi selesai.');
    } finally {
      setResolvingReview(false);
    }
  }, [selectedReviewOrder, ownerUserId, outletId, reviewNote, refreshQueueSummary]);

  // Migrasi satu kali dari antrean JSON lama ke SQLite
  useEffect(() => {
    if (ownerUserId && outletId) {
      migrateJsonQueueToSqlite({ outbox: posOutbox, ownerUserId, outletId })
        .then(() => refreshQueueSummary())
        .catch(() => {});
    }
  }, [ownerUserId, outletId, refreshQueueSummary]);

  // Pemulihan antrean yang tertunda akibat sesi berakhir saat pengguna login kembali
  useEffect(() => {
    if (ownerUserId && outletId) {
      posOutbox.requeueSessionOrders({ ownerUserId, outletId })
        .then(() => {
          refreshQueueSummary();
          syncQueue();
        })
        .catch(() => {
          syncQueue();
        });
    }
  }, [ownerUserId, outletId, syncQueue, refreshQueueSummary]);

  // Listener network reconnect: memicu sinkronisasi otomatis ketika koneksi kembali online
  useEffect(() => {
    const monitor = createNetworkMonitor({
      getNetworkStateAsync: Network.getNetworkStateAsync,
      onStatusChange: (status) => setOnline(status),
      onReconnect: async () => {
        if (ownerUserId && outletId) {
          await syncQueue();
        }
      },
    });
    monitor.start();
    return () => monitor.stop();
  }, [ownerUserId, outletId, syncQueue]);

  // Sinkronisasi otomatis saat aplikasi kembali aktif dari background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncQueue();
      }
    });
    return () => sub.remove();
  }, [syncQueue]);

  const toggleAddOn = useCallback((addOn) => {
    setSelectedAddOns((prev) =>
      prev.some((a) => a.id === addOn.id)
        ? prev.filter((a) => a.id !== addOn.id)
        : [...prev, addOn],
    );
  }, []);

  const openOptions = useCallback((product) => {
    setOptionsProduct(product);
    setOptionsVariantId(product?.variants?.[0]?.id ?? null);
    setOptionsQuantity(1);
    setSelectedAddOns([]);
    setOrderError(null);
  }, []);

  const closeOptions = useCallback(() => {
    setOptionsProduct(null);
    setSelectedAddOns([]);
  }, []);

  const optionsVariant =
    optionsProduct?.variants?.find((variant) => variant.id === optionsVariantId) ?? null;
  const optionsUnitPrice =
    Number(optionsVariant?.price || 0) +
    selectedAddOns.reduce((sum, addOn) => sum + (Number(addOn.price) || 0), 0);
  const optionsTotal = optionsUnitPrice * optionsQuantity;

  const addOptionsToCart = useCallback(() => {
    if (!optionsProduct || !optionsVariant) return;
    const addOns = selectedAddOns;
    const key = cartKey(optionsVariant.id, addOns);
    const quantity = Math.max(1, optionsQuantity);
    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + quantity } : item,
        );
      }
      return [...prev, { key, product: optionsProduct, variant: optionsVariant, addOns, quantity }];
    });
    closeOptions();
    setOrderError(null);
  }, [optionsProduct, optionsVariant, optionsQuantity, selectedAddOns, closeOptions]);

  const removeFromCart = useCallback((key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const updateQuantity = useCallback((key, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const quantity = item.quantity + delta;
          return quantity <= 0 ? null : { ...item, quantity };
        })
        .filter(Boolean),
    );
  }, []);

  const lineTotal = (item) =>
    (Number(item.variant?.price || 0) +
      item.addOns.reduce((sum, addOn) => sum + (Number(addOn.price) || 0), 0)) *
    item.quantity;

  const subtotal = cart.reduce((sum, item) => sum + lineTotal(item), 0);

  const total = subtotal;
  const paid = Number(paidAmount) || 0;
  const change = Math.max(0, paid - total);

  const changePaymentMethod = useCallback((method) => {
    setPaymentMethod(method);
    setPaidAmount(method === 'QRIS' && total > 0 ? money(total) : '');
    setOrderError(null);
  }, [total]);

  const handleSubmit = useCallback(async () => {
    if (cart.length === 0) {
      setOrderError('Keranjang masih kosong.');
      return;
    }
    setOrderError(null);

    let payments;
    if (paymentMethod === 'SPLIT') {
      if (paid <= 0 || paid >= total) {
        setOrderError(
          'Split payment: nominal CASH harus lebih dari 0 dan kurang dari total. Sisa tagihan dibayar via QRIS.',
        );
        return;
      }
      payments = [
        { paymentMethod: 'CASH', amount: money(paid) },
        { paymentMethod: 'QRIS', amount: money(total - paid) },
      ];
    } else if (paymentMethod === 'QRIS') {
      payments = [{ paymentMethod: 'QRIS', amount: money(total) }];
    } else {
      if (paid <= 0) {
        setOrderError('Masukkan nominal uang bayar.');
        return;
      }
      if (paid < total) {
        setOrderError(`Pembayaran kurang Rp ${formatRupiah(total - paid)}.`);
        return;
      }
      payments = [{ paymentMethod: 'CASH', amount: money(total) }];
    }

    const orderData = {
      clientTransactionId: uuidv4(),
      recordedOffline: false,
      paymentMethod,
      payments,
      items: cart.map((item) => ({
        productVariantId: item.variant.id,
        quantity: item.quantity,
        expectedVariantPrice: money(item.variant.price),
        addOns: item.addOns.map((a) => ({
          addOnId: a.id,
          quantity: 1,
          expectedUnitPrice: money(a.price),
        })),
      })),
    };

    const online = await isOnline();
    setOnline(online);
    const payload = { ...orderData, recordedOffline: !online };
    if (paymentMethod === 'CASH' && paidAmount) {
      // Backend menghitung kembalian dari uang diterima; dikirim hanya untuk Cash.
      payload.cashReceived = String(Number(paidAmount));
    }

    if (!online) {
      if (paymentMethod === 'QRIS' || paymentMethod === 'SPLIT') {
        setOrderError(
          'Pembayaran QRIS dan Split Payment tidak dapat digunakan saat offline karena memerlukan verifikasi online real-time. Gunakan pembayaran Tunai (Cash).',
        );
        Alert.alert(
          'Metode Tidak Didukung Saat Offline',
          'Pembayaran QRIS dan Split Payment memerlukan koneksi internet untuk verifikasi real-time ke gateway pembayaran. Silakan pilih metode Tunai (Cash).',
        );
        return;
      }

      if (await blockIfQueueStale({ posOutbox, ownerUserId, outletId, setOrderError })) return;

      try {
        await posOutbox.enqueue({
          ownerUserId,
          outletId,
          payload,
        });
        await refreshQueueSummary();
        setCart([]);
        setSelectedAddOns([]);
        setPaidAmount('');
        setView('catalog');
        Alert.alert(
          'Tersimpan di Perangkat — Menunggu Sinkronisasi',
          'Pesanan tunai berhasil disimpan di database lokal. Pesanan akan otomatis dikirim ke server saat koneksi internet tersedia kembali.',
        );
      } catch (err) {
        setOrderError(err?.message || 'Gagal menyimpan pesanan ke antrean offline.');
      }
      return;
    }

    setSubmitting(true);
    try {
      const ordersApi = createOrdersApi({ request: createApiRequestWrapper(apiRequest) });
      const response = await ordersApi.createOrder(outletId, payload);
      const order = response?.data?.order;
      if (!response?.success || !order) {
        throw new Error('Respons order tidak sesuai kontrak.');
      }
      const statusLabel = order.paymentStatus === 'LUNAS' ? 'SELESAI · LUNAS' : 'TERCATAT · MENUNGGU VERIFIKASI QRIS';
      setCart([]);
      setSelectedAddOns([]);
      setPaidAmount('');
      setView('catalog');
      Alert.alert(
        `Pembayaran Selesai (${statusLabel})`,
        `Nomor: ${order.orderNumber}\nTotal: Rp ${formatRupiah(order.total)}` +
          (response?.data?.change ? `\nKembalian: Rp ${formatRupiah(response.data.change)}` : ''),
        [
          {
            text: 'Lihat Riwayat Pesanan',
            onPress: () => router.replace('/crew/orders'),
          },
        ],
      );
    } catch (err) {
      if (
        err?.code === 'NETWORK_ERROR' ||
        err?.code === 'NETWORK_TIMEOUT' ||
        err?.status === 0
      ) {
        if (paymentMethod === 'CASH') {
          if (await blockIfQueueStale({ posOutbox, ownerUserId, outletId, setOrderError })) return;
          try {
            await posOutbox.enqueue({
              ownerUserId,
              outletId,
              payload: { ...payload, recordedOffline: true },
            });
            await refreshQueueSummary();
            setCart([]);
            setSelectedAddOns([]);
            setPaidAmount('');
            setView('catalog');
            Alert.alert(
              'Koneksi Terputus — Tersimpan di Perangkat',
              'Koneksi jaringan terputus saat mengirim pesanan. Pesanan tunai telah disimpan dengan aman di database lokal dan akan disinkronkan otomatis nanti.',
            );
          } catch (enqueueErr) {
            setOrderError(enqueueErr?.message || 'Koneksi terputus dan pesanan gagal disimpan offline.');
          }
        } else {
          setOrderError('Koneksi terputus saat memproses pembayaran. Transaksi non-tunai belum dapat diverifikasi oleh server.');
        }
      } else {
        setOrderError(err?.message || 'Pesanan gagal disimpan.');
        if (err?.code === 'CATALOG_ITEM_UNAVAILABLE' || err?.status === 409) {
          loadCatalog();
        }
      }
    } finally {
      setSubmitting(false);
    }
  }, [cart, paymentMethod, paid, total, outletId, ownerUserId, loadCatalog, isOnline, refreshQueueSummary]);

  if (loading && !activeCatalog) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.light.primary} />
        <Text style={styles.text}>Memuat katalog…</Text>
      </View>
    );
  }

  return (
    <AppShell
      navRole="crew"
      active="menu"
      title={view === 'checkout' ? 'Pembayaran' : 'Katalog menu'}
      subtitle={view === 'checkout'
        ? 'Semua item harus siap sebelum dibayar dan diserahkan.'
        : 'Seluruh menu Seroo · pilih produk untuk mengatur ukuran dan topping.'}
      roleLabel="CREW · OUTLET"
      outletLabel={activeOutletName}
      scopeLabel={activeOutletName}
      contentStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefreshCatalog} />}
    >
      <View style={styles.innerContent}>
        {!online && (
          <OfflineBanner detail="Aplikasi berjalan offline. Pesanan tunai disimpan di SQLite lokal dan dikirim saat online kembali." />
        )}

        {queueCount > 0 && (
          <Notice
            message={`${queueCount} pesanan tunai tersimpan di perangkat — menunggu sinkronisasi.`}
            type="warning"
          />
        )}

        {needsReviewCount > 0 && (
          <View style={styles.reviewBannerWrapper}>
            <Notice
              message={`${needsReviewCount} pesanan membutuhkan peninjauan (misal: menu tidak tersedia di outlet). Hubungi Manager.`}
              type="error"
            />
            <TouchableOpacity
              style={styles.reviewDetailButton}
              onPress={openReviewDetails}
            >
              <Text style={styles.reviewDetailButtonText}>
                <Icon name="search-outline" size={14} /> Lihat Rincian Masalah ({needsReviewCount})
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {queueCount > 0 && (
          <TouchableOpacity
            style={styles.syncButton}
            onPress={() => syncQueue(true)}
            disabled={syncing}
          >
            <Text style={styles.syncText}>
              {syncing ? 'Sedang Menyinkronkan…' : 'Sinkronisasi Sekarang'}
            </Text>
          </TouchableOpacity>
        )}

      {orderError && <Notice message={orderError} type="error" />}

      {view === 'checkout' ? (
        <View style={[styles.checkoutWrapper, wide && styles.checkoutWrapperWide]}>
          <View style={styles.checkoutSummary}>
            <Text style={styles.panelTitle}>Ringkasan pesanan</Text>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>BELUM DIBAYAR</Text>
            </View>
            <View style={styles.panelDivider} />
            {cart.map((item) => (
              <View key={item.key} style={styles.summaryItemRow}>
                <View style={styles.summaryItemMain}>
                  <Text style={styles.summaryItemName}>{item.product.name}</Text>
                  <Text style={styles.summaryItemDetail}>
                    {item.variant.name} · {item.quantity} cup
                    {item.addOns.length > 0
                      ? ` · ${item.addOns.map((a) => a.name).join(', ')}`
                      : ''}
                  </Text>
                </View>
                <Text style={styles.summaryItemPrice}>
                  Rp {formatRupiah(lineTotal(item))}
                </Text>
              </View>
            ))}
            <View style={styles.panelDivider} />
            <View style={styles.totalPanel}>
              <Text style={styles.totalPanelLabel}>Total pesanan</Text>
              <Text style={styles.totalPanelValue}>Rp {formatRupiah(total)}</Text>
            </View>
            <Text style={styles.panelNote}>
              Semua item harus siap sebelum dibayar dan diserahkan.
            </Text>
            <TouchableOpacity onPress={() => setView('catalog')}>
              <Text style={styles.backLink}>← Kembali ke katalog</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.checkoutPaymentCard}>
            <Text style={styles.panelTitle}>
              {wide ? 'Metode pembayaran' : 'Alokasi pembayaran'}
            </Text>
            <Text style={styles.panelNote}>Pilih Tunai, QRIS, atau gabungkan keduanya.</Text>

            <View style={[styles.methodRow, !wide && styles.methodRowPhone]}>
              {[
                { key: 'CASH', label: 'Tunai', desc: 'Bisa digabung', icon: 'cash-outline' },
                { key: 'QRIS', label: 'QRIS', desc: 'Verifikasi manual', icon: 'qr-code-outline' },
                { key: 'SPLIT', label: 'Gabungan', desc: 'Tunai + QRIS', icon: 'git-compare-outline' },
              ].map((method) => {
                const active = paymentMethod === method.key;
                return (
                  <TouchableOpacity
                    key={method.key}
                    style={[
                      styles.methodCard,
                      !wide && styles.methodCardPhone,
                      active && styles.methodCardActive,
                    ]}
                    onPress={() => changePaymentMethod(method.key)}
                  >
                    {wide ? (
                      <View style={[styles.methodIcon, active && styles.methodIconActive]}>
                        <Icon
                          name={method.icon}
                          size={17}
                          color={active ? colors.light.primary : colors.light.textSecondary}
                        />
                      </View>
                    ) : null}
                    <Text style={styles.methodName}>{method.label}</Text>
                    <Text style={styles.methodDesc}>{method.desc}</Text>
                    <View
                      style={[
                        styles.methodPick,
                        !wide && styles.methodPickPhone,
                        active && styles.methodPickActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.methodPickText,
                          active && styles.methodPickTextActive,
                        ]}
                      >
                        {active ? 'DIPILIH' : 'PILIH'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {paymentMethod !== 'QRIS' ? (
              <Input
                label={paymentMethod === 'SPLIT' ? 'Nominal CASH (sisanya QRIS)' : 'Uang diterima (Tunai)'}
                value={paidAmount}
                onChangeText={setPaidAmount}
                placeholder={paymentMethod === 'SPLIT' ? 'Nominal CASH' : 'Masukkan nominal uang tunai yang diterima'}
                keyboardType="numeric"
              />
            ) : (
              <Input
                label="Nominal QRIS terverifikasi"
                value={paidAmount}
                onChangeText={setPaidAmount}
                placeholder="Masukkan nominal QRIS yang berhasil diverifikasi"
                keyboardType="numeric"
              />
            )}

            {paymentMethod === 'SPLIT' ? (
              <Text style={styles.checkoutQrisAmount}>
                QRIS terverifikasi: Rp {formatRupiah(Math.max(0, total - paid))}
              </Text>
            ) : null}

            <View style={styles.changePanel}>
              <Text style={styles.changeLabel}>ALOKASI TUNAI OTOMATIS</Text>
              <Text style={styles.changeValue}>Total pesanan − QRIS</Text>
              <Text style={styles.changeValue}>Kembalian: Rp {formatRupiah(change)}</Text>
            </View>

            <Text style={styles.checkoutNote}>
              Alokasi tunai + QRIS harus sama dengan total pesanan. Kembalian = uang diterima −
              alokasi tunai. QRIS wajib diverifikasi manual.
            </Text>

            <BaseButton
              label="Verifikasi & konfirmasi pembayaran"
              onPress={handleSubmit}
              fullWidth
              size="lg"
              loading={submitting}
              disabled={submitting}
            />
          </View>
        </View>
      ) : (
      <>
      <View style={[styles.catalogRow, !wide && styles.catalogRowStacked]}>
        <View style={styles.catalogColumn}>
          <View style={styles.sourceTabs}>
            <View style={[styles.sourceTab, styles.sourceTabActive]}>
              <Text style={[styles.sourceTabText, styles.sourceTabTextActive]}>Langsung</Text>
            </View>
            <TouchableOpacity style={styles.sourceTab} onPress={() => router.push('/crew/shopee-food')}>
              <Text style={styles.sourceTabText}>ShopeeFood</Text>
            </TouchableOpacity>
          </View>

          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Cari nama minuman atau kategori"
          />

          <View style={styles.catalogHeaderRow}>
            <Text style={styles.sectionTitle}>{filteredProducts.length} menu minuman aktif</Text>
            <Text style={styles.sectionNote}>
              {activeCatalog?.products?.length ?? 0} produk tersedia
            </Text>
          </View>

      {catalogError ? (
        <View style={styles.catalogStateBox}>
          <Notice message={catalogError} type="error" />
          <BaseButton
            label="Coba Lagi"
            onPress={handleRetryCatalog}
            variant="primary"
            size="md"
          />
        </View>
      ) : (activeCatalog?.products?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Icon name="cafe-outline" size={40} />}
          title="Katalog belum tersedia"
          subtitle="Belum ada produk yang tersedia untuk outlet ini."
          action={(
            <BaseButton
              label="Muat Ulang"
              onPress={handleRetryCatalog}
              variant="outline"
              size="md"
            />
          )}
        />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon={<Icon name="search-outline" size={36} />}
          title="Menu tidak ditemukan"
          subtitle={`Tidak ada menu yang cocok dengan "${search.trim()}".`}
          action={(
            <BaseButton
              label="Hapus pencarian"
              onPress={() => setSearch('')}
              variant="outline"
              size="md"
            />
          )}
        />
      ) : (
        <View style={[styles.productGrid, !wide && styles.productGridPhone]}>
          {filteredProducts.map((product) => (
            <TouchableOpacity
              key={product.id}
              style={[styles.productTile, !wide && styles.productCard]}
              disabled={product.isAvailable === false}
              onPress={() => openOptions(product)}
              accessibilityRole="button"
              accessibilityLabel={`Atur pesanan ${product.name}`}
            >
              <View style={[styles.productThumb, !wide && styles.productCardThumb]}>
                {product.imageUrl ? (
                  <Image
                    source={{ uri: product.imageUrl }}
                    style={styles.productThumbImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Icon name="cafe-outline" size={22} color={colors.light.textSecondary} />
                )}
              </View>
              <View style={[styles.productTileMain, !wide && styles.productCardMain]}>
                <Text style={styles.productTileName} numberOfLines={1}>
                  {product.name}
                </Text>
                <Text style={styles.productTileVariants} numberOfLines={1}>
                  {formatVariantSummary(product.variants)}
                </Text>
                {wide && product.category ? (
                  <View style={styles.categoryPill}>
                    <Text style={styles.categoryPillText}>{product.category}</Text>
                  </View>
                ) : null}
              </View>
              <View style={[styles.pilihPill, !wide && styles.productCardPilih]}>
                <Text style={styles.pilihPillText}>PILIH</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

        </View>

        <View style={[styles.cartPanel, !wide && styles.cartPanelStacked]}>
          <Text style={styles.panelTitle}>Keranjang</Text>
          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>PESANAN BARU</Text>
          </View>
          <View style={styles.panelDivider} />
          {cart.length === 0 ? (
            <View style={styles.cartEmpty}>
              <Icon name="cart-outline" size={28} color={colors.light.textSecondary} />
              <Text style={styles.cartEmptyTitle}>Keranjang kosong</Text>
              <Text style={styles.cartEmptyNote}>
                Pilih menu dari katalog untuk memulai pesanan.
              </Text>
            </View>
          ) : (
            <>
              {cart.map((item) => (
                <View key={item.key} style={styles.cartLine}>
                  <View style={styles.cartLineMain}>
                    <Text style={styles.cartLineName}>{item.product.name}</Text>
                    <Text style={styles.cartLineDetail}>
                      {item.variant.name} · {item.quantity} cup
                      {item.addOns.length > 0
                        ? ` · ${item.addOns.map((a) => a.name).join(', ')}`
                        : ''}
                    </Text>
                    <View style={styles.cartQtyRow}>
                      <TouchableOpacity
                        style={styles.qtyBtn}
                        onPress={() => updateQuantity(item.key, -1)}
                        accessibilityLabel={`Kurangi ${item.product.name}`}
                      >
                        <Text style={styles.qtyBtnText}>−</Text>
                      </TouchableOpacity>
                      <Text style={styles.qtyText}>{item.quantity}</Text>
                      <TouchableOpacity
                        style={styles.qtyBtn}
                        onPress={() => updateQuantity(item.key, 1)}
                        accessibilityLabel={`Tambah ${item.product.name}`}
                      >
                        <Text style={styles.qtyBtnText}>+</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.removeBtn}
                        onPress={() => removeFromCart(item.key)}
                        accessibilityLabel={`Hapus ${item.product.name} dari keranjang`}
                      >
                        <Text style={styles.removeBtnText}>×</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={styles.cartLinePrice}>Rp {formatRupiah(lineTotal(item))}</Text>
                </View>
              ))}
              <View style={styles.totalPanel}>
                <Text style={styles.totalPanelLabel}>Total</Text>
                <Text style={styles.totalPanelValue}>Rp {formatRupiah(total)}</Text>
              </View>
              <Text style={styles.panelNote}>
                Semua item aktif harus siap sebelum pembayaran dan penyerahan.
              </Text>
              <BaseButton
                label="Periksa pesanan"
                onPress={() => setView('checkout')}
                fullWidth
                size="lg"
              />
            </>
          )}
        </View>
      </View>
      </>
      )}
      </View>


      {/* Modal Opsi produk & tambahan — Figma "08 · Crew · Opsi produk & tambahan" */}
      <Modal
        visible={Boolean(optionsProduct)}
        onClose={closeOptions}
        title="Atur pesanan"
        subtitle="Pilih ukuran, jumlah, dan tambahan yang aktif."
        footer={
          <BaseButton
            label={`Tambahkan ke keranjang · Rp ${formatRupiah(optionsTotal)}`}
            onPress={addOptionsToCart}
            disabled={!optionsVariant}
            fullWidth
            size="lg"
          />
        }
      >
        <ScrollView style={styles.modalScroll}>
          <View style={styles.optionsHeader}>
            <View style={styles.optionsPhoto}>
              {optionsProduct?.imageUrl ? (
                <Image
                  source={{ uri: optionsProduct.imageUrl }}
                  style={styles.productThumbImage}
                  resizeMode="cover"
                />
              ) : (
                <Icon name="cafe-outline" size={28} color={colors.light.textSecondary} />
              )}
            </View>
            <View style={styles.optionsHeaderMain}>
              {optionsProduct?.category ? (
                <Text style={styles.optionsEyebrow}>{optionsProduct.category}</Text>
              ) : null}
              <Text style={styles.optionsName}>{optionsProduct?.name}</Text>
              <Text style={styles.optionsPriceNote}>
                Rp {formatRupiah(optionsUnitPrice)} per cup
              </Text>
            </View>
          </View>

          <Text style={styles.optionsSectionTitle}>Ukuran</Text>
          <View style={styles.optionsSizeRow}>
            {(optionsProduct?.variants ?? []).map((variant) => {
              const active = variant.id === optionsVariantId;
              return (
                <TouchableOpacity
                  key={variant.id}
                  style={[styles.optionsSize, active && styles.optionsSizeActive]}
                  onPress={() => setOptionsVariantId(variant.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.optionsSizeName, active && styles.optionsSizeNameActive]}>
                    {variant.name}
                  </Text>
                  <Text style={styles.optionsSizePrice}>Rp {formatRupiah(variant.price)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.optionsSectionTitle}>Jumlah</Text>
          <View style={styles.optionsStepper}>
            <TouchableOpacity
              style={styles.optionsStepBtn}
              onPress={() => setOptionsQuantity((prev) => Math.max(1, prev - 1))}
              accessibilityLabel="Kurangi jumlah"
            >
              <Text style={styles.optionsStepText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.optionsQuantity}>{optionsQuantity}</Text>
            <TouchableOpacity
              style={styles.optionsStepBtn}
              onPress={() => setOptionsQuantity((prev) => prev + 1)}
              accessibilityLabel="Tambah jumlah"
            >
              <Text style={styles.optionsStepText}>+</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.optionsSectionTitle}>Topping / tambahan</Text>
          <Text style={styles.optionsHint}>
            Opsional. Tambahan dihitung per cup dan dikirim sebagai snapshot harga ke server.
          </Text>
          <View style={styles.optionsAddOnGrid}>
            {(activeCatalog?.addOns ?? []).map((addOn) => {
              const selected = selectedAddOns.some((item) => item.id === addOn.id);
              return (
                <TouchableOpacity
                  key={addOn.id}
                  style={[styles.optionsAddOn, selected && styles.optionsAddOnActive]}
                  onPress={() => toggleAddOn(addOn)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text style={styles.optionsAddOnName}>{addOn.name}</Text>
                  <Text style={styles.optionsAddOnPrice}>
                    {selected ? '✓ ' : '+ '}Rp {formatRupiah(addOn.price)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </Modal>


      <Modal
        visible={reviewModalVisible}
        onClose={() => setReviewModalVisible(false)}
        title="Rincian Pesanan Bermasalah"
        subtitle="Pesanan ini membutuhkan peninjauan dan tidak dikirim ulang otomatis."
        footer={
          <BaseButton
            label="Tutup"
            onPress={() => setReviewModalVisible(false)}
            fullWidth
            size="md"
          />
        }
      >
        <ScrollView style={styles.modalScroll}>
          {reviewItems.length > 1 && (
            <View style={styles.reviewTabRow}>
              {reviewItems.map((item, index) => {
                const isSelected = selectedReviewOrder?.clientTransactionId === item.clientTransactionId;
                return (
                  <TouchableOpacity
                    key={item.clientTransactionId}
                    style={[styles.reviewTab, isSelected && styles.reviewTabActive]}
                    onPress={() => setSelectedReviewOrder(item)}
                  >
                    <Text style={[styles.reviewTabText, isSelected && styles.reviewTabTextActive]}>
                      Pesanan #{index + 1}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {selectedReviewOrder ? (
            <View style={styles.reviewDetailCard}>
              <View style={styles.reviewMetaRow}>
                <Text style={styles.reviewMetaLabel}>ID Transaksi:</Text>
                <Text style={styles.reviewMetaValue} numberOfLines={1}>
                  {selectedReviewOrder.clientTransactionId}
                </Text>
              </View>

              <View style={styles.reviewMetaRow}>
                <Text style={styles.reviewMetaLabel}>Waktu Dibuat:</Text>
                <Text style={styles.reviewMetaValue}>
                  {selectedReviewOrder.createdAt ? new Date(selectedReviewOrder.createdAt).toLocaleString('id-ID') : '-'}
                </Text>
              </View>

              <View style={styles.reviewMetaRow}>
                <Text style={styles.reviewMetaLabel}>Metode Bayar:</Text>
                <Text style={styles.reviewMetaValue}>
                  {selectedReviewOrder.payload?.paymentMethod || 'CASH'}
                </Text>
              </View>

              <View style={styles.reviewMetaRow}>
                <Text style={styles.reviewMetaLabel}>Kode Kendala:</Text>
                <Text style={styles.reviewErrorCode}>
                  {selectedReviewOrder.errorCode || 'VALIDATION_FAILED'}
                </Text>
              </View>

              <View style={styles.reviewReasonBox}>
                <Text style={styles.reviewReasonTitle}>Alasan Peninjauan:</Text>
                <Text style={styles.reviewReasonText}>
                  {selectedReviewOrder.errorCode === 'CATALOG_ITEM_UNAVAILABLE'
                    ? 'Salah satu menu/varian/add-on dalam pesanan ini tidak aktif atau tidak tersedia di outlet. Hubungi Manager untuk rekonsiliasi manual.'
                    : selectedReviewOrder.errorCode === 'PRICE_CHANGED'
                      ? 'Harga katalog master di server telah berubah sejak transaksi ini disimpan secara offline. Periksa selisih harga bersama Manager.'
                      : selectedReviewOrder.errorCode === 'SESSION_ENDED_REVIEW'
                        ? 'Sesi login sebelumnya telah berakhir saat transaksi masih dalam antrean offline. Pesanan siap disinkronkan kembali.'
                        : 'Server menolak data pesanan ini karena validasi bisnis tidak terpenuhi. Mohon hubungi Manager.'}
                </Text>
              </View>

              <Text style={styles.reviewSectionTitle}>Rincian Menu & Snapshot Harga:</Text>
              {(selectedReviewOrder.payload?.items || []).map((item, idx) => (
                <View key={idx} style={styles.reviewItemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reviewItemName}>
                      {item.productVariantId} (x{item.quantity})
                    </Text>
                    {item.addOns && item.addOns.length > 0 && (
                      <Text style={styles.reviewItemAddOn}>
                        Add-ons: {item.addOns.map((a) => `${a.addOnId} (x${a.quantity})`).join(', ')}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.reviewItemPrice}>
                    Rp {formatRupiah(item.expectedVariantPrice || 0)}
                  </Text>
                </View>
              ))}

              {isManager ? (
                <View style={styles.reviewManagerActions}>
                  <Input
                    label="Catatan penyelesaian (min. 5 karakter)"
                    value={reviewNote}
                    onChangeText={setReviewNote}
                    placeholder="Contoh: menu diaktifkan ulang lalu disinkronkan"
                  />
                  <BaseButton
                    label="Sinkron ulang"
                    variant="secondary"
                    onPress={handleRetryReview}
                    fullWidth
                  />
                  <BaseButton
                    label="Tandai selesai manual"
                    onPress={handleResolveReview}
                    loading={resolvingReview}
                    disabled={reviewNote.trim().length < 5}
                    fullWidth
                  />
                </View>
              ) : null}

              <View style={styles.reviewNoticeFoot}>
                <Text style={styles.reviewNoticeFootText}>
                  Sesuai standar keamanan Seroo, pesanan ini tidak dihapus dan tidak dikirim otomatis tanpa verifikasi.
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.text}>Pilih pesanan untuk melihat detail.</Text>
          )}
        </ScrollView>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  innerContent: { gap: spacing.md },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  text: { ...typography.fontFamily.regular, fontSize: typography.sizes.base, color: colors.light.textSecondary },
  header: { gap: spacing.sm, justifyContent: 'center' },
  title: { ...typography.fontFamily.medium, ...typography.weights.semibold, fontSize: typography.sizes.xxl, color: colors.light.textPrimary },
  subtitle: { ...typography.fontFamily.regular, fontSize: typography.sizes.base, color: colors.light.textSecondary },
  // Split layout Figma "02 · Crew · POS Katalog": katalog kiri, keranjang kanan 390.
  catalogRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  catalogRowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  catalogColumn: { flex: 1, gap: spacing.md, maxWidth: 560, alignSelf: 'stretch' },
  sourceTabs: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
    alignSelf: 'flex-start',
  },
  sourceTab: {
    minWidth: 110,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  sourceTabActive: { backgroundColor: colors.light.surfaceMuted },
  sourceTabText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  sourceTabTextActive: { color: colors.light.maroon },
  catalogHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 14,
    color: colors.light.textPrimary,
  },
  sectionNote: { ...typography.fontFamily.regular, fontSize: 10, color: colors.light.textSecondary },
  cartPanel: {
    width: 390,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  cartPanelStacked: { width: '100%' },
  panelTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 16,
    color: colors.light.textPrimary,
  },
  statusPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
  },
  statusPillText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 9,
    letterSpacing: 0.4,
    color: colors.light.maroon,
  },
  panelDivider: { height: 1, backgroundColor: colors.light.border },
  panelNote: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    lineHeight: 15,
    color: colors.light.textSecondary,
  },
  totalPanel: {
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  totalPanelLabel: {
    ...typography.fontFamily.medium,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  totalPanelValue: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 18,
    color: colors.light.maroon,
  },
  cartEmpty: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xl },
  cartEmptyTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 13,
    color: colors.light.textPrimary,
  },
  cartEmptyNote: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
    textAlign: 'center',
  },
  cartLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  cartLineMain: { flex: 1, gap: 2 },
  cartLineName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  cartLineDetail: { ...typography.fontFamily.regular, fontSize: 10, color: colors.light.textSecondary },
  cartLinePrice: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.maroon,
  },
  cartQtyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  qtyBtn: { width: 24, height: 24, borderRadius: radii.full, backgroundColor: colors.light.surfaceSecondary, justifyContent: 'center', alignItems: 'center' },
  qtyBtnText: { fontSize: 12, color: colors.light.textPrimary },
  qtyText: { ...typography.fontFamily.medium, ...typography.weights.semibold, fontSize: typography.sizes.base, color: colors.light.textPrimary, minWidth: 20, textAlign: 'center' },
  removeBtn: { width: 20, height: 20, borderRadius: radii.full, backgroundColor: colors.light.dangerSurface, justifyContent: 'center', alignItems: 'center' },
  removeBtnText: { fontSize: 12, color: colors.light.danger },
  // Tile produk Figma "Product · …" 255x92: thumb 48, PILIH 60x22.
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  // HP: kartu foto 170x166 dua kolom, jarak 14/10 (Figma 37:369 product grid).
  productGridPhone: { columnGap: 14, rowGap: 10 },
  productTile: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    width: 255,
    minHeight: 92,
    padding: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  productCard: {
    width: 170,
    minHeight: 166,
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 6,
    padding: 8,
    borderRadius: 12,
  },
  productThumb: {
    width: 48,
    height: 48,
    borderRadius: 9,
    backgroundColor: colors.light.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  productThumbImage: { width: '100%', height: '100%' },
  productCardThumb: { width: '100%', height: 88, borderRadius: 8 },
  productTileMain: { flex: 1, gap: 3 },
  productCardMain: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', gap: 2 },
  productTileName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  productTileVariants: { ...typography.fontFamily.regular, fontSize: 9, color: colors.light.textSecondary },
  categoryPill: {
    alignSelf: 'flex-start',
    marginTop: 2,
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: radii.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  categoryPillText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 8,
    letterSpacing: 0.3,
    color: colors.light.maroon,
  },
  pilihPill: {
    width: 60,
    height: 22,
    borderRadius: 8,
    backgroundColor: colors.light.primary,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
  },
  productCardPilih: { width: 52, height: 20 },
  pilihPillText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 9,
    color: colors.light.onPrimary,
  },
  // Figma "03 · Crew · Pembayaran langsung": ringkasan 430 + panel pembayaran 504.
  checkoutWrapper: { gap: spacing.md },
  checkoutWrapperWide: { flexDirection: 'row', alignItems: 'flex-start' },
  checkoutSummary: {
    flex: 1,
    maxWidth: 430,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  checkoutPaymentCard: {
    flex: 1,
    maxWidth: 504,
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  summaryItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  summaryItemMain: { flex: 1, gap: 2 },
  summaryItemName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  summaryItemDetail: { ...typography.fontFamily.regular, fontSize: 10, color: colors.light.textSecondary },
  summaryItemPrice: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.maroon,
  },
  methodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  // HP: dua kartu metode 158x62 per baris, tanpa ikon (Figma 37:489/37:494).
  methodRowPhone: { gap: spacing.md },
  methodCard: {
    flex: 1,
    minWidth: 130,
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  methodCardPhone: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    width: 158,
    padding: 9,
    borderRadius: 9,
  },
  methodCardActive: { borderColor: colors.light.primary, backgroundColor: colors.light.surfaceMuted },
  methodIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    backgroundColor: colors.light.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodIconActive: { backgroundColor: colors.light.surface },
  methodName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  methodDesc: { ...typography.fontFamily.regular, fontSize: 9, color: colors.light.textSecondary },
  methodPick: {
    alignSelf: 'flex-start',
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    backgroundColor: colors.light.surfaceSecondary,
  },
  methodPickPhone: {
    width: 58,
    height: 18,
    paddingHorizontal: 0,
    paddingVertical: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodPickActive: { backgroundColor: colors.light.primary },
  methodPickText: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 8,
    letterSpacing: 0.3,
    color: colors.light.textSecondary,
  },
  methodPickTextActive: { color: colors.light.onPrimary },
  checkoutQrisAmount: { ...typography.fontFamily.medium, fontSize: 9, color: colors.light.maroon },
  changePanel: { backgroundColor: colors.light.surfaceMuted, borderRadius: radii.md, padding: spacing.md, gap: spacing.xs },
  changeLabel: { ...typography.fontFamily.bold, fontWeight: typography.weights.bold, fontSize: 8, color: colors.light.maroon },
  changeValue: { ...typography.fontFamily.medium, fontSize: 9, color: colors.light.maroon },
  checkoutNote: { ...typography.fontFamily.regular, fontSize: 8, color: colors.light.textSecondary },
  backToCatalog: { ...typography.fontFamily.semibold, fontWeight: typography.weights.semibold, fontSize: 10, color: colors.light.primary, textAlign: 'center' },
  // Figma "08 · Crew · Opsi produk & tambahan".
  optionsHeader: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  optionsPhoto: {
    width: 76,
    height: 76,
    borderRadius: radii.md,
    backgroundColor: colors.light.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  optionsHeaderMain: { flex: 1, gap: 2 },
  optionsEyebrow: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    letterSpacing: 0.4,
    color: colors.light.textSecondary,
  },
  optionsName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 16,
    color: colors.light.textPrimary,
  },
  optionsPriceNote: { ...typography.fontFamily.regular, fontSize: 10, color: colors.light.textSecondary },
  optionsSectionTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
    marginTop: spacing.md,
  },
  optionsHint: { ...typography.fontFamily.regular, fontSize: 10, lineHeight: 15, color: colors.light.textSecondary },
  optionsSizeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  optionsSize: {
    flex: 1,
    gap: 2,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  optionsSizeActive: { borderColor: colors.light.primary, backgroundColor: colors.light.surfaceMuted },
  optionsSizeName: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 12,
    color: colors.light.textPrimary,
  },
  optionsSizeNameActive: { color: colors.light.maroon },
  optionsSizePrice: { ...typography.fontFamily.regular, fontSize: 9, color: colors.light.textSecondary },
  optionsStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
  },
  optionsStepBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: colors.light.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsStepText: { fontSize: 16, color: colors.light.textPrimary },
  optionsQuantity: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 16,
    color: colors.light.textPrimary,
    minWidth: 24,
    textAlign: 'center',
  },
  optionsAddOnGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  optionsAddOn: {
    width: 155,
    gap: 4,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  optionsAddOnActive: { borderColor: colors.light.primary, backgroundColor: colors.light.surfaceMuted },
  optionsAddOnName: { ...typography.fontFamily.medium, fontSize: 11, color: colors.light.textPrimary },
  optionsAddOnPrice: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.maroon,
  },
  emptyIcon: { fontSize: 40 },
  catalogStateBox: { gap: spacing.sm, alignItems: 'center', paddingVertical: spacing.md },
  syncButton: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.light.warningSurface,
    alignItems: 'center',
  },
  syncText: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  reviewBannerWrapper: {
    gap: spacing.xs,
  },
  reviewDetailButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    alignSelf: 'flex-start',
    backgroundColor: colors.light.surfaceMuted,
    borderRadius: radii.sm,
  },
  reviewDetailButtonText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.maroon,
  },
  modalScroll: {
    maxHeight: 400,
  },
  reviewTabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  reviewTab: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  reviewTabActive: {
    backgroundColor: colors.light.maroon,
    borderColor: colors.light.maroon,
  },
  reviewTabText: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  reviewTabTextActive: {
    color: colors.light.surface,
  },
  reviewDetailCard: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  reviewMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewMetaLabel: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  reviewMetaValue: {
    ...typography.fontFamily.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.textPrimary,
    maxWidth: '65%',
  },
  reviewErrorCode: {
    ...typography.fontFamily.bold,
    fontSize: typography.sizes.xs,
    color: colors.light.error,
  },
  reviewReasonBox: {
    backgroundColor: colors.light.surfaceMuted,
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
    borderLeftWidth: 3,
    borderLeftColor: colors.light.maroon,
  },
  reviewReasonTitle: {
    ...typography.fontFamily.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.maroon,
    marginBottom: 2,
  },
  reviewReasonText: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textPrimary,
  },
  reviewSectionTitle: {
    ...typography.fontFamily.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
    marginTop: spacing.xs,
  },
  reviewItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.border,
  },
  reviewItemName: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.xs,
    color: colors.light.textPrimary,
  },
  reviewItemAddOn: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  reviewItemPrice: {
    ...typography.fontFamily.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.maroon,
  },
  reviewManagerActions: { gap: spacing.sm, marginTop: spacing.md },
  reviewNoticeFoot: {
    marginTop: spacing.sm,
    padding: spacing.xs,
    backgroundColor: colors.light.surfaceSecondary,
    borderRadius: radii.sm,
  },
  reviewNoticeFootText: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
    fontStyle: 'italic',
  },
});
