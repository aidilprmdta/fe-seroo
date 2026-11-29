# Test Strategy — Seroo Mobile

## 1. Tujuan

Memastikan aplikasi bekerja sesuai role, outlet scope, alur operasional, dan kondisi nyata perangkat; bukan hanya berhasil dibuild.

## 2. Lapisan pengujian

### Static checks

- Periksa script yang benar-benar tersedia di `mobile/package.json`.
- Jalankan Expo Doctor dan lint/type/static checks yang telah terpasang.
- Jangan mengarang perintah atau memasang test runner tanpa alasan dan persetujuan.

### Unit tests

Prioritaskan utilitas murni: format mata uang/tanggal, validasi input lokal, pemetaan status sync/bisnis, `clientTransactionId` persistence, dan helper yang tidak menduplikasi aturan backend.

### Component tests

Uji komponen form, cart interaction, outlet selector, loading/empty/error state, dan role-aware actions bila test setup tersedia.

### Integration tests

Uji API client dengan response sukses, validation error, 401/403, 404, 409, 500, timeout, dan koneksi putus. Jangan memakai data produksi.

Untuk POS/waste offline, uji queue SQLite: durabilitas setelah app restart, ID/payload tetap sama saat retry, duplicate acknowledgement, changed-payload conflict, auth expiry, outlet/account switch, retryable vs needs-review state, dan kegagalan storage. Test/mock harus ditandai dan tidak boleh diklaim sebagai bukti backend idempotency.

### Device/UAT

- Crew: tablet Android, landscape sebagai prioritas, portrait fallback bila diperlukan.
- Manager: mobile responsif; perangkat target perlu dikonfirmasi.
- Owner: mobile responsif; perangkat target belum final.
- Uji ukuran font, keyboard, safe area, touch target, jaringan lambat, dan pergantian akun.

## 3. Minimum scenario matrix

| Area | Skenario minimum | Expected |
|---|---|---|
| Login | kredensial salah/benar, sesi expired, logout | feedback benar, protected screen tertutup |
| Session | max 1 Crew / max 2 Manager-Owner, auto-lock 10 menit, idle timeout 30 menit, Crew absolute 12 jam, Manager/Owner app-abandon 15 menit | server/client state sesuai kontrak; tidak ada session melewati batas |
| POS online | tambah item, varian, topping, qty, submit ganda | total sesuai server, tidak ada duplicate order |
| POS offline | enqueue, app restart, repeated sync/timeout | same `clientTransactionId` dan payload; queued berbeda dari server success |
| QRIS offline | catat tanpa jaringan | `PENDING_RECONCILIATION`; tidak dianggap lunas/verified |
| Waste offline | simpan lokal lalu sync berulang | satu record server, stable client ID, status jelas |
| Stock request | Crew/Manager create, Crew own-list, Manager approve/reject, ID/outlet diubah | access sesuai membership; approval tidak mengubah saldo/ledger |
| Stock request offline | Submit permintaan saat tidak ada koneksi | submit diblokir; tidak masuk queue |
| Stock | transfer/penyesuaian ketika offline | submit diblokir; tidak masuk queue |
| Pricing conflict | katalog berubah sebelum offline POS sync | tidak repricing diam-diam; needs review/conflict |
| Account | provisioning oleh Administrator; future Manager mengelola Crew di outlet berwenang | UI tidak expose self-signup; backend permissions tetap authoritative |
| Outlet | ganti outlet, ID outlet tidak berizin | data selalu sesuai scope |
| Expense | Manager create/replay, koreksi, cancellation, timeout/retry, kategori provisional | satu write untuk ID yang sama; snapshot audit before/after; canceled row tetap ada |
| Expense authorization | Crew mencoba list/create; Owner mencoba create/correct/cancel; Manager mengganti outlet | backend menolak operasi tidak sah; Owner tetap bisa membaca data/audit dalam membership |
| Waste | field wajib kosong, qty/unit salah | error jelas; tidak membuat record |
| Stock | receipt/adjustment role salah, alasan kosong, saldo tidak cukup, ID replay/conflict | backend menolak tanpa perubahan; sukses mengubah saldo dan ledger satu kali |
| Waste stock policy | catat waste dengan inventoryItemId | saldo dan stock movement tidak berubah pada MVP |
| Outlet scoping | ganti outletId untuk stok/waste | backend menolak tanpa membership; Crew waste hanya milik sendiri, Manager melihat outlet |
| Finance | tanggal/periode, Cash/QRIS, empty state | agregasi konsisten dan label akurat |
| UI | loading, offline, 401, 403, 500 | state terlihat, tidak ada data palsu |

## 4. Evidence

Untuk setiap pengujian catat: build/version, perangkat/OS, role, outlet, precondition, langkah, expected, actual, status, screenshot/video (tanpa data sensitif), dan issue ID.

## 5. Release gate

Jangan sebut siap UAT/release bila ada P0/P1 terbuka terkait security, kehilangan/duplikasi transaksi, outlet isolation, atau data keuangan. Pengecualian hanya dengan keputusan tertulis dan risk acceptance.
