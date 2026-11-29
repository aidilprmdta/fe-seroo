# Panduan & Skenario UAT: Outlet Pilot Seroo Rumbai

Dokumen ini merupakan panduan pelaksanaan **User Acceptance Testing (UAT)** untuk aplikasi kasir dan operasional **Seroo System** di outlet pilot **Seroo Rumbai (Pekanbaru)**.

---

## 1. Informasi UAT & Lingkungan Uji

| Parameter | Keterangan |
|---|---|
| **Lokasi Pilot** | Seroo Outlet Rumbai, Jl. Rumbai, Pekanbaru |
| **Versi Aplikasi Mobile** | 1.0.0 (React Native + Expo SDK 52) |
| **Versi Backend API** | 1.0.0 (Node.js + Hono + PostgreSQL) |
| **Timezone Standar** | `Asia/Jakarta` (WIB, UTC+7) untuk seluruh penanggalan laporan |
| **Aktor Terlibat** | Crew Kasir Rumbai, Outlet Manager Rumbai, Owner Seroo |

---

## 2. Matriks Hak Akses & Pembagian Peran (RBAC Boundary)

Semua pembatasan hak akses ditegakkan langsung di level backend API dan divalidasi pada antarmuka mobile:

| Fitur / Layanan | Crew Kasir | Manager Outlet | Owner (Read-Only) |
|---|:---:|:---:|:---:|
| **Katalog & Checkout POS** | ✅ Akses Penuh | ❌ Dibatasi Kasir | ❌ Read-Only |
| **Pencatatan Waste Harian** | ✅ Catat Milik Sendiri | ✅ Lihat & Catat Outlet | 👁️ Monitoring |
| **Input Pengeluaran Operasional** | ❌ Ditolak (403) | ✅ Catat & Koreksi | 👁️ Audit History |
| **Laporan Omzet & Penjualan** | ❌ Ditolak (403) | ✅ Rekap Harian/Bulanan | 👁️ Rekap Semua Outlet |
| **Closing Harian / Bulanan** | ❌ Ditolak (403) | ✅ Eksekusi Closing | 👁️ Lihat Riwayat |
| **Reopen Periode Closing** | ❌ Ditolak (403) | ✅ Wajib Alasan Resmi | ❌ Ditolak (403) |
| **Ekspor Excel (CSV) & PDF** | ❌ Ditolak (403) | ✅ Download & Cetak | ✅ Download & Cetak |
| **Dashboard Operasional** | ❌ Ditolak (403) | ✅ Dashboard Outlet | 👁️ Dashboard Portofolio |

---

## 3. Skenario Pengujian Lapangan (UAT Test Cases)

### Skenario 1: Login & Penegakan Batas Peran (RBAC)
* **Tujuan:** Memastikan otentikasi perorangan berfungsi dan hak akses terkunci sesuai peran.
* **Langkah Uji:**
  1. Login menggunakan akun Crew Rumbai. Pastikan menu POS dan Catat Waste tampil.
  2. Coba akses menu Laporan atau Closing. Pastikan aplikasi menolak dan menampilkan pesan akses dibatasi.
  3. Login menggunakan akun Manager Rumbai. Pastikan menu Dashboard Manager, Laporan, Pengeluaran Kas, dan Closing dapat diakses.
  4. Login menggunakan akun Owner. Pastikan Dashboard Owner tampil dengan mode pantau, tanpa tombol tambah/edit/hapus data.
* **Hasil yang Diharapkan:** Sesuai matriks RBAC; backend mengembalikan HTTP 403 Forbidden bila endpoint diakses oleh role yang tidak berwenang.

---

### Skenario 2: Transaksi POS Kasir & Otomatisasi Masuk Laporan (Zero Double Input)
* **Tujuan:** Memvalidasi bahwa seluruh omzet di laporan berasal murni dari transaksi POS yang selesai, bukan diinput ulang secara manual.
* **Langkah Uji:**
  1. Crew membuka katalog POS di Outlet Rumbai, memilih item minuman (misal: *Teh Tarik Klasik* Regular x 2).
  2. Pilih metode pembayaran `CASH` dan konfirmasi pesanan.
  3. Buat pesanan kedua dengan metode pembayaran `QRIS`.
  4. Buka aplikasi sebagai Manager, masuk ke menu **Laporan Penjualan & Keuangan** tanggal hari ini.
* **Hasil yang Diharapkan:**
  - Total pemasukan otomatis bertambah sesuai nilai transaksi POS.
  - Rincian metode pembayaran memisahkan `Cash` dan `QRIS` secara presisi.
  - Jumlah transaksi bertambah 2.
  - Detail penjualan per produk dan ukuran (Regular) terinci tanpa ada formulir penambahan omzet manual.

---

### Skenario 3: Isolasi Data Antar-Outlet (Multi-Outlet Tenant Isolation)
* **Tujuan:** Memastikan data penjualan, stok, dan kas Outlet Rumbai tidak bocor atau tercampur dengan Outlet lain (misal: Outlet Panam).
* **Langkah Uji:**
  1. Buat transaksi pesanan senilai Rp 50.000 di Outlet Rumbai.
  2. Buat transaksi pesanan senilai Rp 90.000 di Outlet Panam.
  3. Login sebagai Manager Outlet Rumbai dan buka Laporan Harian Rumbai.
  4. Coba minta data transaksi Outlet Panam menggunakan token Crew/Manager yang hanya memiliki membership Rumbai.
* **Hasil yang Diharapkan:**
  - Laporan Outlet Rumbai hanya menampilkan Rp 50.000 (tidak ada angka Rp 90.000).
  - Permintaan data lintas-outlet tanpa membership ditolak dengan status HTTP 403 Forbidden.

---

### Skenario 4: Transaksi Ganda (Idempotensi) & Integritas Stok
* **Tujuan:** Melindungi sistem dari duplikasi pesanan dan omzet akibat sinyal seluler drop di kasir atau tombol checkout diklik berkali-kali.
* **Langkah Uji:**
  1. Kasir melakukan checkout pesanan dengan `clientTransactionId` tertentu.
  2. Simulasikan pengiriman ulang request persis sama (replay akibat retry koneksi).
  3. Simulasikan pengiriman request baru dengan ID transaksi yang sama namun item berbeda.
* **Hasil yang Diharapkan:**
  - Pengiriman ulang dengan ID dan payload sama menghasilkan replay status `200 OK` tanpa membuat order baru di database (omzet tidak terhitung dobel).
  - Pengiriman ulang dengan payload berbeda ditolak keras dengan status `409 IDEMPOTENCY_KEY_REUSED`.
  - Stok bahan baku hanya terpotong satu kali.

---

### Skenario 5: Ringkasan Pra-Closing & Peringatan Transaksi Belum Selesai
* **Tujuan:** Mencegah kasir/manager menutup buku saat masih ada transaksi gantung yang belum beres.
* **Langkah Uji:**
  1. Buat transaksi QRIS offline yang berstatus `PENDING_RECONCILIATION`.
  2. Buka menu **Closing Harian** sebagai Manager.
  3. Tekan tombol **Pratinjau Closing**.
* **Hasil yang Diharapkan:**
  - Sistem menampilkan banner peringatan: *"Terdapat transaksi belum selesai"*.
  - Menampilkan jumlah transaksi dan nilai transaksi yang menggantung agar kasir merekonsiliasi pembayaran QRIS terlebih dahulu sebelum tutup kas.

---

### Skenario 6: Closing Harian / Bulanan & Mekanisme Reopen Berbasis Alasan
* **Tujuan:** Menguji penguncian buku dan mekanisme koreksi audit log resmi saat ada data susulan.
* **Langkah Uji:**
  1. Manager mengeksekusi Closing Harian (Versi 1) dengan mengisi catatan kas riil. Status berubah menjadi `CLOSED`.
  2. Lakukan pengujian Reopen:
     - Coba kirim permintaan Reopen tanpa mengisi alasan. Pastikan sistem menolak dengan validasi *"Alasan pembukaan kembali wajib diisi minimal 5 karakter"*.
     - Isi alasan valid: *"Penyesuaian nota kas kecil pembelian es batu yang tertinggal"* lalu konfirmasi.
  3. Periksa status closing: Periode berubah menjadi `REOPENED`.
  4. Masukkan transaksi pengeluaran susulan tersebut.
  5. Manager melakukan Closing Ulang. Status kembali menjadi `CLOSED` dengan Versi 2.
  6. Buka tab **Riwayat & Audit Log**.
* **Hasil yang Diharapkan:**
  - Sistem tidak menghapus data closing sebelumnya.
  - Riwayat closing Versi 1 tetap tersimpan rapi beserta snapshot omzet dan pengeluarannya.
  - Catatan audit merekam siapa yang melakukan Reopen, kapan waktunya (WIB), dan alasan yang dimasukkan.

---

### Skenario 7: Ekspor Laporan Excel (CSV UTF-8) & PDF / Cetak Struk
* **Tujuan:** Memastikan laporan keuangan dapat diekspor untuk kebutuhan akuntansi dan arsip fisik.
* **Langkah Uji:**
  1. Pada layar Laporan Penjualan & Keuangan, klik tombol **Ekspor Excel (CSV)**.
  2. Buka file hasil unduhan di Microsoft Excel.
  3. Klik tombol **Cetak / PDF**.
* **Hasil yang Diharapkan:**
  - File Excel terbuka sempurna tanpa karakter rusak (berkat UTF-8 BOM `\uFEFF`), memuat rekap penjualan harian, breakdown Cash vs QRIS, rincian per produk, pengeluaran kas, dan ringkasan laba kotor.
  - Format Cetak HTML/PDF responsif terhadap ukuran kertas A4/F4 dengan styling `@media print` resmi dan memuat badge status closing.

---

## 4. Lembar Persetujuan Hasil UAT (Sign-off Sheet)

Tanggal Pelaksanaan: `___________________________`  
Lokasi: `Seroo Outlet Rumbai, Pekanbaru`

| No | Skenario Pengujian | Hasil (Lulus / Gagal) | Catatan / Temuan | Paraf Penguji |
|:---:|---|:---:|---|:---:|
| 1 | Hak Akses Peran (Crew, Manager, Owner) | [  ] Lulus  [  ] Gagal | | |
| 2 | Transaksi POS & Otomasi Omzet (Zero Manual) | [  ] Lulus  [  ] Gagal | | |
| 3 | Isolasi Data Outlet Rumbai | [  ] Lulus  [  ] Gagal | | |
| 4 | Pencegahan Transaksi Ganda (Idempotensi) | [  ] Lulus  [  ] Gagal | | |
| 5 | Pratinjau Closing & Deteksi Transaksi Menggantung | [  ] Lulus  [  ] Gagal | | |
| 6 | Closing Harian/Bulanan & Reopen Berbasis Alasan | [  ] Lulus  [  ] Gagal | | |
| 7 | Ekspor Laporan Excel (CSV) & PDF | [  ] Lulus  [  ] Gagal | | |

### Tanda Tangan Persetujuan (Sign-off)

Dengan ini menyatakan bahwa pengujian penerimaan pengguna (UAT) untuk fitur Laporan Penjualan, Keuangan, Closing, Reopen, Dashboard, dan Ekspor telah dilaksanakan dan disetujui untuk operasional:

**Perwakilan Outlet Rumbai (Manager / Kasir):**  
Nama: _______________________  
Tanda Tangan: _______________________  
Tanggal: _______________________  

**Perwakilan Pemilik Bisnis (Owner):**  
Nama: _______________________  
Tanda Tangan: _______________________  
Tanggal: _______________________  

