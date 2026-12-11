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

- Font resmi: **Figtree** (`src/theme/fonts.js`) — 400/500/600/700 + 700 italic, diakses lewat `typography.fontFamily.*`, bukan nama font literal. Diputuskan tetap Figtree: Barlow Condensed yang dipakai frame Figma **tidak** diikuti (keputusan pengguna), jadi tipografi ini bukan penyimpangan yang perlu ditutup lagi.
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

Status harus dibantu label teks seperti “Menunggu”, “Disetujui”, “Ditolak”, bukan warna saja.

### 5.1 Palet brand (frame “Brand palette · Seroo Red Gold”)

| Swatch Figma | Hex | Token |
|---|---|---|
| Seroo Red | `#A90D16` | `primary` (+ `danger`) |
| Maroon | `#480808` | `maroon`, `dangerText` |
| Ink | `#29211E` | `ink`, `textPrimary` |
| Muted | `#76665A` | `muted`, `secondary`, `textSecondary` |
| Cream | `#F6F2ED` | `background` |
| Soft | `#F2E9DD` | `surfaceMuted`, `accent`, `goldLight`, `dangerSurface` |
| White | `#FFFFFF` | `surface`, `onPrimary` |
| — | `#D8BFA2` | `goldBorder` (garis di permukaan maroon) |

Semua nilai di atas sudah identik dengan `src/theme/colors.js` (dicek ulang 7 Des 2026). Satu-satunya warna literal di luar `src/theme` adalah `#000` pada CSS struk cetak (`app/crew/receipt-preview.js`) karena printer termal membutuhkan hitam murni; SplashIntro dan komponen lain memakai token.

### 5.2 Radius

Token `radii`: `sm 6`, `md 10`, `lg 14`, `xl 16`, `xxl 20`, `full 9999`. Pill filter/segmented memakai `borderRadius: 17` dengan tinggi 34 (frame filter Audit & Inbox), jadi 17 dipakai sebagai nilai pill, bukan token baru.

Token mati `navBg`, `textDisabled`, dan `borderMuted` sudah dihapus (0 pemakaian di `app/`+`src/`), dan `divider` disamakan dengan nada hangat palet `#E8DCCB` (sebelumnya abu-abu dingin `#E4E8E5` yang tidak ada di palet). `borderLight` masih menjadi alias `border` dan tinggal 1 pemakaian.

### 5.3 Komponen dari frame `52:8` (09 · Design System & Dev Handoff)

Frame `52:8` sudah diekspor jadi PNG (sebelumnya terblokir) sehingga spesifikasi komponennya bisa dibandingkan. Isi frame: `00 Handoff Overview`, `01 Brand Tokens`, `03 Device Specs`, `04 Role Handoff` (matriks akses + daftar open decisions + prioritas), `10 Button Components`, `11 Status Badge Components`, `12 Text Field Components`, `13 Navigation Components`, `15 Developer Handoff Notes`, `16 Catalog Audit · Pending Final Data`.

**Button** (`10 Button Components`, 164x44, label 12px, 6 state):

| State | Figma | Kode sekarang |
|---|---|---|
| primary default | Seroo Red `#A90D16`, label putih | `BaseButton variant="primary"`, sama |
| primary disabled | latar soft, label muted | latar `#D9D0C7` + border `#E8DCCD` + label `textSecondary` (`disabledSurface`) |
| secondary default | latar putih + border gold `#D8BFA2`, label Ink | sama setelah penyelarasan (`surface` + `goldBorder`) |
| secondary disabled | latar soft, label muted | sama dengan primary disabled |
| danger default | maroon `#480808`, label putih | sama setelah penyelarasan |
| danger disabled | latar soft, label muted | sama dengan primary disabled |

Ukuran `BaseButton size="sm"` (44px, radius 6, label 12) identik dengan tombol 164x44 di frame. `PrimaryButton` (dipakai layar admin) juga memakai border gold untuk varian sekunder. State disabled memakai satu spesifikasi untuk semua varian (latar `#D9D0C7`, border `#E8DCCD`, label Muted) di `BaseButton` maupun `PrimaryButton`; saat `loading` tombol tetap memakai warna variannya supaya progres terbaca, dan varian dasarnya tetap dikenali dari border. Spesifikasi disabled ini juga dipakai frame `134:1389`.

**Status Badge** (`11 Status Badge Components`, tinggi 24, label `Tersedia` / `Menipis` / `Habis` / `Menunggu` / `Selesai`). Figma memakai latar soft (cream) untuk Tersedia, Menipis, Menunggu, Selesai dan latar merah muda untuk Habis. Kode sekarang memakai `Badge` semantik (`success` hijau, `warning` amber, `danger` merah) karena status stok/pesanan/closing memerlukan pembeda warna yang lebih tegas. **Diputuskan tetap warna semantik** (keputusan pengguna), jadi perbedaan ini final, bukan backlog: mengganti `successSurface` global akan mengubah badge di seluruh layar.

**Text Field** (`12 Text Field Components`, 300x76 termasuk label; state error menambah pesan jadi 92; state disabled berlatar cream + placeholder muted). `src/components/Input.js` sudah sesuai: field 44px, radius 10, border `#E8DCCB`, error border `danger` + `errorText`, disabled `surfaceSecondary`.

**Navigation Item** (`13 Navigation Components`, 116x42, state aktif memberi latar). `AppShell` memakai item nav dengan latar `surfaceMuted` untuk item aktif; ukuran mengikuti sidebar/tab bar per breakpoint.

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
