# Mobile Design System — Seroo

## 1. Arah desain

- Produk internal operasional F&B, bukan aplikasi konsumen untuk memesan minuman.
- Crew POS: cepat, jelas, minim langkah, mudah disentuh saat outlet ramai.
- Manager: ringkasan yang mudah dipindai dan kontrol outlet/periode yang selalu terlihat.
- Owner: fokus pada ringkasan dan keterbacaan, tanpa aksi edit.
- Gunakan bahasa Indonesia yang ringkas dan istilah bisnis yang konsisten.

Warna brand resmi, logo final, tipografi brand, dan referensi visual final belum tersedia di spesifikasi ini. Jangan mengarang identitas brand final. Gunakan token warna netral sementara dan sediakan agar mudah diganti setelah aset resmi diberikan.

## 2. Prinsip layout

### Crew tablet POS

- Utamakan orientasi landscape sebagai layout utama bila ukuran perangkat pilot mendukung.
- Pertimbangkan split layout: katalog di satu sisi, keranjang/checkout di sisi lain.
- Produk ditampilkan sebagai tile besar berisi nama, varian/harga ringkas, dan gambar bila aset tersedia.
- Tombol bayar harus menonjol, tetapi tetap memiliki konfirmasi.
- Area keranjang harus selalu menunjukkan item, jumlah, subtotal, total, dan metode pembayaran.
- Pada portrait/screen sempit, gunakan layout adaptif; jangan memotong area checkout.

### Manager/Owner phone

- Gunakan satu kolom dan kartu ringkasan.
- Filter outlet/periode harus mudah ditemukan dan tidak hilang saat data dibaca.
- Tabel lebar diubah menjadi list/card pada layar kecil.
- Grafik tidak boleh menjadi satu-satunya cara memahami angka; sediakan angka dan label tekstual.

## 3. Spacing dan touch targets

Gunakan skala konsisten, misalnya kelipatan 4 dp: 4, 8, 12, 16, 20, 24, 32.

- Target sentuh ideal minimal 48x48 dp untuk aksi utama.
- Beri jarak antartombol agar tidak mudah salah tekan.
- Bedakan aksi primer, sekunder, destructive, dan disabled.
- Jangan membuat tombol destructive berada berdampingan dengan tombol primer tanpa jarak/konfirmasi.

## 4. Typography

- Gunakan font sistem React Native terlebih dahulu.
- Hierarki: page title, section title, body, label, helper/error text.
- Hindari teks kecil untuk angka POS dan nilai uang.
- Nilai uang gunakan formatter terpusat dengan format Rupiah.
- Jangan memotong nama produk/varian yang penting untuk transaksi.

## 5. Color semantics

Gunakan semantic tokens, bukan menanam warna literal di banyak komponen.

- `background`, `surface`, `surfaceMuted`
- `textPrimary`, `textSecondary`, `textDisabled`
- `primary`, `onPrimary`
- `success`, `warning`, `danger`, `info`
- `border`, `divider`

Status harus dibantu label teks seperti “Menunggu”, “Disetujui”, “Ditolak”, bukan warna saja. Warna brand final ditentukan setelah aset resmi Seroo diberikan.

## 6. Komponen dasar yang disarankan

Bangun hanya saat diperlukan oleh beberapa layar:

- `AppButton` — primary/secondary/danger/disabled/loading.
- `AppTextField` — label, value, helper, error.
- `ScreenContainer` — safe area dan padding konsisten.
- `PageHeader` — judul, subtitle, aksi kontekstual.
- `OutletSelector` — menampilkan outlet aktif dan pemilih outlet yang diizinkan.
- `PeriodFilter` — filter tanggal/bulan.
- `MoneyText` — formatter nilai uang.
- `StatusBadge` — label status dengan warna semantik.
- `SummaryCard` — angka + label + konteks periode.
- `LoadingState`, `EmptyState`, `ErrorState`.
- `ConfirmDialog` — konfirmasi tindakan yang berdampak.

Jangan membuat design system besar sebelum kebutuhan komponen terlihat. Hindari abstraksi yang hanya dipakai satu kali.

## 7. Form dan feedback

- Setiap input memiliki label.
- Validasi tampil dekat field yang bermasalah.
- Jangan menghapus form saat request gagal.
- Loading state harus mencegah submit berulang.
- Success state mengonfirmasi tindakan yang benar-benar berhasil menurut backend.
- Empty state menjelaskan apa yang kosong dan tindakan selanjutnya jika ada.
- Error state memberi pilihan yang aman: coba lagi, kembali, atau hubungi pengelola.

## 8. Accessibility

- Kontras teks memadai.
- Status tidak hanya dibedakan berdasarkan warna.
- Beri accessibilityLabel/hint untuk ikon aksi yang tidak memiliki teks.
- Pastikan fokus dan keyboard tidak menutupi input.
- Perhatikan ukuran font dan safe areas.
- Uji interaksi dengan ukuran teks perangkat yang diperbesar.

## 9. Data visualization

- Utamakan angka dan label yang dapat dipahami sebelum grafik dekoratif.
- Selalu tampilkan satuan dan periode.
- Bandingkan metrik yang definisinya sama.
- Hindari label “profit/laba bersih” jika data biaya belum lengkap.
- Pada chart kecil, jangan memadatkan banyak kategori yang tidak terbaca.

## 10. Do / Don't

### Do
- Konsisten memakai pola form, button, card, dan status.
- Buat POS dapat digunakan dengan satu tangan atau sentuhan cepat bila layout mengizinkan.
- Selalu tampilkan outlet aktif pada layar data operasional/keuangan.
- Sediakan state jaringan dan request.

### Don't
- Jangan menggunakan emoji sebagai ikon UI utama.
- Jangan memakai warna sebagai satu-satunya indikator status.
- Jangan membuat kartu angka tanpa label/periode.
- Jangan menampilkan data contoh sebagai data produksi.
- Jangan membuat desain tablet sekadar memperbesar UI ponsel.
