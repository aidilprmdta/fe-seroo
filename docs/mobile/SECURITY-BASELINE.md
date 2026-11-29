# Security Baseline — Seroo Mobile

Dokumen ini menetapkan kontrol keamanan minimum untuk aplikasi React Native + Expo. Ini bukan sertifikasi keamanan atau pengganti audit backend, penetration test, maupun review konfigurasi produksi.

## 1. Aset yang harus dilindungi

- Kredensial login, access token, refresh token, dan session.
- Data penjualan, nominal transaksi, laporan keuangan, dan pengeluaran.
- Data stok, permintaan/transfer stok, dan waste.
- Identitas pengguna, role, dan keanggotaan outlet.
- Konfigurasi API dan data operasional outlet.

## 2. Trust boundaries

1. Mobile client adalah lingkungan yang tidak tepercaya. Pengguna dapat memodifikasi aplikasi, request, parameter outlet, dan local state.
2. Backend Hono adalah enforcement point untuk autentikasi, authorization, validasi input, dan aturan bisnis.
3. PostgreSQL hanya diakses backend. Mobile tidak boleh menerima kredensial database atau mengakses Prisma.
4. `EXPO_PUBLIC_*` adalah konfigurasi yang dapat diekspos ke bundle. Jangan menaruh secret di dalamnya.

## 3. Kontrol wajib di mobile

### Authentication/session

- Ikuti mekanisme token/session yang benar-benar disediakan backend; jangan mengarang refresh flow.
- Simpan token sensitif menggunakan secure storage yang sesuai platform (misalnya Expo SecureStore setelah package dan perilakunya diverifikasi). Jangan simpan token di AsyncStorage atau plain text.
- Jangan menyimpan password setelah login.
- Password sementara hasil reset hanya ditampilkan pada response sukses satu kali, tidak disimpan lokal, dan wajib diganti sebelum dashboard diakses.
- Perubahan password sendiri harus memvalidasi password lama; password baru hanya dikirim melalui API dan tidak dicatat/log.
- Logout harus menghapus kredensial/session lokal dan mengembalikan app ke auth flow.
- Tangani token expired/401 secara konsisten; hindari loop refresh tanpa batas.
- Jangan log token, password, response sensitif, atau header Authorization.
- Gunakan akun pribadi; akun bersama/public registration tidak diperbolehkan. Pada MVP hanya Administrator yang membuat akun.
- Session policy yang sudah diimplementasikan: Crew maksimal 1 active session, Manager/Owner maksimal 2, Crew absolute 12 jam, server idle timeout 30 menit, dan refresh token rotation/hash-at-rest. Auto-lock UI 10 menit juga tersedia. Retensi Manager/Owner maksimal 15 menit setelah app ditinggalkan masih membutuhkan sinyal lifecycle/heartbeat dan keputusan kontrak server.

### Authorization and outlet isolation

- UI role-based hanya untuk UX; backend wajib memeriksa permission setiap request.
- Jangan percaya `role`, `userId`, `createdById`, atau outlet scope yang dikirim client sebagai bukti otorisasi.
- Gunakan outlet membership/scope dari sesi dan keputusan backend.
- Anggap setiap `outletId`, `orderId`, `expenseId`, `stockRequestId`, dan ID resource yang berasal dari route/deep link sebagai input yang dapat dimanipulasi.
- Uji IDOR/BOLA: ganti ID resource atau outlet dan pastikan server menolak akses lintas pengguna/outlet.
- Owner harus read-only pada API, bukan hanya menyembunyikan tombol.
- Crew tidak boleh membuat Expense pada baseline role terbaru; backend harus menolak.

### Network and API

- Gunakan HTTPS untuk environment staging/production.
- Jangan menonaktifkan validasi sertifikat TLS atau memakai konfigurasi HTTP production.
- Timeout dan network error harus ditangani; jangan retry write operation secara buta.
- Untuk operasi yang berpotensi ganda (misalnya submit POS), gunakan mekanisme idempotency/request ID hanya bila didukung kontrak backend; jangan mengarang header/field.
- Jangan menyimpan payload keuangan atau personal lebih lama dari kebutuhan.
- Offline support terbatas pada POS dan waste dalam Expo SQLite. Jangan simpan password, token, secret, atau Authorization header di database/outbox lokal.
- Semua retry POS/waste menggunakan `clientTransactionId` dan payload yang sama. Tampilkan status queue terpisah dari konfirmasi server.
- QRIS offline harus ditandai `pending reconciliation` dan tidak boleh dianggap lunas/terverifikasi. Transfer dan penyesuaian stok online-only pada MVP.
- Tetapkan mitigasi perangkat hilang, proteksi/retensi database lokal, pembersihan saat logout/account switch, dan aturan backup sebelum antrean produksi menyimpan data operasional.
- Jika harga katalog berubah saat POS offline, jangan diam-diam mengubah transaksi yang sudah dicatat/dibayar; arahkan ke conflict/review sesuai kontrak backend.

### Input and display

- Validasi input di client demi UX, tetapi server tetap melakukan validasi otoritatif.
- Jangan interpolasi input ke query/SQL di mobile; seluruh request melalui API.
- Format uang/tanggal harus mengikuti kontrak backend. Jangan mengubah nilai numerik secara lossy.
- Hindari menampilkan data keuangan di layar/log yang tidak sesuai role.

### Platform and build

- Audit permission Android/iOS; jangan meminta akses kamera, lokasi, kontak, mikrofon, atau storage jika tidak ada fitur yang membutuhkannya.
- Hindari deep link yang membuka resource terlindungi tanpa validasi sesi dan otorisasi server.
- Pastikan konfigurasi development/debug tidak dipakai untuk build release.
- Review dependency baru, lifecycle, update, dan advisory keamanan sebelum release.
- `package.json` overrides `minimatch` to `11.0.8` for the Expo fingerprint advisory while retaining Expo SDK 58. Revalidate Expo CLI/bundling and revisit this override when upgrading the SDK.

## 4. Kontrol backend yang wajib diverifikasi saat audit integrasi

Walaupun dokumen ini fokus mobile, integrasi dianggap berisiko bila backend belum memastikan:

- Password di-hash dengan algoritma password hashing yang sesuai; bukan plaintext atau reversible encryption.
- Authorization per endpoint dan per resource, termasuk outlet membership.
- Validasi Zod atau validasi server setara pada seluruh input.
- Rate limiting/brute-force controls untuk autentikasi dan endpoint sensitif.
- CORS bukan kontrol keamanan untuk native mobile; authorization tetap wajib.
- Error response tidak membocorkan stack trace, SQL, secret, atau detail internal.
- Audit trail untuk tindakan sensitif/keuangan sesuai kebutuhan bisnis.
- Transaksi database menjaga konsistensi order, pembayaran tercatat, stok, transfer, dan expense.
- Backup, restore, dan pengelolaan secret environment untuk deployment.

Jika kode/backend belum tersedia untuk diperiksa, tandai `NOT VERIFIED`, bukan `PASS`.

## 5. Jangan lakukan

- Jangan menulis secret dalam source code, screenshot, prompt AI, README, atau Git.
- Jangan menampilkan isi `.env` saat audit. Cukup periksa nama variabel dan keberadaan file.
- Jangan jalankan `npm audit fix --force`, database reset, destructive migration, atau penetration test aktif tanpa persetujuan.
- Jangan klaim aplikasi aman hanya karena `npm audit` tidak menemukan vulnerability.
- Jangan mengandalkan obfuscation, hidden menu, atau validasi UI sebagai kontrol akses.

## 6. Format temuan

| ID | Severity | Area | Bukti | Dampak | Remediasi | Status |
|---|---|---|---|---|---|---|

Severity: `Critical`, `High`, `Medium`, `Low`, `Info`. Status: `Confirmed`, `Potential`, `Not verified`, `Fixed`, `Accepted risk`.
