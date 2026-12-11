# Mobile ↔ Backend API Contract

Status: Authentication v1, account provisioning/status, POS catalog/order, inventory stock/ledger, waste, same-outlet stock requests, and audited expenses are implemented in Hono. Account management reuses `User.isActive` and `OutletMembership`; no schema or migration change was needed for this feature. POS/waste idempotency, server-side stock balance transactions, membership authorization, and SQLite outboxes are implemented in code. No production catalog/inventory values have been seeded. Newer session limits/lifetimes, full activity audit, and QRIS reconciliation remain incomplete.

## 1. Contract rules

1. Mobile uses HTTP JSON API served by Hono.
2. Backend validates every payload and checks session, role, outlet membership, and resource ownership.
3. Mobile must not send trusted `userId`, `role`, or `createdById` values as authority. Backend derives them from the authenticated session.
4. Use consistent response envelopes and error formats across endpoints.
5. Money values should use integer rupiah or decimal strings. Pick one representation and apply it consistently before implementing screens.
6. Date/time values use ISO 8601 with an explicitly agreed timezone policy.
7. Paginate long lists; do not assume every endpoint returns all records.
8. Idempotency is required or strongly recommended for order creation to reduce duplicate orders after network retries.
9. No client call accesses PostgreSQL or Prisma directly.

## 2. Response envelope

Authentication success:

```json
{
  "success": true,
  "data": {}
}
```

Authentication error:

```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Email atau password tidak valid."
  }
}
```

Jangan mengirim stack trace, error SQL/Prisma, hash password, token, atau secret kepada client.

## 3. Implemented authentication contract

Base path: `/api/v1/auth`. Semua body menggunakan JSON.

### Token and session rules

- Access token: JWT Bearer, TTL 900 detik. Mobile menyimpannya hanya di memory.
- Refresh token: opaque random token dengan entropy 256-bit; mobile menyimpannya menggunakan Expo SecureStore, bukan AsyncStorage.
- Nilai session/refresh expiry mengikuti role policy; refresh tidak boleh melewati absolute expiry Crew 12 jam. Batas Manager/Owner 15 menit setelah app ditinggalkan, idle timeout, dan revocation harus diperhitungkan backend.
- Refresh token selalu dirotasi dan hanya hash yang disimpan di backend.
- Batas active session target: Crew 1, Manager 2, Owner 2. Penanganan ketika batas penuh dan akun dengan role campuran belum ditentukan.
- Auto-lock aplikasi setelah 5 menit tidak aktif untuk semua role. Server idle timeout 30 menit sejak aktivitas terautentikasi terakhir.
- Crew memiliki absolute session lifetime 12 jam dan refresh tidak memperpanjangnya. Session Manager/Owner dipertahankan maksimal 15 menit setelah aplikasi ditinggalkan; definisi lifecycle, mekanisme deteksi server, dan perilaku login ulang masih perlu dikunci.
- Setiap refresh menerbitkan refresh token baru; token sebelumnya langsung tidak berlaku. Rotasi backend berjalan dalam transaksi database.
- Reuse/replay mencabut seluruh session perangkat terkait. Mobile melakukan single-flight refresh dan tidak menyimpan password.
- Refresh response tidak memuat profil; setelah login dan pemulihan sesi, mobile memanggil `/api/v1/auth/me`.

**Implementation gap:** backend auth saat ini masih menerapkan expiry absolut 30 hari dan belum menegakkan batas active session, auto-lock, idle timeout 30 menit, dan retention 15 menit setelah app ditinggalkan. Jangan menganggap kebijakan terbaru sudah aktif sampai implementasi dan pengujian selesai.

### Akun dan permission

- Crew, Manager, dan Owner masing-masing menggunakan akun pribadi; akun bersama/public registration tidak diperbolehkan.
- Pada MVP hanya `ADMIN_PUSAT` dapat membuat akun `OWNER_MITRA`, `MANAGER`, atau `CREW`; setiap akun baru ditetapkan ke satu outlet aktif. Admin Pusat memiliki akses global dan tidak dibuat melalui fitur ini.
- Authorization disiapkan berbasis permission/capability plus outlet membership, ditegakkan backend.
- Fitur mendatang boleh memberi Manager permission membuat/mengelola akun Crew hanya dalam outlet yang diotorisasi. Kemampuan tersebut tidak aktif pada MVP dan tidak memberi akses lintas outlet atau pengelolaan Manager/Owner/Admin.
- Admin Pusat dapat melihat seluruh akun dan mengaktifkan/menonaktifkan akun. Penonaktifan mencabut session aktif. Manager, Owner Mitra, dan Crew tidak dapat membuat akun.
- Hanya Admin Pusat yang dapat mereset password akun Owner Mitra, Manager, atau Crew. Password sementara dibuat backend, ditampilkan hanya pada response reset yang berhasil, di-hash Argon2id, dan mewajibkan perubahan password sebelum akses fitur aplikasi.
- Pengguna dapat mengubah password sendiri dari Profil dengan mengirim password lama dan baru. Perubahan mencabut session aktif lainnya.
- Invite dan reset melalui email/OTP tidak tersedia. Owner Mitra dapat menugaskan akun yang sudah ada ke outlet miliknya, tetapi tidak membuat akun baru.

### `POST /api/v1/auth/login`

Request:

```json
{
  "email": "crew@seroo.com",
  "password": "password_pengguna",
  "deviceName": "Seroo Kasir Tablet Rumbai"
}
```

`deviceName` opsional. Success `200` mengembalikan:

```json
{
  "success": true,
  "data": {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "refreshToken": "<opaque-token>",
    "refreshExpiresAt": "<ISO-8601 expiry according to role session policy>",
    "session": {
      "id": "session-id",
      "expiresAt": "2026-12-12T10:00:00.000Z"
    },
    "user": {
      "id": "user-id",
      "name": "Nama Pengguna",
      "email": "crew@seroo.com",
      "mustChangePassword": false,
      "memberships": [
        {
          "outletId": "outlet-id",
          "outletCode": "RMB",
          "outletName": "Outlet Rumbai",
          "role": "CREW"
        }
      ]
    }
  }
}
```

Nilai contoh hanya menjelaskan bentuk DTO dan bukan data runtime. Email tidak ditemukan dan password salah sama-sama menghasilkan `401 INVALID_CREDENTIALS`.

### `POST /api/v1/auth/refresh`

Request: `{ "refreshToken": "<opaque-token>" }`.

Success `200` mengembalikan access token baru, refresh token baru, `expiresIn: 900`, `tokenType: "Bearer"`, nilai absolut `refreshExpiresAt` yang tidak berubah, serta DTO session yang sama.

### `GET /api/v1/auth/me`

Header `Authorization: Bearer <accessToken>`. Success `200` mengembalikan `data.user` (`id`, `name`, `email`, `mustChangePassword`, `memberships`) dan `data.session` (`id`, `expiresAt`). Role berlaku per membership, bukan global.

### `POST /api/v1/auth/change-password`

Requires `Authorization: Bearer <accessToken>`. Request:

```json
{
  "currentPassword": "password-lama",
  "newPassword": "password-baru-minimal-12"
}
```

Password baru harus berbeda dari password lama dan terdiri dari 12–128 karakter. Success `200` mengembalikan `{ "passwordChanged": true }`; password/hash tidak dikembalikan. Endpoint ini dan `/auth/me` tetap dapat diakses ketika `mustChangePassword` aktif. Endpoint bisnis lain menolak akses sampai perubahan berhasil. Session lain dan refresh token-nya dicabut; session yang sedang digunakan tetap aktif.

### Logout

- `POST /api/v1/auth/logout`, body `{ "refreshToken": "<opaque-token>" }`: revoke session perangkat dan idempotently mengembalikan `{ "loggedOut": true }`.
- `POST /api/v1/auth/logout-all`, Bearer access token: revoke semua session aktif milik user dan mengembalikan `{ "loggedOut": true, "revokedSessions": 2 }`.

### Error codes

`VALIDATION_ERROR`, `INVALID_CREDENTIALS`, `INVALID_CURRENT_PASSWORD`, `PASSWORD_CHANGED`, `PASSWORD_CHANGE_REQUIRED`, `ACCOUNT_DISABLED`, `UNAUTHORIZED`, `ACCESS_TOKEN_EXPIRED`, `INVALID_REFRESH_TOKEN`, `REFRESH_TOKEN_REUSE_DETECTED`, `SESSION_REVOKED`, `FORBIDDEN`, `RATE_LIMITED`, `INTERNAL_SERVER_ERROR`.

Mobile menampilkan error validasi, jaringan/timeout, akses ditolak, rate limit, dan kegagalan server tanpa menampilkan credential atau header sensitif. Untuk `429`, tampilkan pesan server (yang dapat menyebut waktu tunggu) dan jangan mengulang request login otomatis sebelum nilai `Retry-After` terlewati.

### Authorization boundary

Membership dari backend membentuk UX dan navigasi mobile. Backend memeriksa user, role, dan membership outlet pada setiap endpoint bisnis; `activeOutletId`/`activeRole` di client bukan bukti otorisasi.
Implemented business slices include POS catalog/orders, stock balances/movements, waste create/list, internal stock requests, expense writes with audit, and daily/monthly reports. Physical transfers remain deferred for pilot.

## 4. Online-first dengan offline support terbatas

- Hanya POS dan waste boleh disimpan sementara lokal menggunakan Expo SQLite. Token, password, Authorization header, dan secret tidak boleh masuk ke SQLite atau sync queue.
- Mobile membuat `clientTransactionId` unik sekali untuk setiap logical POS/waste operation, menyimpan ID dan payload secara lokal sebelum memasukkan ke queue, dan menggunakan ID/payload sama untuk seluruh retry/restart.
- Backend menegakkan idempotency berdasarkan actor terautentikasi, outlet terverifikasi, jenis operasi, dan `clientTransactionId`. Replay ID + payload sama mengembalikan hasil server sebelumnya tanpa record baru; ID sama dengan payload berbeda mengembalikan `409 IDEMPOTENCY_KEY_REUSED`.
- Queue menampilkan state sinkronisasi terpisah dari business status. Usulan state: `queued`, `syncing`, `synced`, `retryable_failure`, `needs_review`. Hanya acknowledgement server yang berarti tersimpan di server.
- Retry transient memakai backoff terbatas. Validation, authorization, price conflict, dan idempotency conflict ditahan untuk tindakan/review; jangan auto-retry tanpa perubahan.
- Transfer dan penyesuaian stok online-only pada MVP. Mobile memblokir submit saat offline dan tidak menyimpannya sebagai queued work.
- Permintaan stok internal dan operasi Expense juga online-only; hanya POS/waste yang boleh memakai antrean lokal.
- QRIS yang direkam offline memakai business status `PENDING_RECONCILIATION`. UI menyatakannya belum diverifikasi/belum settlement dan tidak menampilkan state lunas. Proses, bukti, actor yang dapat merekonsiliasi, dan transisi status perlu kontrak tambahan.
- Backend mengambil harga otoritatif saat sync. Perubahan harga sejak input offline tidak boleh diam-diam mengubah transaksi yang sudah dicatat/dibayar; server perlu mengembalikan needs-review/conflict. Perilaku recovery masih terbuka.

### Target create payload (proposed)

Tambahkan ID client stabil pada payload POS dan waste:

```json
{
  "clientTransactionId": "client-generated-uuid"
}
```

Contoh ini hanya menunjukkan field tambahan wajib, bukan body lengkap POS/waste atau endpoint/schema yang telah diterapkan. Acknowledgement sync server harus dibedakan dari status bisnis dan pembayaran.

## 5. Business endpoint groups

### Authentication and profile

| Method | Path | Status / use |
|---|---|---|
| POST | `/api/v1/auth/login` | Implemented; session enforcement masih perlu mengikuti kebijakan baru |
| POST | `/api/v1/auth/refresh` | Implemented |
| GET | `/api/v1/auth/me` | Implemented |
| POST | `/api/v1/auth/logout` | Implemented |
| POST | `/api/v1/auth/logout-all` | Implemented |

### Account management (implemented)

Semua endpoint berikut memerlukan session aktif dan membership `ADMIN_PUSAT` yang diverifikasi server. Actor/role dari request client bukan bukti otorisasi.

| Method | Path | Perilaku |
|---|---|---|
| GET | `/api/v1/admin/accounts?page=1&pageSize=50` | Daftar akun berhalaman dengan nama, email, status, role, dan outlet |
| GET | `/api/v1/admin/outlets` | Daftar outlet aktif untuk penetapan akun; tiap baris menyertakan `membershipCount`; `?includeInactive=true` mengembalikan semua outlet (dipakai layar Manajemen Outlet) |
| POST | `/api/v1/admin/accounts` | Membuat Owner Mitra, Manager, atau Crew dengan satu membership outlet aktif |
| PATCH | `/api/v1/admin/accounts/:userId/status` | Mengubah status menggunakan `{ "isActive": boolean }` |
| POST | `/api/v1/admin/accounts/:userId/reset-password` | Reset password role Owner Mitra, Manager, atau Crew; mencabut semua session; mewajibkan perubahan password. Body `{ reason }` wajib (4–500 karakter) dan disimpan pada metadata audit `PASSWORD_RESET` |
| POST | `/api/v1/admin/outlets` | Membuat outlet baru (`code`, `name`, `address`); kode unik; tercatat `OUTLET_CREATED` |
| PATCH | `/api/v1/admin/outlets/:outletId` | Mengubah `name`, `address`, atau `isActive`; tercatat `OUTLET_UPDATED` / `OUTLET_DEACTIVATED` |
| GET | `/api/v1/admin/audit-logs?page=1&pageSize=50` | Audit log seluruh outlet untuk `ADMIN_PUSAT`, termasuk `action`, `resourceType`, dan `outletId` opsional |

Body pembuatan akun:

```json
{
  "name": "Nama Pengguna",
  "email": "user@seroo.id",
  "password": "password-awal-minimal-12",
  "role": "CREW",
  "outletId": "outlet-id"
}
```

Password 12–128 karakter di-hash dengan Argon2id dan tidak pernah dikembalikan dalam response. Hanya role `OWNER_MITRA`, `MANAGER`, dan `CREW` yang diterima; `ADMIN_PUSAT` tidak dapat dibuat dari endpoint ini. Penonaktifan `User.isActive` dan revokasi semua session aktif bersifat atomik. Reaktivasi tidak menghidupkan kembali session lama.

Reset password tidak menerima password dari client. Backend membuat password sementara dengan cryptographic random generator, menyimpan hanya hash Argon2id, mencabut seluruh session dan refresh token, lalu mengembalikan password sementara satu kali pada response sukses. Akun nonaktif tetap nonaktif. Reset dicatat pada audit log sebagai `ADMIN_RESET` tanpa password atau token.

Success `POST /api/v1/admin/accounts/:userId/reset-password` (`200`):

```json
{
  "success": true,
  "data": {
    "userId": "user-id",
    "temporaryPassword": "<one-time-password>",
    "mustChangePassword": true
  }
}
```

Jangan simpan password sementara ke state persisten atau log. Hapus dari tampilan lokal setelah dialog ditutup.

### Outlet

| Method | Proposed path | Use |
|---|---|---|
| GET | `/api/v1/outlets` | List outlets available to the current user |
| GET | `/api/v1/outlets/:outletId` | Outlet detail within authorized scope |

### POS

| Method | Proposed path | Use |
|---|---|---|
| GET | `/api/v1/outlets/:outletId/catalog` | Implemented; active products, variants, add-ons; Crew membership required |
| POST | `/api/v1/outlets/:outletId/orders` | Implemented; server-calculated, immutable, idempotent order (Cash, QRIS, Split) |
| GET | `/api/v1/outlets/:outletId/orders` | Implemented; list orders in authorized scope, filterable by `paymentStatus` |
| GET | `/api/v1/outlets/:outletId/orders/:orderId` | Implemented; Order detail beserta statusHistory |
| POST | `/api/v1/outlets/:outletId/orders/:orderId/verify-qris` | Implemented; Crew/Manager marks QRIS payment verified after checking merchant app. Body wajib `referenceNumber` (RRN 6-24 digit) |
| POST | `/api/v1/outlets/:outletId/orders/:orderId/cancel` | Implemented; Crew/Manager membatalkan pesanan (alasan wajib, audit statusHistory, penanganan waste/stok & refund pembayaran) |
| POST | `/api/v1/outlets/:outletId/orders/:orderId/items/:itemId/cancel` | Implemented; pembatalan per item untuk pesanan belum lunas (alasan min 5 karakter, total & pembayaran QRIS pending disesuaikan). Pesanan LUNAS wajib pembatalan penuh |

Order creation requires a stable UUID `clientTransactionId`, `recordedOffline`, `paymentMethod` (`CASH`, `QRIS`, or `SPLIT`), optional `payments` array (untuk split payment: `[{ paymentMethod, amount }]`), variant/add-on IDs, quantities, and the catalog price snapshots shown when the transaction was created. Unknown fields such as client total, role, or actor ID are rejected. Price snapshots are only compared for offline submissions; all totals and stored prices come from the backend catalog.

Order creation juga memotong stok bahan sesuai resep varian (Keputusan Pra-UAT 05): setiap pemotongan menulis `StockMovement` tipe `OUT` dengan `referenceCode` nomor pesanan. Bila stok bahan tidak cukup, order ditolak `409 INSUFFICIENT_STOCK` dan tidak ada order maupun mutasi yang tersimpan.

**Aturan Pembatalan Pesanan (Order Cancellation):**
- Transaksi yang sudah tercatat **tidak pernah dihapus fisik dari database**, melainkan diperbarui statusnya menjadi `CANCELLED` dan diaudit secara append-only.
- **Alasan Pembatalan (`reason`)**: Wajib diisi (string minimal 5 karakter).
- **Riwayat Perubahan Status (`statusHistory`)**: Perubahan dari `COMPLETED` ke `CANCELLED` dicatat di entri tabel `OrderStatusHistory` bersama timestamp, aktor pembatal, dan alasan.
- **Penanganan Pembayaran**: Status pembayaran pada transaksi dan rincian `OrderPayment` diperbarui menjadi `REFUNDED`. Pesanan batal otomatis tidak dihitung dalam omzet penjualan harian atau rekap kas sales.
- **Penanganan Waste vs Stok**:
  - `recordWaste: true` (default, minuman sudah dibuat dan akhirnya terbuang): Bahan baku yang sudah terpakai tidak dikembalikan ke stok fisik, melainkan sistem mencatat riwayat resmi ke tabel `WasteRecord` dengan kategori `PRODUK_BATAL` untuk audit operasional.
  - `recordWaste: false` (minuman belum sempat dibuat): Bahan baku yang sempat terpotong oleh auto stock deduction dikembalikan ke `OutletStock` dan dicatat mutasi buku besar `StockMovement` tipe `IN`.
- **Integritas Closing**: Pesanan pada tanggal/periode yang sudah berstatus `CLOSED` tidak dapat dibatalkan secara langsung (`400 PERIOD_CLOSED`). Manager harus me-reopen closing terlebih dahulu untuk koreksi audit.
- **Pembatalan Ganda**: Pesanan yang sudah berstatus `CANCELLED` ditolak jika dibatalkan ulang (`400 ORDER_ALREADY_CANCELLED`).

**Aturan Verifikasi QRIS:**
- Transaksi yang menggunakan QRIS (baik murni maupun split) **tidak dianggap lunas hanya karena nominal QRIS diinput**.
- Pembayaran QRIS yang baru dibuat berstatus `PENDING_RECONCILIATION`.
- Crew memeriksa mutasi/pembayaran melalui aplikasi merchant resmi di perangkat kasir.
- Setelah dipastikan masuk, Crew menandai verifikasi via `POST /api/v1/outlets/:outletId/orders/:orderId/verify-qris`.
- Body wajib menyertakan `referenceNumber` (RRN dari struk/mutasi, 6-24 digit). Tanpa RRN, server menolak `400 VALIDATION_ERROR`.
- Sistem menyimpan `referenceNumber`, `verifiedAt` (waktu verifikasi), dan `verifiedById` (pengguna kasir yang memverifikasi), lalu memperbarui status transaksi menjadi `LUNAS`.
- Transaksi QRIS yang belum diverifikasi muncul di `unfinishedTransactions` saat closing preview Manager.
- Tidak ada integrasi payment gateway otomatis untuk MVP.

The server stores product name, variant name, variant unit price, add-on name/unit price, quantities, and totals as order snapshots. Same outlet + authenticated Crew + client ID + payload replays the original response; a changed payload with that ID returns `409 IDEMPOTENCY_KEY_REUSED`. An offline price mismatch returns `409 PRICE_CHANGED` and is not silently repriced.

Offline QRIS synced to the server is marked `PENDING_RECONCILIATION`; it is not verified or settled. The mobile outbox persists transaction ID and unchanged request payload before sending, scopes rows by user and outlet, and retries transient failures with bounded exponential delay. Queue state is separate from server/business payment state.

### Waste

| Method | Implemented path | Use |
|---|---|---|
| GET | `/api/v1/outlets/:outletId/waste` | Crew reads own records; Manager reads outlet records |
| POST | `/api/v1/outlets/:outletId/waste` | Crew/Manager creates idempotent waste record |

Create accepts a stable `clientTransactionId`, optional `inventoryItemId`, item name, category, positive decimal quantity, unit, optional description, and ISO-8601 `wasteDate`. When an active inventory item is selected, backend snapshots its name/unit. MVP waste does not decrement stock, including when linked to an inventory item; there is no review/approval status. Offline waste is stored in Expo SQLite before sync and remains local until the server confirms.

### Finance and expenses

| Method | Implemented path | Use |
|---|---|---|
| GET | `/api/v1/outlets/:outletId/expenses` | Manager/Owner list up to 100 expenses in membership scope |
| POST | `/api/v1/outlets/:outletId/expenses` | Manager creates an idempotent expense |
| PATCH | `/api/v1/outlets/:outletId/expenses/:expenseId` | Manager corrects an active expense; before/after audit is atomic |
| POST | `/api/v1/outlets/:outletId/expenses/:expenseId/cancel` | Manager cancels without deleting; cancellation audit is atomic |
| GET | `/api/v1/outlets/:outletId/expenses/:expenseId/audit` | Manager/Owner reads up to 100 audit entries in membership scope |
| GET | `/api/v1/expense-categories` | Any authenticated role reads categories and provisional status |
| GET | `/api/v1/outlets/:outletId/finance/daily?date=YYYY-MM-DD` | Proposed; daily summary is not implemented |
| GET | `/api/v1/outlets/:outletId/finance/monthly?month=MM&year=YYYY` | Proposed; monthly summary is not implemented |

Expense create uses a positive decimal-string `amount`, `categoryId`, ISO-8601 `expenseDate`, optional `description`, and a stable UUID `clientTransactionId`. Corrections require a new stable client ID and at least one changed field (`categoryId`, `amount`, `expenseDate`, or `description`); optional `reason` is captured in audit. Cancellation also requires a new stable client ID and accepts an optional reason. Same actor/outlet/operation ID + same payload replays; changed payload conflicts. A correction/cancellation preserves the Expense and atomically appends actor, server timestamp, before/after snapshots, reason, and payload hash. Owner reads only; Crew cannot read or write expenses. Category status `PROVISIONAL` must be shown as temporary, not as an approved business category.

Expense writes are online-only. On timeout, keep the exact payload and client ID for retry. Do not retry an uncertain write with a newly generated ID.

### Inventory and stock requests

| Method | Proposed path | Use |
|---|---|---|
| GET | `/api/v1/outlets/:outletId/stocks` | Implemented; Crew/Manager/Owner read membership-scoped balances |
| GET | `/api/v1/outlets/:outletId/stock-movements` | Implemented; read membership-scoped signed-delta history |
| POST | `/api/v1/outlets/:outletId/stock-movements` | Implemented; Manager receipt/adjustment, online only |
| GET | `/api/v1/outlets/:outletId/stock-requests` | Implemented; Crew own requests, Manager outlet requests |
| POST | `/api/v1/outlets/:outletId/stock-requests` | Implemented; Crew/Manager create same-outlet request idempotently |
| PATCH | `/api/v1/outlets/:outletId/stock-requests/:requestId` | Implemented; Manager approve/reject pending request |

### Recipe Management & Auto Stock Deduction

| Method | Implemented path | Use |
|---|---|---|
| GET | `/api/v1/recipes` | Authenticated users read all recipes; filterable by `productId` / `productVariantId` |
| GET | `/api/v1/recipes/variants/:variantId` | Read full recipe for a specific drink variant / size |
| PUT | `/api/v1/recipes/variants/:variantId` | Admin Pusat (Brand Owner) replaces recipe items for a drink variant |
| POST | `/api/v1/recipes` | Admin Pusat creates or updates a single recipe item |
| DELETE | `/api/v1/recipes/:id` | Admin Pusat deletes a recipe item |

**Spesifikasi Data Resep:**
- **Produk**: `product.name` (e.g. Teh Tarik)
- **Ukuran**: `variant.name` (e.g. Medium, Large)
- **Bahan Baku**: `inventoryItem.name` (e.g. Bubuk Teh, Susu Evaporasi, Gula Pasir)
- **Jumlah Pemakaian**: `quantity` (e.g. 15.000, 50.000)
- **Satuan Bahan**: `unit` (e.g. gram, ml)

**Aturan Auto Stock Deduction:**
- Setiap transaksi POS yang berhasil (`POST /api/v1/outlets/:outletId/orders`) secara otomatis menghitung pemakaian bahan berdasarkan resep minuman yang dipesan.
- Bahan yang sama pada beberapa item pesanan diakumulasikan.
- Stok outlet (`OutletStock`) dipotong (`decrement`) secara atomik dalam transaksi database yang sama dengan pembuatan order.
- Dicatat entri buku besar `StockMovement` dengan tipe `OUT`, referensi nomor transaksi, dan kuantitas pemakaian bahan.
- Jika transaksi dibatalkan atau terjadi conflict idempotency, pemotongan stok ikut di-rollback secara atomik.

Internal stock request creation uses `{ "clientTransactionId": "<uuid>", "items": [{ "inventoryItemId": "<id>", "quantity": "5.000" }], "note": "optional" }`. Quantities are positive decimal strings (maximum three fractional digits). Crew sees only own requests; Manager sees and processes requests within the active outlet. Approval does not receive stock or update `OutletStock`/`StockMovement`; actual receipt is a separate stock-in action. Physical inter-outlet transfers are deferred for the Rumbai pilot. Requests are online-only and never enter the SQLite queue.

### Dashboard & Reports

| Method | Proposed path | Use |
|---|---|---|
| GET | `/api/v1/outlets/:outletId/reports/daily?date=YYYY-MM-DD` | Implemented; daily sales, payment breakdown, products, expenses, and summary in Asia/Jakarta timezone |
| GET | `/api/v1/outlets/:outletId/reports/monthly?month=YYYY-MM` | Implemented; monthly sales, daily breakdown, products, expenses, and summary in Asia/Jakarta timezone |
| GET | `/api/v1/outlets/:outletId/closings/preview?type=DAILY|MONTHLY&periodKey=...` | Implemented; preview report summary & list unfinished transactions before closing |
| GET | `/api/v1/outlets/:outletId/closings` | Implemented; list closing history, previous versions, and audit trail |
| POST | `/api/v1/outlets/:outletId/closings` | Implemented; Manager daily/monthly closing or re-closing |
| POST | `/api/v1/outlets/:outletId/closings/reopen` | Implemented; Manager reopen closing with mandatory reason (audit logged) |
| PATCH | `/api/v1/outlets/:outletId/closings/:closingId/cash-difference` | Implemented; Manager memperbarui status investigasi selisih kas (BELUM_DIPERIKSA, SEDANG_DIPERIKSA, SUDAH_DIKETAHUI, BELUM_TERSELESAIKAN) + catatan, tercatat di audit log |
| GET | `/api/v1/outlets/:outletId/reports/export/pdf?type=DAILY\|MONTHLY&periodKey=...` | Implemented; PDF 1.4 hasil generator server (tanpa dependency) |
| GET | `/api/v1/outlets/:outletId/reports/export/xlsx?type=DAILY\|MONTHLY&periodKey=...` | Implemented; SpreadsheetML 2003 yang dibuka Excel (.xls) |

Pemasukan laporan wajib berasal langsung dari transaksi POS yang selesai (`Order` status `COMPLETED`), bukan input manual kedua kalinya. Batas tanggal laporan harian dan bulanan menggunakan timezone `Asia/Jakarta` (WIB, UTC+7). Hanya Manager dan Owner yang memiliki akses ke laporan outlet yang diotorisasi. Mutasi closing dan reopen hanya diizinkan untuk Manager. Reopen merupakan mekanisme koreksi resmi; riwayat closing sebelumnya tidak dihapus, melainkan diarsipkan ke tabel history dan dicatat di audit log.

### Notifications

| Method | Proposed path | Use |
|---|---|---|
| GET | `/api/v1/outlets/:outletId/notifications` | Implemented; derived, read-only operational notifications scoped to the active outlet and role |

Aturan Utama:
- Notifikasi diturunkan dari data operasional yang ada, bukan tabel notifikasi tersimpan: stok habis/menipis (`OutletStock`), laporan kehilangan `PENDING`, waste 24 jam terakhir, dan order QRIS `PENDING_RECONCILIATION`.
- Crew hanya menerima QRIS pending yang dibuatnya sendiri; Manager/Owner menerima keempat kategori. `unreadCount` = notifikasi berseverity CRITICAL/WARNING.
- Read-only: tidak ada status dibaca per pengguna; badge menghitung kondisi aktif saat ini.

## 6. Data fields mobile will need

### Current user / memberships

- user identifier
- display name
- active status
- memberships: outlet identifier, outlet display name/code, role and permissions (if permission model is used)
- session status/expiry suitable for the role-specific policy and audited activity; exact fields require final session API contract

### Product catalog

- product identifier, name, category, image if available, active flag
- variant identifier, label (for example Medium/Large), current price, availability
- add-on identifier, name, price, availability

### Order
- `clientTransactionId` unique and stable across retries/restarts
- order identifier and display number
- outlet identifier
- status
- payment method
- item snapshots (product name, variant name, add-on name, quantity, price)
- subtotal and total returned by backend
- created/completed timestamps
- sync acknowledgement status separate from business/payment status
- offline QRIS starts as `PENDING_RECONCILIATION`, never as verified settlement

### Waste sync
- `clientTransactionId` unique and stable across retries/restarts
- local queue status separate from server record status
- server acknowledgement identifier and timestamp

### Finance summary & Reports (Implemented)

Base paths:
- `GET /api/v1/outlets/:outletId/reports/daily?date=YYYY-MM-DD`
- `GET /api/v1/outlets/:outletId/reports/monthly?month=YYYY-MM`
- `GET /api/v1/outlets/:outletId/reports/export/csv?type=daily|monthly&date=...|month=...`
- `GET /api/v1/outlets/:outletId/reports/export/html?type=daily|monthly&date=...|month=...`

Aturan Utama:
- Timezone penanggalan: `Asia/Jakarta` (WIB, UTC+7).
- Pemasukan murni berasal dari transaksi POS yang berstatus COMPLETED, bukan dari input manual kedua kalinya.
- Akses: Manager dan Owner. Crew dilarang (HTTP 403).
- Format ekspor CSV menggunakan UTF-8 BOM (`\uFEFF`) agar langsung terbaca rapi di Microsoft Excel.
- Format ekspor HTML memuat print CSS khusus (`@media print`) dan badge status closing resmi.

### Closing & Reopen Operasional (Implemented)

Base paths:
- `GET /api/v1/outlets/:outletId/closings/preview?closingType=DAILY|MONTHLY&periodKey=...`
- `POST /api/v1/outlets/:outletId/closings`
- `POST /api/v1/outlets/:outletId/closings/reopen`
- `GET /api/v1/outlets/:outletId/closings`
- `POST /api/v1/outlets/:outletId/cash-openings`
- `GET /api/v1/outlets/:outletId/cash-openings/:periodKey`

Aturan Utama:
- **Cash Opening (Kas Awal)**: Diinput oleh Manager sebelum/saat shift dimulai via `POST /api/v1/outlets/:outletId/cash-openings` (`periodKey: YYYY-MM-DD`, `openingCash: Decimal`, `notes?: string`). Idempotent (upsert).
- **Cash Reconciliation (Rekonsiliasi Kas Closing Harian)**:
  - Preview closing harian menyertakan `cashReconciliationPreview` yang menghitung:
    - `openingCash` (dari saldo kas awal hari tersebut, atau 0.00 jika belum diinput).
    - `cashSales` (total penjualan tunai dari order status COMPLETED).
    - `cashExpenses` (total pengeluaran kas aktif hari tersebut).
    - `expectedCash = openingCash + cashSales - cashExpenses`.
  - Saat closing harian (`closingType: DAILY`), Manager dapat menginput `actualCash` (jumlah fisik uang tunai di laci/kasir).
  - Sistem menghitung otomatis: `cashDifference = actualCash - expectedCash`.
  - Jika terdapat selisih (`cashDifference != 0`), field `differenceReason` **wajib** diisi (HTTP 400 jika kosong).
  - Data rekonsiliasi kas dicatat di record closing dan snapshot riwayat (`ClosingRecord.summarySnapshot.cashReconciliation`).
- Manager melihat ringkasan keuangan dan daftar transaksi yang belum selesai (misalnya QRIS offline gantung) sebelum closing.
- Reopen wajib menyertakan alasan (`reason` minimal 5 karakter).
- Perubahan setelah reopen tidak menghapus data historis; sistem membuat versi baru (`version: 2`) dan menyimpan snapshot closing sebelumnya di tabel `ClosingHistory`.
- Setiap aksi closing dan reopen mencatat jejak audit perorangan (`ClosingAudit`).

### Dashboard Manager & Owner Mitra (Implemented)

Base path: `GET /api/v1/outlets/:outletId/dashboard`

Aturan Utama:
- Manager: melihat ringkasan omzet, pengeluaran, peringatan stok menipis, waste, status closing hari ini, dan aktivitas terbaru.
- Owner Mitra: mode monitoring read-only pada data keuangan outlet yang diizinkan, tanpa tombol create/edit/delete/approve keuangan. Crew ditolak (HTTP 403).

### Manajemen Katalog & Harga Brand — Admin Pusat (Implemented)

Base paths:
- `GET /api/v1/admin/catalog/products?outletId=...`: Daftar produk, varian, dan add-on. Admin Pusat melihat semua produk. Owner Mitra wajib mengirim `outletId` (outlet miliknya) dan hanya menerima produk pusat (`outletId` null) + produk outlet itu.
- `POST /api/v1/admin/catalog/products`: Tambah produk baru beserta varian ukuran dan harga awal. Owner Mitra wajib mengirim `outletId` outlet miliknya sehingga produk tersimpan sebagai menu khusus outlet tersebut; Admin Pusat membuat produk global (`outletId` null). Backend juga membuat baris `OutletProductAvailability` (tersedia) untuk outlet terkait (produk global: semua outlet aktif), karena POS Crew hanya menampilkan produk yang punya baris ketersediaan di outlet tersebut.
- `PATCH /api/v1/admin/catalog/products/:id`: Ubah data produk (nama, deskripsi, kategori, gambar, status aktif). Owner Mitra wajib mengirim `outletId` dan hanya boleh mengubah produk outletnya sendiri.
- `PATCH /api/v1/admin/catalog/variants/:id`: Ubah harga resmi varian. Owner Mitra wajib mengirim `outletId` dan hanya boleh mengubah varian produk outletnya sendiri.
- `POST /api/v1/admin/catalog/add-ons`: Tambah topping / add-on baru.
- `PATCH /api/v1/admin/catalog/add-ons/:id`: Ubah harga topping / add-on.

Aturan Utama:
- Hak akses: HANYA Admin Pusat / Brand Owner (`ADMIN_PUSAT`).
- Owner Mitra, Manager, dan Crew DITOLAK (HTTP 403).
- Harga yang diatur di endpoint ini otomatis menjadi acuan transaksi POS di seluruh outlet mitra.

### Manajemen Akses Staf Outlet — Owner Mitra (Implemented)

Base paths:
- `GET /api/v1/outlets/:outletId/members`: Melihat daftar staf (Crew dan Manager) di outlet.
- `POST /api/v1/outlets/:outletId/members`: Menugaskan staf baru dengan role `CREW` atau `MANAGER`.
- `DELETE /api/v1/outlets/:outletId/members/:userId`: Mencabut akses staf dari outlet.

Aturan Utama:
- Hak akses: Owner Mitra (`OWNER_MITRA` / `OWNER`) pada outlet miliknya, dan Admin Pusat (`ADMIN_PUSAT`).
- Owner Mitra HANYA dapat menugaskan role `CREW` atau `MANAGER` (tidak dapat melakukan privilege escalation ke `ADMIN_PUSAT` atau `OWNER_MITRA`).
- Owner Mitra tidak dapat mencabut akses sesama Owner atau Admin Pusat.
- Manager dan Crew DITOLAK (HTTP 403).

### Inventory

- inventory item identifier, name, unit
- available quantity, if backend defines availability
- updated timestamp
- movement type, quantity, timestamp, note/reference
- stock changes use signed quantity deltas; adjustment decrease cannot make the balance negative
- receipt/adjustment writes balance and ledger atomically; retries use same client ID/payload

## 7. Error/status handling expected by mobile

| HTTP | Client response |
|---|---|
| 400 / 422 | Show field/form validation errors |
| 401 | Clear invalid session and return to login |
| 403 | Show access denied; don't retry another outlet automatically |
| 404 | Show not found/unavailable state |
| 409 | Explain conflict (for example item stock/status changed) and refresh relevant data |
| 429 | Respect retry guidance; avoid rapid repeated requests |
| 5xx | Show server error and safe retry option |
| Network/timeout | Preserve user input where safe; don't assume a write failed or succeeded without checking status |

For queued POS/waste operations, resend only with the same `clientTransactionId` and unchanged payload. A network timeout is an unknown outcome, not proof the server did not commit. `409 IDEMPOTENCY_KEY_REUSED` or a price conflict enters needs-review rather than automatic retry. Offline stock request, transfer, stock adjustment, and expense writes remain blocked; uncertain expense/request writes retain their stable ID and payload for retry.

## 8. Product price scope (pending confirmation)

Global product prices across all outlets are a temporary assumption only; Seroo has not confirmed this as a final business rule. Do not treat it as approved or make schema/API decisions that block future outlet-specific prices. Confirm price ownership, effective date/history, and offline price conflict behavior before implementation.

## 9. Configuration

Example only:

```env
EXPO_PUBLIC_API_URL=https://api.example.invalid
```

For local development, use a reachable LAN address and HTTP only in a development build. Production builds require HTTPS. The example host is illustrative. Never place passwords, API keys, database credentials, or private signing secrets in `EXPO_PUBLIC_*` variables; public Expo variables are bundled into the application.

## 10. Serah terima shift (implemented, previously undocumented)

Sumber kode: `backend/src/shift-handover/routes.js`, di-mount di `/api/v1/outlets`. Model data memakai **outlet** sebagai tujuan serah terima: `currentOutlet` dan `nextOutlet` adalah id outlet (bukan id shift atau penerima). Detail shift, penerima, dan checklist dikirim sebagai teks bebas.

| Endpoint | Akses | Body / query | Catatan |
|---|---|---|---|
| `GET /outlets/:outletId/requests` | Anggota outlet (CREW/MANAGER/OWNER/OWNER_MITRA) | `status?` (`PENDING`/`ACCEPTED`/`REJECTED`/`CONFIRMED`) | Daftar serah terima outlet, urut `handoverAt` menurun. Mengembalikan `crewName`, `summary`, `cashHandover`, `checklistAgenda`, `checklistService`, `notes`, `handoverAt`, `acceptedAt`, `rejectedAt` |
| `GET /outlets/:outletId/requests/:handoverId` | Anggota outlet | - | Detail satu serah terima |
| `POST /outlets/:outletId/request` | Anggota outlet | `currentOutlet`, `nextOutlet` (wajib, ≤64), `crewUserId?`, `crewName?`, `handoverAt?` (ISO), `summary?`, `cashHandover?` (≤200), `checklistAgenda?`, `checklistService?`, `notes?` (≤500) | Bila sudah ada serah terima `PENDING`/`ACCEPTED` untuk `nextOutlet` yang sama, server mengembalikan record yang ada (200) alih-alih membuat duplikat |
| `PATCH /outlets/:outletId/requests/:handoverId` | MANAGER/OWNER/OWNER_MITRA | `status` (`ACCEPTED`/`REJECTED`), `notes?` (≤500) | Status `CONFIRMED` sudah disahkan tidak dapat diubah (400). `REJECTED` menyimpan alasan dan menambahkan catatan ke `notes` |

Mobile memakai `mobile/src/api/handover.js` dan layar `mobile/app/handover.js`. Form Crew wajib mengisi `summary`; penolakan Manager wajib mengisi catatan (validasi UI; backend hanya membatasi panjang).

## 11. Resep produk (AKTIF)

`backend/src/recipes/routes.js` + `service.js` memakai `prisma.recipeItem`; model ini ditambahkan dan migration-nya sudah diterapkan.

- `backend/prisma/schema.prisma`: `model RecipeItem` (`quantity Decimal(12,3)`, unique `[productVariantId, inventoryItemId]`, cascade ke `ProductVariant`, restrict ke `InventoryItem`) + back-relation `recipeItems`.
- `backend/prisma/migrations/20261206090000_recipe_items/migration.sql`: additive (`CREATE TABLE` + unique index + 2 FK). Sudah dijalankan dengan `prisma migrate deploy` pada database dev lokal.
- `backend/src/app.js`: route di-mount **bila** `prisma.recipeItem` tersedia (aman untuk clone baru sebelum `generate`), `RecipeError` ada di `app.onError`. Verifikasi: `GET /api/v1/recipes/ingredients` → `401` (ter-mount, butuh token), bukan `404`.
- Mobile: `src/recipes/api.js` + layar `app/admin/recipes.js` + `tests/recipes.test.js`.

Endpoint: `GET /recipes/ingredients`, `GET /recipes/variants/:variantId`, `PUT /recipes/variants/:variantId` (ADMIN_PUSAT, mengganti seluruh komposisi), `POST /recipes`, `DELETE /recipes/:id`. Aturan tulis: item duplikat ditolak, `quantity` > 0, bahan harus aktif.





## 12. Master bahan baku (baru)

Sumber kode: `backend/src/inventory/adminItemRoutes.js`, di-mount di `/api/v1/inventory-items`. Bahan baku bersifat **global** (tidak per outlet) dan dipakai stok, resep, waste, serta laporan kehilangan.

| Endpoint | Akses | Body | Catatan |
|---|---|---|---|
| `GET /inventory-items` | semua role terautentikasi | - | Semua item termasuk nonaktif: `{ id, name, unit, isActive, createdAt }` |
| `POST /inventory-items` | ADMIN_PUSAT | `{ name (2–120), unit (1–24) }` | Menolak `409 DUPLICATE_ITEM` bila sudah ada item aktif dengan nama sama (case-insensitive). Menulis audit `INVENTORY_ITEM_CREATED` |
| `PATCH /inventory-items/:itemId` | ADMIN_PUSAT | `{ name?, unit?, isActive? }` | Minimal satu field. Menulis audit `INVENTORY_ITEM_UPDATED` |
| `DELETE /inventory-items/:itemId` | ADMIN_PUSAT | - | Hapus permanen. Menolak `409 ITEM_IN_USE` bila item sudah dipakai stok outlet, mutasi stok, permintaan stok, permintaan stok outlet, catatan waste, laporan kehilangan, atau resep produk (pesan menyebut pemakaiannya). Menulis audit `INVENTORY_ITEM_DELETED` |

Validasi murni ada di `backend/src/inventory/itemValidation.js` (diuji `backend/tests/inventory-item-validation.test.js`). Mobile memakai `mobile/src/api/inventory.js` (`listItems`, `createItem`, `updateItem`) dan layar `mobile/app/admin/ingredients.js`.

## 13. Status pembayaran order: belum diterima (baru)

Sumber kode: `backend/src/pos/routes.js` + `backend/src/pos/paymentState.js`. Enum `PaymentStatus` sudah punya `BELUM_LUNAS`, jadi tidak ada migration.

`POST /api/v1/outlets/:outletId/orders/:orderId/payment-unconfirmed` — Crew/Manager outlet:

- Body: `{ notes?: string (≤500) }`, strict.
- Transisi hanya dari `PENDING_RECONCILIATION`; order `LUNAS` → `400 PAYMENT_ALREADY_VERIFIED`, order `CANCELLED` → `409 ORDER_CANCELLED`, status lain → `409 PAYMENT_STATE_CONFLICT`.
- Dalam satu transaksi + financial lock: order → `BELUM_LUNAS`, seluruh baris `OrderPayment` QRIS yang `PENDING_RECONCILIATION` → `BELUM_LUNAS` (catatan ditambahkan, bukan mengganti), audit `PAYMENT_MARKED_NOT_RECEIVED`.
- Diblokir bila closing harian/bulanan periode transaksi `CLOSED` → `400 PERIOD_CLOSED`.
- Efek: transaksi keluar dari antrean verifikasi QRIS Crew dan tidak lagi dihitung lunas pada rekap.
- Aturan status (untuk diuji tanpa DB) ada di `resolvePaymentNotReceived`, diuji `backend/tests/pos-payment-state.test.js`. Mobile memakai `createOrdersApi(...).markPaymentNotReceived` di `mobile/app/crew/qris-verify.js`.

**Verifikasi ulang dari `BELUM_LUNAS`.** `POST /orders/:orderId/verify-qris` sekarang menerima order berstatus `BELUM_LUNAS` (dan baris QRIS `BELUM_LUNAS`) sehingga Crew bisa mengembalikan transaksi ke `LUNAS` bila bukti bayar ditemukan. Aturannya dipusatkan di `resolveQrisVerification` (`backend/src/pos/paymentState.js`), dipakai sebagai validasi sebelum lock dan di dalam transaksi, dan diuji untuk jalur pending, belum-lunas, lunas, non-QRIS, serta baris campuran yang tidak konsisten.

## 14. Contract acceptance checklist

Before implementing an API-connected mobile feature, confirm:

- Actual path and HTTP method.
- Authentication requirement.
- Required role and outlet scope.
- Request body and validation rules.
- Success response schema.
- Error response schema.
- Pagination/filter behavior.
- Idempotency/retry behavior for writes.
- Date and money representation.

If any item is unknown, stop at a clearly labeled UI prototype or request backend contract clarification. Do not invent a production integration.
