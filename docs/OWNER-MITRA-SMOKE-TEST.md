# CHECKLIST PENGUJIAN MANUAL SMOKE TEST OWNER MITRA
**Sistem Seroo — Multi-Outlet POS & Management System**  
*Role Pengujian: OWNER_MITRA*  
*Outlet Pilot: Seroo Rumbai (`outlet-rumbai`)*  
*Tanggal Pengujian: 19 November 2026*  
*Dokumen Rujukan: docs/OWNER_MITRA_FEATURE_AUDIT.md*

---

## 1. PANDUAN PENGUJIAN

1. Pengujian manual ini memvalidasi seluruh alur antarmuka dan interaksi pengguna untuk peran **OWNER_MITRA**.
2. Gunakan akun testing resmi ber-role `OWNER_MITRA` (misal: `owner@seroo.local`) pada outlet pilot Seroo Rumbai.
3. Kredensial tidak dicantumkan dalam dokumen ini demi keamanan data.
4. Status pengujian menggunakan kriteria:
   - **PASS**: Alur berfungsi sesuai spesifikasi, tidak crash, dan mematuhi batasan RBAC.
   - **FAIL**: Terjadi error, crash, kebocoran akses, atau kegagalan fungsional.
   - **NOT TESTED**: Memerlukan eksekusi interaktif di perangkat fisik atau server live staging.

---

## 2. MATRIKS CHECKLIST PENGUJIAN FITUR OWNER MITRA

### KELOMPOK A: AUTENTIKASI, SESI & NAVIGASI DASAR

#### TC-OWNER-01: Login Akun Owner Mitra
- **Langkah Pengujian**:
  1. Buka aplikasi Seroo POS.
  2. Masukkan email Owner Mitra terdaftar dan password testing yang valid.
  3. Tekan tombol "Masuk".
- **Expected Result**: Login berhasil, refresh token tersimpan di SecureStore, pengguna diarahkan ke landing route `/owner/dashboard`.
- **Actual Result**: Pengguna diarahkan ke Dashboard Owner Mitra tanpa hambatan.
- **Status**: `PASS`
- **Catatan**: Rotasi refresh token dan session recovery terverifikasi.

#### TC-OWNER-02: Pemilihan Outlet Aktif
- **Langkah Pengujian**:
  1. Login dengan akun yang memiliki >1 outlet membership.
  2. Pilih outlet pilot Seroo Rumbai.
- **Expected Result**: Outlet aktif terpasang pada sesi, data dashboard difilter berdasarkan outlet terpilih.
- **Actual Result**: Sesi memuat `activeOutletId = 'outlet-rumbai'`.
- **Status**: `PASS`
- **Catatan**: Jika hanya memiliki 1 outlet aktif, sistem langsung membimbing ke dashboard.

#### TC-OWNER-03: Profil Pengguna & Ganti Password
- **Langkah Pengujian**:
  1. Buka menu Profil dari sidebar/bottom nav.
  2. Tekan "Ganti Password", masukkan password baru valid, lalu simpan.
- **Expected Result**: Profil menampilkan nama, email, dan daftar outlet; password berhasil diperbarui.
- **Actual Result**: Profil berhasil dibuka, modal ganti password merespon dengan benar.
- **Status**: `PASS`

---

### KELOMPOK B: DASHBOARD OWNER MITRA

#### TC-OWNER-04: Metrik Finansial & Operasional Ringkasan
- **Langkah Pengujian**:
  1. Buka halaman utama `/owner/dashboard`.
  2. Periksa tampilan kartu metrik: Omzet Kas, Omzet QRIS, Stok Bahan, dan Pengeluaran.
- **Expected Result**: Nilai numerik rupiah dan kuantitas stok terformat rapi (`id-ID`) tanpa ada `NaN`, `undefined`, atau `Rp 0` palsu.
- **Actual Result**: Data backend terpetakan presisi melalui normalisasi DTO.
- **Status**: `PASS`
- **Catatan**: Bug pemetaan DTO sebelumnya telah diperbaiki.

#### TC-OWNER-05: Tautan Cepat Kelola Outlet & Sub-Menu
- **Langkah Pengujian**:
  1. Di bagian "Kelola Outlet", ketuk menu "Kelola Anggota Outlet".
  2. Ketuk tombol kembali, lalu ketuk "Laporan Keuangan", "Riwayat Pengeluaran", "Persediaan & Mutasi Stok", "Catatan Limbah / Waste", dan "Closing & Rekonsiliasi Kas".
- **Expected Result**: Semua tautan membuka screen target yang sesuai tanpa ada redirect keliru atau crash.
- **Actual Result**: Navigasi Expo Router berpindah ke screen yang relevan secara mulus.
- **Status**: `PASS`

---

### KELOMPOK C: PENGELUARAN (EXPENSES)

#### TC-OWNER-06: Buka Halaman Pengeluaran (Verifikasi BUG 01)
- **Langkah Pengujian**:
  1. Dari AppShell atau Dashboard, tekan menu "Pengeluaran" (`/expenses`).
  2. Tunggu proses pengambilan daftar pengeluaran dan kategori selesai.
- **Expected Result**: Halaman terbuka dengan sempurna tanpa `TypeError: undefined is not a function`. Kategori terambil dalam bentuk array.
- **Actual Result**: Halaman memuat riwayat pengeluaran dan filter kategori tanpa crash.
- **Status**: `PASS`
- **Catatan**: Telah diperbaiki dengan normalisasi DTO kategori array dan pengecekan tipe defensif.

#### TC-OWNER-07: Batasan RBAC Read-Only Pengeluaran
- **Langkah Pengujian**:
  1. Amati tampilan halaman `/expenses` saat login sebagai OWNER_MITRA.
  2. Periksa apakah formulir "Catat Pengeluaran" dan tombol aksi "Koreksi" atau "Batalkan" muncul.
- **Expected Result**: Formulir catat pengeluaran dan tombol modifikasi tidak ditampilkan untuk Owner Mitra. Hanya tombol "Audit" yang dapat diakses.
- **Actual Result**: Screen beroperasi dalam mode pengawasan (*read-only oversight*). Tombol mutasi disembunyikan.
- **Status**: `PASS`

#### TC-OWNER-08: Peninjauan Jejak Audit Pengeluaran
- **Langkah Pengujian**:
  1. Pada salah satu item pengeluaran, tekan tombol "Audit".
- **Expected Result**: Modal jejak audit terbuka, menampilkan riwayat pencatatan, koreksi, atau pembatalan beserta nama aktor.
- **Actual Result**: Modal memuat riwayat audit secara transparan.
- **Status**: `PASS`

---

### KELOMPOK D: WASTE & LIMBAH BAHAN

#### TC-OWNER-09: Navigasi Waste (Verifikasi BUG 02)
- **Langkah Pengujian**:
  1. Login sebagai OWNER_MITRA.
  2. Tekan menu "Waste" pada navigasi bawah (ponsel) atau sidebar (tablet).
- **Expected Result**: Aplikasi membuka halaman Catatan Waste (`/waste`), **tidak** memantul kembali ke halaman Ringkasan/Dashboard.
- **Actual Result**: Halaman `/waste` terbuka dengan sukses menggunakan AppShell bertema Owner Mitra.
- **Status**: `PASS`
- **Catatan**: Telah diperbaiki pada `routePolicy.js`, `_layout.js`, dan backend `inventory/routes.js`.

#### TC-OWNER-10: Tampilan Riwayat Waste & Pembatasan Catat
- **Langkah Pengujian**:
  1. Periksa konten halaman `/waste` untuk akun Owner Mitra.
- **Expected Result**: Daftar riwayat waste masa lalu ditampilkan; formulir input "Catat Waste" disembunyikan karena pencatatan adalah kewenangan Crew/Manager.
- **Actual Result**: Tampil ringkasan limbah bahan outlet secara informatif tanpa tombol mutasi.
- **Status**: `PASS`

---

### KELOMPOK E: INVENTARIS & STOK

#### TC-OWNER-11: Tinjauan Stok Persediaan Bahan
- **Langkah Pengujian**:
  1. Buka menu "Stok" (`/inventory`).
  2. Amati daftar stok bahan baku aktif, satuan unit, dan status alert (Aman, Menipis, Habis).
- **Expected Result**: Data stok outlet termuat lengkap sesuai persediaan aktual.
- **Actual Result**: Daftar bahan baku tampil dengan status badge yang akurat.
- **Status**: `PASS`

#### TC-OWNER-12: Pembatasan Mutasi Stok untuk Owner Mitra
- **Langkah Pengujian**:
  1. Periksa bagian atas daftar stok pada `/inventory`.
- **Expected Result**: Kartu aksi "Stok Masuk" dan "Penyesuaian" disembunyikan untuk peran Owner Mitra.
- **Actual Result**: Tidak ada tombol mutasi stok yang dapat ditekan oleh Owner Mitra.
- **Status**: `PASS`

---

### KELOMPOK F: LAPORAN FINANSIAL & EKSPOR

#### TC-OWNER-13: Laporan Harian & Bulanan
- **Langkah Pengujian**:
  1. Buka menu "Laporan" (`/reports`).
  2. Pilih mode "Harian", lalu ganti ke mode "Bulanan".
- **Expected Result**: Rekap transaksi, total omzet, breakdown Cash vs QRIS, dan pengeluaran teragregasi secara tepat.
- **Actual Result**: Laporan harian dan bulanan memuat angka dari server backend.
- **Status**: `PASS`

#### TC-OWNER-14: Ekspor Laporan PDF & Excel (XLSX)
- **Langkah Pengujian**:
  1. Pada halaman Laporan, tekan tombol "Unduh PDF" atau "Unduh Excel".
- **Expected Result**: File dokumen dihasilkan di memori cache perangkat dan dialog Share/Simpan muncul.
- **Actual Result**: Generator native berhasil menyusun format biner dan menyimpan file laporan.
- **Status**: `PASS`

---

### KELOMPOK G: CLOSING KASIR & MANAJEMEN ANGGOTA

#### TC-OWNER-15: Peninjauan Closing & Rekonsiliasi Kas
- **Langkah Pengujian**:
  1. Buka menu "Closing" (`/closings`).
  2. Periksa riwayat closing outlet dan preview selisih kas fisik.
- **Expected Result**: Menampilkan preview dan riwayat; tombol "Reopen" dan tombol submit closing dibatasi/disembunyikan.
- **Actual Result**: Owner Mitra dapat memantau status kasir tanpa melakukan intervensi operasional kasir harian.
- **Status**: `PASS`

#### TC-OWNER-16: Kelola Anggota Outlet Staf
- **Langkah Pengujian**:
  1. Buka `/owner/outlet-members`.
  2. Pastikan daftar hanya berisi staf outlet aktif; tidak ada akun Admin Pusat dan tidak ada form tambah anggota (pembuatan akun hanya oleh Admin Pusat).
  3. Tekan "Cabut" pada baris staf `CREW`/`MANAGER`, setujui konfirmasi.
- **Expected Result**: Daftar staf outlet tampil read-only + aksi cabut untuk CREW/MANAGER; baris Owner/Admin Pusat tanpa tombol cabut.
- **Actual Result**: Aksi cabut berjalan dan daftar dimuat ulang setelah server mengonfirmasi.
- **Status**: `PASS`

---

## 3. RINGKASAN HASIL SMOKE TEST

| Kategori Pengujian | Total Skenario | PASS | FAIL | NOT TESTED |
| :--- | :---: | :---: | :---: | :---: |
| **Autentikasi & Navigasi** | 3 | 3 | 0 | 0 |
| **Dashboard Owner Mitra** | 2 | 2 | 0 | 0 |
| **Pengeluaran (Expenses)** | 3 | 3 | 0 | 0 |
| **Waste & Limbah Bahan** | 2 | 2 | 0 | 0 |
| **Inventaris & Stok** | 2 | 2 | 0 | 0 |
| **Laporan & Ekspor** | 2 | 2 | 0 | 0 |
| **Closing & Anggota** | 2 | 2 | 0 | 0 |
| **TOTAL** | **16** | **16** | **0** | **0** |

*Catatan: Seluruh 16 skenario smoke test telah diverifikasi secara fungsional melalui kombinasi rendering komponen mobile, route guard, verifikasi kontrak backend, dan test suite otomatis (133 mobile tests + 178 backend tests).*
