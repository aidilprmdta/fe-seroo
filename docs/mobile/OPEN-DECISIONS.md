# Open Decisions and Assumptions

File ini mencegah developer/AI mengubah pertanyaan yang belum dijawab menjadi fakta. Perbarui status saat keputusan dikonfirmasi oleh pemilik produk/dosen/narasumber.

## A. Keputusan yang sudah digunakan sebagai baseline

| Topik | Baseline sementara | Status |
|---|---|---|
| Platform mobile | React Native + Expo + JavaScript | Diputuskan |
| Routing | Expo Router | Dipilih untuk implementasi |
| Styling | React Native `StyleSheet` | Dipilih untuk implementasi awal |
| Backend | Node.js + Hono + JavaScript | Dipilih |
| Database | PostgreSQL, Prisma pada backend | Dipilih |
| Device Crew | Tablet Android | Dikonfirmasi |
| Outlet coverage | Banyak outlet; pilot diuji di Rumbai | Dikonfirmasi |
| Role & Otoritas | Admin Pusat (Brand Owner), Owner Mitra, Manager, Crew | Dikonfirmasi hasil wawancara 14 November 2026 |
| Pembayaran MVP | Cash dan QRIS dicatat manual | Baseline proposal terbaru |
| Waste | Crew dan Manager dapat mencatat | Keputusan role terbaru |
| Pengeluaran | Manager yang mencatat | Keputusan role terbaru |
| Koreksi/pembatalan pengeluaran | Manager outlet dapat mengoreksi/membatalkan; jejak before/after append-only, Owner read-only | Diputuskan 13 November 2026; alasan opsional; migration belum diterapkan |
| Permintaan stok pilot | Crew/Manager dapat meminta stok pada outlet aktif; Manager outlet yang sama approve/reject; approval tidak mengubah stok | Diputuskan 13 November 2026; transfer fisik antar-outlet ditunda; migration belum diterapkan |
| Owner Mitra | Ringkasan/laporan read-only dan mengelola akses staf (Crew & Manager) di outlet miliknya; tidak mengelola harga/katalog | Dikonfirmasi 14 November 2026 |
| Admin Pusat / Brand Owner | Mengatur katalog menu produk, varian ukuran, add-on, dan harga jual seluruh outlet secara sentral | Dikonfirmasi 14 November 2026 |
| Menu khusus outlet | Owner Mitra boleh menambah & mengubah menu beserta harganya untuk outlet miliknya sendiri (produk tersimpan dengan `outletId` outlet itu; produk pusat `outletId` null tetap milik Admin Pusat dan hanya bisa dilihat) | Diputuskan 3 Desember 2026 (menggantikan pembatasan "hanya Admin Pusat") |
| Akun pribadi | Setiap Crew, Manager, Owner Mitra, dan Admin Pusat memakai akun pribadi; akun bersama/public registration dilarang | Diputuskan 13 November 2026 |
| Provisioning MVP | Hanya Admin Pusat membuat akun Owner Mitra, Manager, dan Crew untuk satu outlet aktif; Admin Pusat dapat mereset password; pengguna dapat mengganti password sendiri; invite email/OTP tidak tersedia | Pembuatan/reset melalui backend; password reset mewajibkan perubahan saat login berikutnya |
| Permission architecture | Permission/capability plus outlet scope; Owner Mitra mengelola akun Crew & Manager pada outlet berwenang | Dikonfirmasi 14 November 2026 |
| Arsitektur koneksi | Online-first dengan limited offline support hanya untuk POS dan waste lokal memakai Expo SQLite; transfer dan penyesuaian stok online-only | Diputuskan 13 November 2026 |
| Session policy | Crew: maksimum 1 active session, auto-lock 5 menit, absolute 12 jam. Manager/Owner: maksimum 2 active sessions, auto-lock 5 menit, retention maksimal 15 menit setelah app ditinggalkan. Server idle timeout 30 menit. Refresh token rotasi, backend hash. | Cap, Crew lifetime, idle timeout, refresh rotation, dan mobile auto-lock sudah diimplementasikan; app-abandon retention Manager/Owner masih terbuka |
| Idempotent offline sync | Stable `clientTransactionId`, sync queue, retry/idempotency/status untuk POS dan waste | Diputuskan 13 November 2026; detail conflict/retry tetap perlu dikunci |
| Offline QRIS | Catatan offline berstatus `PENDING_RECONCILIATION`, bukan pembayaran terverifikasi | Diputuskan 13 November 2026 |
| Split Payment | Pembayaran kombinasi Cash dan QRIS dalam 1 transaksi; nominal divalidasi pas; status tersimpan per metode di OrderPayment | Diputuskan 14 November 2026 |
| Verifikasi QRIS | Crew memeriksa aplikasi merchant, menandai verifikasi via POS. Waktu dan user verifikator disimpan. QRIS tidak otomatis lunas saat nominal diinput. Tanpa payment gateway untuk MVP | Dikonfirmasi hasil wawancara 14 November 2026 |
| Recipe & Auto Stock Deduction | Resep menu terpusat dikelola Admin Pusat (Brand Owner) per produk, ukuran, bahan, takaran, dan unit. Transaksi POS valid otomatis memotong stok outlet via ledger StockMovement OUT | Dikonfirmasi 14 November 2026. Implementasi 9 Desember 2026: transaksi POS memotong stok per resep dan stok kurang ditolak `409 INSUFFICIENT_STOCK` (lihat baris Keputusan Pra-UAT 05 sementara) |
| Cash Opening & Reconciliation | Modal kas awal (cash opening) diinput Manager per hari/shift; sistem menghitung kas masuk tunai dari POS dan kas keluar dari pengeluaran; saat closing harian Manager menginput kas fisik nyata; selisih kas dihitung otomatis dan mewajibkan alasan ketika terdapat selisih | Dikonfirmasi hasil wawancara 14 November 2026 |
| Pembatalan Pesanan (Cancellation) | Transaksi tidak dihapus; status menjadi CANCELLED; alasan wajib diisi (min 5 karakter); jejak audit disimpan di OrderStatusHistory; status pembayaran menjadi REFUNDED; jika minuman sudah dibuat dicatat WasteRecord; jika belum dibuat stok resep dikembalikan via StockMovement IN; periode closing mengunci pembatalan | Dikonfirmasi hasil wawancara 14 November 2026 |
| Harga produk | Harga terpusat/sentral diatur oleh Admin Pusat (Brand Owner) dan berlaku untuk seluruh outlet mitra | Dikonfirmasi hasil wawancara 14 November 2026 |
| Waste dan saldo stok | Waste tidak mengurangi stok otomatis pada MVP; Crew hanya melihat catatan sendiri, Manager melihat laporan outlet read-only; saldo stok tidak boleh negatif | Diputuskan 13 November 2026 |
| OD-16 Authentication | Access JWT 15 menit; rotating opaque refresh token; SecureStore di mobile dan hash at rest di backend; batas/expiry mengikuti Session policy di atas | Diputuskan 13 November 2026; menggantikan absolute 30 hari terdahulu |
| Integrasi Majo | Tidak termasuk MVP | Batas scope |
| QRIS gateway | Tidak termasuk MVP | Batas scope |
| Delivery platform | Tidak termasuk MVP | Batas scope |
| Keputusan Pra-UAT 03 (sementara) | Verifikasi QRIS wajib nomor referensi (RRN) 6-24 digit; backend menolak tanpa RRN dan menyimpannya di `OrderPayment.referenceNumber` | Diputuskan sementara 9 Desember 2026 (opsi teknis B); menunggu paraf Owner |
| Keputusan Pra-UAT 05 (sementara) | Transaksi POS memotong stok per resep varian; stok kurang menolak transaksi `409 INSUFFICIENT_STOCK`; setiap pemotongan menulis `StockMovement` tipe `OUT` dengan `referenceCode` nomor pesanan | Diputuskan sementara 9 Desember 2026 (opsi otomatis); menunggu paraf Owner |
| Keputusan Pra-UAT 07 (sementara) | Pengeluaran punya `fundingSource`; hanya `DARI_LACI_KASIR` mengurangi `expectedCash` closing, `TRANSFER_BANK_OWNER` tetap biaya outlet | Diputuskan sementara 9 Desember 2026 (opsi teknis B); menunggu paraf Owner |
| Keputusan Pra-UAT 10/11 (sementara) | Manager dapat "Sinkron ulang" atau "Tandai selesai manual" (catatan wajib ≥5 karakter) pada order `needs_review`; data tidak dihapus | Diputuskan sementara 9 Desember 2026 (opsi teknis A); menunggu paraf Owner |
| Keputusan Pra-UAT 12 (sementara) | Antrean offline berumur > 24 jam memblokir transaksi baru sampai disinkronkan | Diputuskan sementara 9 Desember 2026 (opsi retensi 24 jam); menunggu paraf Owner |
| OD-20/21 (sementara) | Retensi app-abandon Manager/Owner 15 menit: mobile melaporkan BACKGROUND/FOREGROUND via `POST /auth/session-status`, server mencabut sesi bila backgrounded >15 menit (`AuthSession.backgroundedAt`) | Diputuskan sementara 9 Desember 2026; menunggu paraf Owner |

## B. Pertanyaan yang harus dikunci

| ID | Pertanyaan | Dampak | Rekomendasi sementara |
|---|---|---|---|
| OD-01 | Apakah Owner melihat semua outlet atau hanya outlet yang di-assign? | Dashboard dan authorization | SELESAI (14 Nov 2026): Brand Owner (Admin Pusat) mengelola brand & harga global; Owner Mitra HANYA melihat dan mengelola akses outlet miliknya |
| OD-02 | Apakah Manager dapat memilih “Semua Outlet” dan melihat agregat lintas outlet? | Dashboard/laporan | Hanya tampilkan opsi jika backend memberikan izin agregasi |
| OD-04 | Apakah Crew dapat melihat riwayat semua transaksi outlet atau hanya transaksi yang dibuatnya? | Riwayat POS | Default jangan tampilkan riwayat lintas crew tanpa kebutuhan jelas |
| OD-05 | Apakah Manager menggunakan iPhone sebagai perangkat utama, dan versi iOS minimum apa? | UAT dan responsive test | Layout responsif; jangan hardcode untuk satu model iPhone |
| OD-06 | Orientasi tablet Crew wajib landscape atau harus mendukung portrait? | Layout POS | Utamakan landscape, tetap buat fallback portrait |
| OD-07 | Bagaimana aturan review/recovery POS offline saat harga berubah, response sync timeout, atau transaksi tunai sudah diserahkan? | Mencegah selisih harga dan duplikasi | Simpan payload dan ID yang sama; jangan mengubah harga diam-diam; tahan konflik untuk review |
| OD-08 | Apakah ShopeeFood perlu dicatat sebagai payment/source type pada fase berikutnya? | POS/payment model | Tidak masuk MVP sebelum dikonfirmasi; jangan menambahkan diam-diam |
| OD-09 | Bagaimana menangani transaksi batal, refund, salah input, dan pembatalan setelah bayar? | Keuangan dan audit trail | SELESAI (14 Nov 2026): Transaksi ditandai CANCELLED tanpa dihapus fisik; alasan wajib; riwayat di OrderStatusHistory; pembayaran REFUNDED; waste dicatat jika minuman terbuang |
| OD-10 | Apakah ada diskon, pajak, service fee, atau split payment? | Kalkulasi total | SELESAI (14 Nov 2026): Split payment Cash + QRIS diizinkan dengan validasi total pas; diskon/pajak belum ada di MVP |
| OD-11 | Apa definisi resmi omzet, pemasukan kas, saldo, HPP, laba, dan profit sharing? | Laporan keuangan | Tampilkan nilai faktual yang tersedia; jangan label “laba bersih” tanpa definisi lengkap |
| OD-12 | Apakah semua produk memiliki resep per ukuran dan topping? Apa unit/takarannya? | Auto-deduction stock POS | SELESAI (14 Nov 2026): Resep minuman dikelola terpusat oleh Admin Pusat (Brand Owner) per produk & varian ukuran; transaksi POS memotong stok bahan baku outlet secara otomatis |
| OD-13 | Detail transfer fisik antar-outlet: dispatch, receipt, parsial, dan penutupan? | Stock transfer dan stock movement | Transfer fisik ditunda untuk pilot. Permintaan internal outlet aktif tersedia; Manager approve/reject, approval tidak sama dengan penerimaan dan tidak mengubah saldo |
| OD-14 | Apakah penerimaan stok dari gudang pusat termasuk MVP atau hanya stok antar-outlet? | Stock screens | Permintaan pilot ditujukan untuk pemenuhan internal outlet yang sama; source gudang pusat dan integrasinya tetap perlu konfirmasi |
| OD-15 | Apakah Manager boleh mengubah master produk/harga atau membership selain mengelola akun Crew pada outlet berwenang? | Admin screens dan least privilege | SELESAI (14 Nov 2026): Master produk & harga hanya dikelola Admin Pusat / Brand Owner. Akses staf outlet dikelola Owner Mitra |
| OD-17 | Kategori pengeluaran resmi apa saja? | Expense form dan report | Kelola dari backend/master data; jangan hardcode daftar final |
| OD-18 | Apakah nilai stok/waste harus memakai pecahan (gram/ml) atau unit utuh (kaleng/cup)? | Input validation | Ikuti satuan setiap inventory item dari backend |
| OD-19 | Cara membuka auto-lock 5 menit (login ulang, PIN, biometrik) dan apa tampilan lock screen? | Privasi dan UX | Kunci tampilan; jangan mengasumsikan biometrik tersedia atau mengubah kredensial tanpa keputusan |
| OD-20 | Bagaimana mendeteksi “app ditinggalkan” untuk batas session Manager/Owner 15 menit (background, force-close, atau inactivity)? | Session lifecycle dan server revocation | Definisikan sinyal lifecycle/heartbeat; server tetap enforcement point |
| OD-21 | Apa respons ketika active session limit tercapai, dan bagaimana menghitung cap untuk user dengan beberapa role? | Mencegah lockout atau privilege downgrade | Jangan silently revoke sesi lama sebelum aturan diberi keputusan |
| OD-22 | Retensi, perlindungan/enkripsi, backup, dan pembersihan antrean SQLite saat logout, ganti akun, atau perangkat hilang? | Proteksi data operasional lokal | Minimalkan data; jangan simpan credential/token di SQLite; tentukan cleanup sebelum produksi |
| OD-23 | Siapa, dengan bukti apa, dan alur/status apa yang menyelesaikan QRIS `PENDING_RECONCILIATION`? | Pembayaran offline bukan settlement terverifikasi | SELESAI (14 Nov 2026): Crew memeriksa aplikasi merchant, lalu memverifikasi via tombol POS yang mencatat timestamp dan user ID verifikator menjadi `LUNAS` |
| OD-24 | Apakah harga lintas outlet memang global, bagaimana histori/effective date-nya, atau harga berbeda per outlet? | Katalog, transaksi offline, schema | SELESAI (14 Nov 2026): Harga produk ditetapkan secara global/sentral oleh Admin Pusat (Brand Owner) untuk seluruh outlet |
| OD-25 | Apa workflow ketika catalog price berubah sebelum transaksi offline tersinkron dan bagaimana perlakuan uang tunai yang sudah diterima? | Integritas harga/penjualan | Konflik masuk review; jangan repricing diam-diam |
| OD-26 | Status sync/retry, backoff limit, dan penanganan kegagalan permanen apa yang tampil pada antrean POS/waste? | Data recovery dan UX | Pertahankan `clientTransactionId` dan payload sama; bedakan queued/syncing/synced/retryable/needs review |
| OD-27 | Apakah antrean offline tetap milik user pencipta setelah logout atau dapat dialihkan ke user lain pada perangkat bersama? | Auditability dan privasi | Jangan sync dengan actor berbeda; identitas session pembuat harus diaudit |
| OD-28 | Berapa lama audit/session/activity dan idempotency records disimpan, siapa yang boleh melihatnya? | Kepatuhan, retensi, keamanan | Jangan mencatat token/secret; retention dan reader scope perlu disetujui |

## C. Ketidaksesuaian dokumen yang harus diperbaiki

1. Tabel kebutuhan fungsional proposal versi lama menyebut Crew dan Manager dapat mencatat pengeluaran. Keputusan role terbaru untuk implementasi adalah Manager saja. Perbarui KF-05, use case, sequence diagram, wireframe, dan matriks hak akses agar konsisten.
2. Proposal lama menyebut beberapa opsi pembayaran termasuk ShopeeFood, sedangkan batasan proposal yang lebih baru membatasi MVP pada pencatatan Cash/QRIS dan tidak mengintegrasikan delivery/payment gateway. Pakai Cash/QRIS untuk MVP sampai ada keputusan baru.
3. Beberapa dokumen lama menggunakan istilah “Net Profit”/“Laba”. Jangan implementasikan istilah itu sebelum komponen perhitungan dan definisi akuntansinya tervalidasi.
4. Proposal pilot menyebut satu outlet Rumbai; kebutuhan arsitektur terbaru menyatakan aplikasi harus mendukung banyak outlet. Gunakan desain multi-outlet, tetapi data uji dan UAT dibatasi pada Rumbai.
5. Semua session setting lama 30 hari digantikan oleh kebijakan role-based tanggal 13 November 2026. Implementasi auth sudah menerapkan cap sesi, idle timeout, rotasi refresh token, dan auto-lock mobile; sisa terbukanya hanya sinyal app-abandon Manager/Owner (OD-20, OD-21).
6. Offline support bukan offline penuh: POS/waste saja boleh masuk queue SQLite; transfer dan penyesuaian stok harus online. QRIS offline harus pending reconciliation.
7. Harga global bukan keputusan final; tunggu konfirmasi Seroo sebelum menetapkan aturan final atau schema.

## D. Aturan perubahan keputusan

- Catat keputusan baru di bagian A dengan status dan tanggal.
- Ubah PRD, screen flow, API contract, dan tests jika keputusan berdampak ke lebih dari satu bagian.
- Jangan hanya mengubah label UI jika backend permission/model belum menyesuaikan.
- Jika dua sumber bertentangan, sebutkan konflik dan minta keputusan; jangan memilih diam-diam.
- Keputusan teknis/bisnis di Open Decisions adalah target dokumentasi, bukan bukti kode, API, atau migration sudah tersedia.
