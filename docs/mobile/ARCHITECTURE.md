# Mobile Frontend Architecture

## 1. Keputusan teknologi

| Area | Pilihan |
|---|---|
| Framework | React Native + Expo |
| Bahasa | JavaScript (ES6+) |
| Routing | Expo Router |
| Styling | React Native `StyleSheet` |
| Backend | Hono di proyek `backend/` |
| Data access | HTTP API dari mobile ke backend |
| Database access | Tidak ada akses DB langsung dari mobile |
| Limited offline outbox | Expo SQLite untuk POS dan waste saja; data tetap menunggu konfirmasi backend |
| ORM | Prisma hanya di backend |

Jangan menambah state manager, UI kit, query cache, form library, atau styling framework sebelum kebutuhan dan package yang sudah tersedia diperiksa.

## 2. Prinsip arsitektur

1. Satu aplikasi mobile, navigasi dan aksi disesuaikan role serta outlet yang diizinkan.
2. Screen tidak berisi seluruh logika bisnis. Pisahkan komponen, service API, formatters, dan hooks.
3. Backend adalah sumber kebenaran untuk role, scope outlet, harga, total, status transaksi, persediaan, dan laporan.
4. API client terpusat agar base URL, token, error handling, dan timeout tidak disalin ke setiap screen.
5. Mobile hanya menyimpan data yang memang diperlukan untuk UX. Jangan menyalin seluruh database ke perangkat.
6. Arsitektur online-first; limited offline tidak berlaku untuk transfer atau penyesuaian stok pada MVP.
7. Gunakan komponen bersama untuk field, button, status, card, empty state, error state, dan loading state.

## 3. Struktur folder yang disarankan

Struktur ini adalah target bertahap, bukan instruksi untuk memindahkan semua file sekaligus. Jika project Expo yang sudah ada memakai struktur lain, audit dan sesuaikan tanpa merusak konfigurasi.

```text
mobile/
├── app/
│   ├── _layout.js
│   ├── index.js
│   ├── (auth)/
│   │   └── login.js
│   ├── (crew)/
│   │   ├── _layout.js
│   │   ├── pos/index.js
│   │   ├── stock/index.js
│   │   ├── stock/requests.js
│   │   ├── waste/index.js
│   │   └── profile.js
│   ├── (manager)/
│   │   ├── _layout.js
│   │   ├── dashboard.js
│   │   ├── outlets/index.js
│   │   ├── finance/daily.js
│   │   ├── finance/monthly.js
│   │   ├── expenses/index.js
│   │   ├── waste/index.js
│   │   ├── stock/index.js
│   │   ├── stock/requests.js
│   │   └── profile.js
│   └── (owner)/
│       ├── _layout.js
│       ├── dashboard.js
│       ├── reports/index.js
│       └── profile.js
├── src/
│   ├── components/
│   │   ├── ui/
│   │   └── feedback/
│   ├── features/
│   │   ├── auth/
│   │   ├── pos/
│   │   ├── outlets/
│   │   ├── finance/
│   │   ├── expenses/
│   │   ├── stock/
│   │   ├── waste/
│   │   └── dashboard/
│   ├── services/
│   │   ├── apiClient.js
│   │   ├── authService.js
│   │   └── ...
│   ├── hooks/
│   ├── constants/
│   ├── theme/
│   └── utils/
├── assets/
├── app.json
├── package.json
└── .env.example
```

Penting: jangan membuat file/folder route kosong hanya untuk meniru struktur. Tambahkan route saat fitur tersebut dikerjakan.

## 4. Routing dan auth guard

- Gunakan Expo Router sesuai versi yang sudah terpasang.
- `app/index.js` menentukan tujuan berdasarkan status sesi dan profil role.
- Auth guard mencegah layar privat dirender saat sesi tidak valid.
- Route group role membantu organisasi, tetapi bukan security boundary.
- Backend tetap memeriksa token, membership, role, dan outlet pada setiap endpoint.
- Bila backend mengembalikan 401, tangani sesi kedaluwarsa secara konsisten.
- Bila backend mengembalikan 403, tampilkan akses ditolak dan jangan mencoba membuka data melalui endpoint lain.
- Akun Crew/Manager/Owner bersifat individual; hanya Administrator membuat akun pada MVP. Rencana Manager mengelola akun Crew dibatasi outlet dan permission backend, dan bukan fitur aktif sampai API tersedia.
- Tampilkan active-session cap, auto-lock 10 menit, server idle timeout 30 menit, Crew absolute 12 jam, serta Manager/Owner retention maksimal 15 menit setelah app ditinggalkan sesuai kontrak final. Jangan menganggap timer client sebagai pengganti server enforcement.

## 5. API client

Buat satu modul API client yang bertanggung jawab untuk:

- Mengambil base URL dari konfigurasi environment.
- Menambahkan Authorization header bila sesi tersedia.
- Menangani JSON response dan HTTP errors.
- Menangani timeout dan network unavailable.
- Menghindari log token atau payload sensitif.
- Menstandarkan bentuk error agar screen dapat menampilkan pesan yang tepat.

Jangan menaruh base URL `localhost` sebagai default untuk build perangkat fisik. Gunakan nilai environment berbeda untuk local development dan build distribusi. `EXPO_PUBLIC_*` boleh berisi alamat API, tetapi bukan secret.

## 6. Pengelolaan state

Pilih strategi state paling sederhana yang mencukupi:

- State lokal komponen untuk form, modal, keranjang sementara, filter, dan tab.
- State sesi/user/outlet aktif di satu tempat yang konsisten.
- Data server diambil melalui service layer dan di-refresh saat konteks outlet/periode berubah.
- Jangan menambah Redux/Zustand/TanStack Query sebelum ada alasan nyata atau keputusan proyek.
- Hindari duplikasi data server di banyak state lokal.

## 7. Uang, tanggal, dan kuantitas

- Jangan memakai floating-point sebagai sumber kebenaran untuk uang.
- Ikuti kontrak backend: integer rupiah atau string decimal. Buat satu formatter mata uang.
- Simpan dan kirim tanggal sesuai kontrak ISO/timezone backend.
- Tanggal laporan harian harus menggunakan timezone bisnis yang disepakati; jangan mengandalkan parse tanggal lokal tanpa aturan.
- Kuantitas bahan bisa pecahan sehingga jangan membatasi semua quantity ke integer.

## 8. Error dan retry

Kategori error yang perlu dibedakan:

- `400/422`: input tidak valid; tampilkan pesan field/form.
- `401`: sesi tidak valid; arahkan ke login.
- `403`: akses tidak diizinkan.
- `404`: resource tidak ditemukan atau tidak tersedia untuk user.
- `409`: konflik, misalnya stok/status berubah.
- `5xx`: server gagal; tampilkan opsi coba lagi.
- Network/timeout: koneksi tidak tersedia.

POS dan waste boleh masuk outbox lokal Expo SQLite. Buat satu `clientTransactionId` untuk setiap operasi, simpan bersama payload sebelum queue, dan jangan mengganti ID/payload pada retry. Server wajib menerapkan idempotensi dan memberikan acknowledgement yang dapat dicocokkan dengan item queue. Kegagalan jaringan adalah hasil belum diketahui, bukan bukti gagal/tidak tersimpan.

Queue harus membedakan status client sync (`queued`, `syncing`, `synced`, `retryable_failure`, `needs_review` sebagai usulan) dari status bisnis server. Jangan retry validation/authorization/conflict tanpa tindakan.

QRIS offline tampil `pending reconciliation`, bukan terverifikasi/lunas. Transfer dan penyesuaian stok harus online-only, tidak diantrikan. Jangan simpan password/token/secret di SQLite; desain perlindungan, retensi, backup, dan pembersihan data lokal perlu ditetapkan sebelum implementasi.

## 9. Tablet dan responsive layout

- POS Crew harus dioptimalkan untuk touch pada tablet Android.
- Untuk tablet landscape, pertimbangkan katalog di sisi kiri dan cart/checkout di sisi kanan.
- Pada portrait/layar sempit, susun katalog dan cart secara vertikal atau gunakan panel yang jelas.
- Manager/Owner memakai layout yang nyaman di ponsel.
- Gunakan breakpoint berdasarkan ukuran window, bukan asumsi nama perangkat.
- Jangan mengunci orientasi landscape sebelum kebutuhan perangkat pilot dipastikan.

## 10. Batas tanggung jawab mobile/backend

Mobile bertanggung jawab pada presentasi, validasi UX, pengiriman input, navigasi, dan state interaksi.

Backend bertanggung jawab pada autentikasi, authorization, data outlet, harga final, total transaksi, penomoran transaksi, validasi stok, pergerakan stok, pembaruan transaksi, laporan, dan audit trail.

Jika kontrak API belum tersedia, catat kebutuhan kontrak di `API-CONTRACT.md`; jangan membuat endpoint fiktif lalu menganggap backend sudah mendukungnya.

Harga produk global lintas-outlet masih asumsi sementara yang menunggu konfirmasi Seroo. Jangan mengunci UI/cache/API pada harga global final; sinkronisasi offline harus menangani konflik harga tanpa perubahan diam-diam atas transaksi yang sudah dicatat.
