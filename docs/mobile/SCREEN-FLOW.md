# Screen Map and User Flows

Route Authentication di bawah adalah struktur resmi yang diimplementasikan. POS, stok/pergerakan, waste, permintaan stok internal, dan pengeluaran (termasuk audit koreksi/pembatalan) tersedia. Laporan keuangan harian/bulanan dan transfer fisik antar-outlet belum tersedia.

## 1. Authentication, route guard, dan outlet context

```text
App launch -> SecureStore refresh token -> POST /auth/refresh -> GET /auth/me
   | invalid/no session                            | valid
   v                                                v
/auth/login                                  resolve membership context
                                                    |
        +-------------------+-----------------------+-------------------+
        v                   v                                           v
 /access-pending      /select-outlet                           role landing route
```

### Route yang tersedia

| Route | Akses / fungsi |
|---|---|
| `/auth/login` | Publik; email/password, loading, validation, network, server error |
| `/select-outlet` | Pengguna login dengan lebih dari satu membership; juga tersedia untuk mengganti outlet |
| `/access-pending` | Pengguna login tanpa membership aktif |
| `/admin/catalog` | Admin Pusat / Brand Owner; manajemen katalog menu, varian, dan harga resmi seluruh outlet |
| `/admin/accounts` | Admin Pusat saja; daftar akun, pembuatan Owner Mitra/Manager/Crew untuk outlet aktif, serta aktivasi/nonaktivasi |
| `/crew` | Crew tablet shell dengan pintu masuk POS |
| `/crew/pos` | Katalog backend, pembentuk item/varian/topping, keranjang, checkout, hasil server, dan status antrean |
| `/inventory` | Saldo dan riwayat stok; Manager menerima stok/menyesuaikan dengan alasan, Crew read-only |
| `/waste` | Crew/Manager mencatat waste; Crew melihat catatan sendiri, Manager melihat laporan outlet |
| `/stock-requests` | Crew/Manager membuat permintaan internal outlet; Manager approve/reject; online-only, approval tidak mengubah stok |
| `/expenses` | Manager membuat/mengoreksi/membatalkan; Manager/Owner membaca daftar dan audit; Crew ditolak |
| `/manager/dashboard` | Manager shell; operasional harian outlet |
| `/owner/dashboard` | Owner Mitra shell; ringkasan keuangan, laporan read-only, dan kelola penugasan staf outlet |
| Sync status/queue | Status lokal POS/waste, retryable failure, dan needs review; detail route/UI masih perlu desain |

### Aturan redirect

1. Session belum pulih atau sedang dipulihkan: tampilkan loading; route terlindungi tidak dirender.
2. Tidak ada refresh token: `/auth/login`.
3. Refresh token invalid, revoked, atau reuse terdeteksi: hapus session lokal dan arahkan ke `/auth/login`.
4. Session pulih: ambil `/api/v1/auth/me`; redirect memakai `OutletMembership`, bukan global role.
5. Tidak ada membership aktif: `/access-pending`.
6. Satu membership: `ADMIN_PUSAT` → `/admin/catalog`, `OWNER_MITRA` / `OWNER` → `/owner/dashboard`, `MANAGER` → `/manager/dashboard`, `CREW` → `/crew`.
7. Beberapa membership: `/select-outlet`, termasuk jika semua membership memiliki role yang sama.
8. Setelah memilih satu membership, redirect hanya ke route yang sesuai dengan role membership tersebut.
9. “Semua Outlet” tidak ditawarkan oleh mobile sampai backend secara eksplisit mengizinkan agregasi dan mengembalikan scope tersebut.

Pilihan outlet hanya disimpan di memory konteks UI dan harus berasal dari membership `/me`. Backend tetap memvalidasi membership dan role pada setiap request; client state tidak menjadi authorization boundary. Logout mencoba revoke session server, lalu selalu menghapus access token memory dan refresh token SecureStore. Kegagalan koneksi logout ditampilkan setelah kembali ke login.

Route shells menggunakan design tokens sementara dari `DESIGN-SYSTEM.md`. Modul yang belum dibuat ditampilkan sebagai teks “Dalam Pengembangan”, bukan kontrol palsu.

Manajemen akun hanya tersedia dari menu Admin Pusat. Password awal dimasukkan pada form terlindungi, tidak disimpan lokal, dan dihapus dari state UI setelah form ditutup atau berhasil dibuat. Penonaktifan meminta konfirmasi dan backend mencabut session aktif.

### Session lifecycle and connection state

- Semua role auto-lock setelah 10 menit tidak ada interaksi. Screen terkunci tidak boleh menampilkan data privat/aksi; metode membuka kunci (login ulang, PIN, biometrik) masih menunggu keputusan.
- Server idle timeout 30 menit berlaku walaupun auto-lock UI sudah berjalan.
- Batas session target: Crew 1 active session dan 12 jam absolute lifetime; Manager/Owner masing-masing maksimal 2 active sessions dan session dipertahankan maksimal 15 menit setelah app ditinggalkan. Pesan ketika batas tercapai, definisi app abandonment, dan perilaku re-auth perlu kontrak final.
- Kebijakan session tersebut belum ditegakkan oleh backend saat ini; flow ini adalah target, bukan klaim implementasi.
- Status offline/online terlihat jelas. `queued`/`syncing`/`retryable failure`/`needs review` adalah status sinkronisasi lokal, bukan transaksi yang sudah dikonfirmasi server. `synced` hanya setelah acknowledgement server.
- Logout membersihkan session SecureStore dan data sensitif lokal sesuai kebijakan; antrean POS/waste yang belum sync tidak boleh dibuang diam-diam. Konfirmasi dan aturan pemisahan antrean per user belum ditetapkan.

## 2. Navigasi Crew — tablet Android

Menu utama yang disarankan:

1. POS
2. Stok
3. Permintaan Stok
4. Waste
5. Profil

### POS flow

```text
`/crew/pos`
  -> Load active catalog from backend
  -> Select Product
  -> Select Size/Variant
  -> Select Add-ons and quantities
  -> Add to Cart
  -> Review Cart and select Cash or QRIS
  -> Persist request and stable clientTransactionId to SQLite
  -> online: Submit to API -> show server result
  -> offline: queued -> retry unchanged payload when online
  -> Synced / Needs Review / Retryable Failure
```

Detail interaksi:
- Katalog menampilkan produk/varian/add-on aktif yang diberikan backend. Bila master data kosong, tampilkan empty state; jangan membuat produk contoh.
- Varian dan add-on mengikuti ketersediaan serta harga dari backend.
- Cart menampilkan nama item, varian, add-on, jumlah, harga, subtotal, dan total.
- Crew harus dapat mengubah kuantitas/menghapus item sebelum submit.
- Saat submit, tombol dinonaktifkan sampai hasil diterima.
- Sukses menampilkan ringkasan yang mengacu pada respons backend.
- Gagal menampilkan alasan dan mempertahankan input selama aman.
- Setiap logical transaction dibuat dengan `clientTransactionId` unik, dipersistenkan sebelum request, dan tetap sama untuk retry/restart. Backend mengembalikan order yang sama untuk replay identik dan menolak ID yang dipakai dengan payload berbeda.
- Jika network timeout terjadi, tampilkan hasil belum diketahui dan retry/query memakai ID yang sama; jangan membuat transaksi baru dengan ID baru.
- QRIS saat offline ditandai `PENDING_RECONCILIATION`. Tampilkan “menunggu rekonsiliasi / belum terverifikasi”; jangan tampilkan sukses pembayaran. Rekonsiliasi membutuhkan proses dan kewenangan yang kelak ditetapkan.
- Server memvalidasi ulang harga. Perbedaan harga saat offline masuk `needs review`; jangan mengganti nilai diam-diam jika order sudah disampaikan sebagai dibayar.
- Status order bisnis dibedakan dari status sync lokal.

### Stok flow

```text
Stock Overview
  -> View item balance + unit
  -> View signed movement history
  -> Manager: receive stock or make adjustment with mandatory reason
  -> Online check -> atomic backend balance + ledger write
  -> Refresh server stock/history
```

Crew and Manager may read stock; only Manager may receive or adjust stock. Adjustment decreases cannot make the balance negative. Transfer and stock adjustment require connectivity and are never queued locally; unknown write outcomes are retried with the same client transaction ID and payload.

### Permintaan stok internal flow

```text
/stock-requests
  -> Load active inventory items and requests for selected outlet
  -> Crew/Manager selects item(s), quantity, optional note
  -> Online check -> Submit stable clientTransactionId -> Server acknowledgement
  -> Manager sees outlet requests -> Approve / Reject with confirmation
  -> Refresh status from server; approval does not alter stock
```

Crew sees only requests they created. Manager sees requests in the selected authorized outlet and can process only pending requests. Approval is not receipt; actual stock receipt remains a separate stock-in operation. Physical inter-outlet transfers are deferred for the Rumbai pilot. Requests are online-only and do not enter SQLite.

### Waste flow

```text
Waste List / My Waste
  -> Add Waste
  -> Select Item or Enter Item Name
  -> Enter Quantity + Unit
  -> Select Category/Reason
  -> Add Note (optional)
  -> Review
  -> Submit
  -> Success State
```

Saat offline, waste disimpan sementara lokal dengan Expo SQLite, `clientTransactionId` stabil, dan status queue. Setelah sync, acknowledgement server ditampilkan. Catatan lokal bukan record server. Crew hanya melihat catatan sendiri; Manager membaca laporan outlet dan dapat membuat catatan. MVP tidak mengurangi stok dari waste, termasuk saat memilih item inventaris.

## 3. Navigasi Manager — mobile responsif

Menu utama yang disarankan:

1. Dashboard
2. Outlet
3. Keuangan
4. Stok
5. Waste
6. Profil

### Dashboard

- Ringkasan penjualan, jumlah transaksi, pengeluaran, stok/waste jika tersedia.
- Filter periode.
- Filter outlet atau Semua Outlet hanya jika backend mengizinkan.
- Daftar outlet dengan indikator ringkas bila API menyediakan agregasi.

### Keuangan harian

```text
Finance Daily
  -> Select Outlet
  -> Select Date
  -> View Sales Summary
  -> View Cash/QRIS Breakdown (if available)
  -> View Expense Summary
  -> Open Expenses
  -> Add / Correct / Cancel Expense (Manager only; confirmation for cancel)
  -> Save with stable client transaction ID
  -> Refresh expense list and audit trail after server acknowledgement
```

Penjualan bersumber dari POS. Manager tidak menginput omzet manual dan tidak bertindak sebagai approver atas transaksi Crew kecuali kebijakan baru disepakati.

### Expense flow

```text
/expenses
  -> Load backend categories (mark provisional categories)
  -> Manager enters category, amount, date, optional description
  -> Online check -> Server saves creator from session
  -> Manager may correct or cancel an active expense
  -> Backend atomically saves before/after audit; Owner can read, not mutate
```

Timeouts preserve the same operation ID/payload for retry. Cancellation does not delete the expense; the user confirms the action before submitting it. Expense summary/report endpoints are not implemented.

### Keuangan bulanan

```text
Finance Monthly
  -> Select Outlet / Authorized Aggregate
  -> Select Month + Year
  -> View Summary
  -> View Daily Breakdown
  -> View Expense Categories
```

Jangan menampilkan laba bersih jika formula keuangan belum disepakati. Gunakan label yang benar-benar dikembalikan API.

### Stok dan permintaan stok

```text
Stock Management
  -> Select Outlet
  -> Stock Overview
  -> Internal Requests List
  -> Request Detail
  -> Approve / Reject (if permitted)
  -> Record stock receipt separately
  -> Movement History
```

Tindakan persetujuan atau penerimaan harus meminta konfirmasi dan menampilkan hasil backend. Approval internal tidak memperbarui saldo; transfer fisik antar-outlet belum tersedia pada pilot. Jangan memperbarui stok di UI secara optimistis.

### Waste

- Filter berdasarkan outlet, tanggal, kategori, dan item bila tersedia.
- Lihat seluruh catatan dalam scope Manager.
- Manager dapat menambah catatan waste.
- Tidak ada alur approval waste pada MVP kecuali diminta.

## 4. Navigasi Owner — read-only

Menu utama:

1. Dashboard
2. Laporan
3. Profil

Flow:

```text
Owner Dashboard
  -> Select Authorized Outlet / Aggregate
  -> Select Period
  -> View Sales + Expense Summary
  -> Open Daily/Monthly Report
  -> Read-only Detail
```

Tidak ada create/edit/delete/approve. Hak akses tetap diperiksa oleh backend.

Owner dapat membuka `/expenses` untuk membaca daftar pengeluaran dan audit trail sesuai outlet membership, tanpa create/edit/cancel actions.

## 5. Daftar layar kandidat

| ID | Layar | Role | Prioritas |
|---|---|---|---|
| M-01 | Splash/Session resolver | Semua | P0 |
| M-02 | Login | Semua | P0 |
| M-03 | Pilih outlet aktif | Manager/Owner multi-outlet; Crew bila perlu | P0 |
| M-04 | Status sinkronisasi POS/waste | Crew/Manager sesuai data yang dibuat; actor/outlet scoped | P1 |
| C-01 | POS katalog | Crew | P1 |
| C-02 | Pilih varian/add-on | Crew | P1 |
| C-03 | Keranjang/checkout | Crew | P1 |
| C-04 | Hasil transaksi | Crew | P1 |
| C-05 | Stok outlet | Crew | P1 |
| C-06 | Permintaan stok internal | Crew/Manager | P1 |
| C-07 | Form waste | Crew | P1 |
| M-10 | Dashboard | Manager | P2 |
| M-11 | Daftar/detail outlet | Manager | P2 |
| M-12 | Laporan keuangan harian | Manager | P2 |
| M-13 | Pengeluaran: tambah/koreksi/batalkan dan audit | Manager | P2 |
| M-14 | Laporan keuangan bulanan | Manager | P2 |
| M-15 | Pengelolaan stok | Manager | P2 |
| M-16 | Detail/proses permintaan stok | Manager | P2 |
| M-17 | Daftar dan detail waste | Manager | P2 |
| O-01 | Dashboard Owner | Owner | P3 |
| O-02 | Laporan Owner | Owner | P3 |
| O-03 | Daftar/audit pengeluaran read-only | Owner | P2 |
| X-01 | Profil/logout | Semua | P0 |

Prioritas dapat disesuaikan berdasarkan waktu proyek dan hasil UAT.
