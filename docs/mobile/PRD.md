# Product Requirements Document (PRD)
# Aplikasi Mobile Teh Tarik Seroo

- Status: Draft kerja untuk pengembangan MVP/pilot
- Versi: 1.0
- Tanggal: 12 November 2026
- Amendment: 13 November 2026 — individual accounts, role-based session limits, online-first limited offline support, and offline sync requirements added. Business decisions remain subject to `OPEN-DECISIONS.md`.
- Platform: Android dan iOS melalui React Native + Expo
- Bahasa UI awal: Bahasa Indonesia

## 1. Ringkasan produk

Aplikasi mobile Seroo adalah aplikasi internal untuk membantu pencatatan penjualan minuman, pemantauan persediaan, pelaporan waste, pencatatan pengeluaran, dan pemantauan laporan operasional/keuangan. Aplikasi memakai satu codebase dengan tampilan dan hak akses berbeda sesuai role pengguna: Crew, Manager, dan Owner.

Crew menggunakan tablet Android di outlet untuk mencatat pesanan secara cepat. Manager membutuhkan aplikasi mobile untuk memantau dan mengelola beberapa outlet. Owner memperoleh ringkasan dan laporan secara read-only sesuai outlet yang menjadi kewenangannya. Sistem dirancang untuk banyak outlet, sedangkan implementasi awal dan UAT dibatasi pada satu outlet pilot di Rumbai/Jalan Sekolah.

Aplikasi mobile adalah client. Validasi bisnis, autentikasi, otorisasi role/outlet, kalkulasi transaksi, dan konsistensi stok harus dipastikan oleh backend. Mobile tidak terhubung langsung ke PostgreSQL.

Arsitektur MVP bersifat online-first dengan offline support terbatas: POS dan waste dapat disimpan sementara lokal menggunakan Expo SQLite, lalu disinkronkan dengan ID transaksi client yang stabil dan idempotensi server-side. Transfer dan penyesuaian stok memerlukan koneksi online. Data yang hanya masuk antrean lokal belum merupakan konfirmasi server.

## 2. Latar belakang dan masalah

Berdasarkan proposal dan wawancara yang tersedia:

1. Sebagian outlet mencatat penjualan dengan buku/turus, sedangkan sebagian lain memakai aplikasi kasir yang berbeda. Metode pencatatan tidak seragam.
2. Pencatatan manual dapat terlewat ketika outlet ramai sehingga rekap penjualan berisiko tidak sesuai.
3. Pengeluaran operasional seperti es batu, air galon, listrik, dan pembelian bahan darurat dicatat terpisah sebelum direkap.
4. Pencatatan stok masuk dan penggunaan bahan dapat mengalami kesalahan input.
5. Bahan atau minuman yang terbuang tidak selalu tercatat sehingga pemantauan waste dan penggunaan bahan menjadi sulit.
6. Keterlambatan pasokan dapat mendorong pembelian darurat atau peminjaman stok antar-outlet.
7. Rekap harian/bulanan masih membutuhkan pemindahan data manual.

Sistem membantu menertibkan data yang dimasukkan. Sistem tidak dapat menjamin semua transaksi yang tidak dimasukkan akan terdeteksi dan tidak otomatis membuktikan kecurangan.

## 3. Tujuan produk

- Mempercepat dan menertibkan pencatatan pesanan minuman melalui POS tablet.
- Mengurangi kesalahan hitung subtotal dan total transaksi dengan kalkulasi terpusat.
- Memusatkan pencatatan waste, perubahan persediaan, permintaan stok, dan pengeluaran operasional.
- Menyajikan ringkasan penjualan dan pengeluaran per outlet dan periode.
- Menyediakan pembatasan data dan tindakan sesuai role serta keanggotaan outlet.
- Menguji kesesuaian alur aplikasi di satu outlet pilot sebelum memperluas penggunaan.

## 4. Bukan tujuan / batasan

- Bukan pengganti otomatis seluruh sistem yang saat ini digunakan oleh semua outlet.
- Tidak mengintegrasikan atau menyinkronkan transaksi dengan Majo POS pada MVP.
- Tidak melakukan settlement otomatis QRIS atau terhubung ke payment gateway.
- Tidak mengintegrasikan ShopeeFood, GoFood, atau layanan pesan antar pada MVP.
- Tidak menyediakan akuntansi lengkap, payroll, pajak, atau perhitungan profit sharing kecuali aturan dan kebutuhan tersebut disepakati sebagai scope terpisah.
- Tidak menjanjikan deteksi fraud otomatis.
- Tidak menyediakan offline penuh. MVP hanya mendukung queue lokal terbatas untuk POS dan waste; transfer dan penyesuaian stok harus online.

## 5. Pengguna dan perangkat

| Pengguna | Kebutuhan | Perangkat sasaran |
|---|---|---|
| Admin Pusat / Brand Owner | Mengatur katalog menu, varian ukuran, add-on, dan harga jual seluruh outlet secara sentral; mengelola akun Owner Mitra, Manager, dan Crew | Tablet / Mobile responsif |
| Owner Mitra | Melihat ringkasan penjualan, pengeluaran, stok, dan laporan di outlet miliknya; mengelola penugasan staf (Crew dan Manager) outlet | Mobile responsif (Android/iOS) |
| Manager | Memilih outlet yang diizinkan, memantau penjualan, mencatat pengeluaran, mengelola stok, mencatat waste, closing harian/bulanan | Mobile responsif |
| Crew | Input pesanan POS dengan cepat, melihat stok outlet, mengajukan stok, mencatat waste harian pribadi | Tablet Android; layout tablet-first |

Satu aplikasi menggunakan role-aware navigation. Akun dapat memiliki keanggotaan pada satu atau beberapa outlet dengan role yang ditetapkan per outlet.

Setiap pengguna memiliki akun pribadi; akun bersama dilarang. Admin Pusat mengatur produk dan harga secara global; Owner Mitra mengelola akses staf (Crew dan Manager) di outlet miliknya.

Pembuatan akun baru hanya dapat dilakukan Admin Pusat dan setiap akun dibuat untuk outlet aktif. Owner Mitra, Manager, dan Crew tidak dapat membuat akun pada MVP; penugasan akun yang sudah ada oleh Owner Mitra tidak membuat identitas/login baru.

## 6. Matriks hak akses MVP

Matriks ini mengikuti pembagian hak akses terbaru hasil wawancara 14 November 2026 yang memisahkan kewenangan Brand Owner (Pusat) dan Owner Mitra.

| Fungsi | Crew | Manager | Owner Mitra | Admin Pusat (Brand Owner) |
|---|:---:|:---:|:---:|:---:|
| Login / logout | Ya | Ya | Ya | Ya |
| Membuat transaksi POS | Ya | Tidak | Tidak | Tidak |
| Melihat laporan keuangan outlet | Tidak | Ya | Ya (Outlet Milik) | Ya (Lintas Outlet) |
| Mencatat pengeluaran kas | Tidak | Ya | Tidak | Tidak |
| Melakukan closing & reopen | Tidak | Ya | Tidak | Tidak |
| Mengelola master produk & harga | Tidak | Tidak | Tidak | Ya (Pusat/Sentral) |
| Membuat akun Owner Mitra, Manager, Crew | Tidak | Tidak | Tidak | Ya (outlet aktif) |
| Mengelola staf (Crew & Manager) | Tidak | Tidak | Ya (Outlet Milik) | Ya (Semua Outlet) |
| Mengajukan & proses stok | Ya | Ya | Tidak | Monitoring |
| Mencatat waste operasional | Ya (Pribadi) | Ya (Outlet) | Monitoring | Monitoring |

Catatan: aturan final untuk detail riwayat Crew dan visibilitas waste oleh Owner tetap perlu dikunci. Untuk MVP, Admin Pusat dapat mereset password akun Owner Mitra, Manager, dan Crew; tidak ada reset melalui email/OTP.

## 7. Ruang lingkup fitur MVP

### 7.1 Autentikasi dan pemilihan konteks outlet

- Pengguna login menggunakan kredensial yang disediakan sistem.
- Aplikasi memperoleh profil, role, dan daftar outlet yang diizinkan dari backend.
- Jika pengguna hanya memiliki satu outlet, aplikasi dapat menetapkannya sebagai konteks aktif.
- Jika pengguna memiliki beberapa outlet, aplikasi menyediakan pemilih outlet sesuai kewenangan.
- Aplikasi menampilkan role dan outlet aktif agar pengguna sadar konteks data yang sedang dibuka.
- Logout menghapus sesi/token lokal sesuai mekanisme autentikasi backend.
- Access JWT memiliki TTL 15 menit; refresh token opaque dirotasi dan disimpan sebagai hash di backend. Jumlah active session maksimal: Crew 1, Manager/Owner 2.
- Auto-lock terjadi setelah 10 menit tidak aktif untuk semua role. Server idle timeout 30 menit. Batas Crew adalah absolute 12 jam; Manager/Owner dipertahankan maksimal 15 menit setelah aplikasi ditinggalkan, lalu memerlukan pemulihan/re-auth sesuai kontrak final.
- Setiap user memiliki session dan aktivitas yang dapat diaudit; mobile tidak memasukkan token/password ke SQLite atau antrean sinkronisasi.
- Admin Pusat dapat mereset password akun Owner Mitra, Manager, dan Crew melalui konfirmasi pada Manajemen Akun. Password sementara hanya ditampilkan sekali, lalu wajib diganti sebelum dashboard atau fitur operasional dapat digunakan.
- Setiap pengguna dapat mengganti password sendiri dari Profil setelah mengisi password lama dan password baru. Backend menyimpan hash Argon2id dan mencabut session lain.

Kriteria penerimaan:
- Pengguna tanpa sesi tidak dapat membuka layar terproteksi.
- Pengguna hanya dapat memilih outlet dari daftar yang diberikan backend.
- Respons unauthorized mengembalikan pengguna ke alur autentikasi secara aman.
- Batas session dan aktivitas audit diberlakukan oleh backend; auto-lock lokal tidak menggantikan idle/expiry enforcement server.
- Akun dibuat Administrator pada MVP dan setiap Crew/Manager/Owner menggunakan identitas pribadi.
- Reset password memerlukan otorisasi Admin Pusat di backend, tidak mengubah role/outlet/status, mencabut session lama, dan menghasilkan audit tanpa credential/token.
- Password sementara tidak dapat dipakai untuk mengakses dashboard sebelum diganti; akun nonaktif tetap tidak dapat login.

### 7.2 POS Crew

- Menampilkan katalog produk minuman aktif.
- Memilih varian ukuran, sekurangnya Medium dan Large bila tersedia di master data.
- Memilih add-on/topping yang tersedia.
- Mengatur kuantitas item.
- Menampilkan keranjang, subtotal, dan total.
- Mencatat metode pembayaran Cash atau QRIS.
- Harga katalog lintas outlet belum dikonfirmasi oleh Seroo; jangan memperlakukan harga global sebagai keputusan final.
- Mengonfirmasi transaksi sebelum dikirim.
- Menampilkan hasil transaksi dan nomor/identitas transaksi dari backend.
- Mencegah pengiriman ganda saat request sedang diproses.
- POS dapat disimpan sementara di Expo SQLite ketika offline. Setiap logical transaction dibuat dengan `clientTransactionId` unik sekali dan tetap sama untuk retry/restart. Queue menampilkan status lokal, sync, sukses server, atau perlu tindakan.
- QRIS yang dicatat saat offline diberi status `pending reconciliation`; aplikasi tidak boleh menyebutnya lunas/terverifikasi dan menunggu proses rekonsiliasi yang disahkan.
- Server memvalidasi ulang harga katalog saat sync. Perubahan harga tidak boleh diam-diam mengubah transaksi yang sudah dicatat/dibayar; kebijakan konflik harga perlu diputuskan.

Aturan:
- Harga resmi dan total akhir harus diverifikasi/dihitung backend. Angka yang ditampilkan client bersifat preview sampai backend mengonfirmasi.
- Item transaksi perlu menyimpan snapshot nama/varian/harga saat transaksi agar perubahan harga master tidak mengubah histori.
- Transaksi berstatus batal/refund, diskon, pajak, service fee, dan split payment belum termasuk sampai dikonfirmasi.
- QRIS hanya merupakan pilihan metode pembayaran yang dicatat, bukan bukti settlement otomatis.

Kriteria penerimaan:
- Crew dapat menyusun pesanan dengan produk, ukuran, jumlah, dan add-on.
- Total yang ditampilkan setelah konfirmasi sama dengan nilai resmi dari backend.
- Ketika request gagal, keranjang tidak dibersihkan seolah-olah transaksi berhasil.
- Tombol bayar tidak dapat ditekan berulang saat request berjalan.
- Retry atau sync ulang dengan `clientTransactionId` dan payload yang sama tidak membuat order kedua.
- QRIS offline tetap belum terverifikasi sampai rekonsiliasi berwenang.

### 7.3 Stok dan permintaan stok Crew

- Crew dapat melihat persediaan outlet sesuai hak akses.
- Crew dan Manager dapat membuat permintaan stok internal untuk outlet aktif; item, jumlah, dan catatan disimpan server dengan ID transaksi client yang stabil.
- Crew hanya melihat permintaan miliknya; Manager dapat melihat dan menyetujui/menolak permintaan dalam outlet kewenangannya.
- Permintaan stok online-only pada MVP dan tidak masuk antrean SQLite.
- Persetujuan bukan penerimaan barang, tidak mengubah saldo atau ledger stok, dan tidak boleh disebut transfer selesai. Penerimaan aktual dicatat terpisah sebagai stok masuk.
- Transfer fisik antar-outlet ditunda untuk pilot Rumbai sampai alur dispatch/receipt dikonfirmasi.
- Crew tidak dapat melakukan penyesuaian stok bebas.

Kriteria penerimaan:
- Request selalu terkait ke outlet aktif yang diverifikasi backend; request internal tidak memiliki outlet asal/tujuan.
- Item dan jumlah permintaan tervalidasi.
- Status permintaan ditampilkan sesuai respons backend dan request yang sama tidak dibuat dua kali saat retry.
- Manager hanya dapat memproses request pending pada outlet membership-nya; approval tidak menambah stok.

### 7.4 Pencatatan waste

- Crew dan Manager dapat mencatat bahan/produk yang terbuang.
- Form memuat item/nama, jumlah, satuan, kategori/alasan, tanggal/waktu, dan keterangan opsional.
- Pilihan item dapat merujuk ke data persediaan; pencatatan teks bebas tetap harus mengikuti aturan backend.
- Manager dapat melihat data waste sesuai outlet yang menjadi kewenangannya.
- Keputusan MVP: pencatatan waste tidak mengurangi stok otomatis, termasuk saat item inventaris dipilih. Jangan mengaktifkan pengurangan stok POS sebelum resep dan takaran bahan dikonfirmasi.

Kriteria penerimaan:
- Data tidak dapat dikirim tanpa field wajib.
- Satuan dan kuantitas terlihat jelas sebelum submit.
- Aplikasi menampilkan konfirmasi hasil submit atau pesan error yang bisa ditindaklanjuti.
- Catatan waste dapat disimpan sementara dengan Expo SQLite saat offline, mempunyai `clientTransactionId`, dan hanya dinyatakan tersinkron setelah respons server.

### 7.5 Dashboard dan outlet Manager

- Menampilkan ringkasan per outlet dan periode.
- Menyediakan pemilih outlet sesuai membership.
- Menyediakan pilihan semua outlet hanya jika backend mengizinkan dan mengembalikan agregat tersebut.
- Menampilkan angka ringkasan penjualan, jumlah transaksi, pengeluaran, stok, dan waste sesuai API yang tersedia.
- Menampilkan aktivitas terbaru jika endpoint mendukung.

Kriteria penerimaan:
- Semua kartu dan tabel terikat pada outlet/periode yang sedang dipilih.
- Perubahan outlet atau periode memuat ulang data yang relevan.
- UI menyebutkan outlet/periode aktif untuk mencegah salah membaca laporan.

### 7.6 Pengeluaran Manager

- Manager mencatat pengeluaran operasional untuk outlet yang dipilih.
- Field: kategori dari API, nominal, tanggal, dan keterangan opsional. Kategori `PROVISIONAL` harus ditandai sementara; jangan hardcode kategori final.
- Manager dapat melihat daftar pengeluaran dan mengoreksi atau membatalkan pengeluaran pada outletnya. Koreksi/pembatalan tidak menghapus record dan harus membuat audit before/after, actor, waktu server, serta ID operasi secara atomik.
- Owner hanya membaca daftar dan audit; Crew tidak dapat membuat/mengoreksi/membatalkan.
- Operasi pengeluaran online-only. Timeout tidak dianggap sukses; retry menggunakan client transaction ID dan payload yang sama.
- Ringkasan keuangan harian/bulanan tetap bergantung pada endpoint laporan terpisah.

Kriteria penerimaan:
- Nominal harus positif dan tervalidasi.
- Data dikaitkan ke outlet aktif dan identitas pembuat dari sesi backend; client tidak boleh mengarang `createdById`.
- Koreksi dan pembatalan tidak menghapus histori dan dapat ditelusuri oleh Manager/Owner sesuai scope outlet.
- Setelah berhasil disimpan, daftar diperbarui hanya setelah respons server.

### 7.7 Laporan keuangan Manager dan Owner

- Laporan harian dan bulanan berbasis outlet dan periode.
- Pemasukan berasal dari transaksi POS yang berhasil menurut definisi backend.
- Pengeluaran berasal dari catatan Expense.
- Menampilkan Cash dan QRIS jika API menyediakan pemisahan metode pembayaran.
- Owner hanya membaca ringkasan/laporan yang diizinkan.

Aturan:
- Jangan menjumlahkan setoran/transfer internal sebagai pendapatan baru.
- Jangan menyebut saldo operasional sebagai laba bersih tanpa definisi akuntansi dan komponen biaya yang lengkap.
- Definisi tanggal transaksi, zona waktu, transaksi batal, dan periode tutup buku harus mengikuti backend.

### 7.8 Pengelolaan stok Manager

- Melihat stok per outlet.
- Melihat permintaan stok.
- Menyetujui/menolak permintaan jika diizinkan.
- Mencatat penerimaan/penyesuaian stok sesuai proses backend.
- Permintaan dan penyesuaian stok online-only; keduanya tidak memiliki queue offline dan harus meminta koneksi sebelum dikirim.
- Approval request tidak memperbarui stok. Penerimaan aktual dicatat terpisah sebagai stok masuk.
- Transfer fisik antar-outlet ditunda pada pilot sampai proses dikonfirmasi.
- Melihat riwayat pergerakan stok.
- Stok masuk dan penyesuaian dicatat sebagai StockMovement dan memperbarui saldo dalam transaksi database yang sama.
- Penyesuaian wajib memiliki alasan; saldo outlet tidak boleh menjadi negatif.
- Jangan menampilkan transfer antar-outlet sebagai tersedia/selesai pada pilot.

Kriteria penerimaan:
- UI membedakan stok tersedia, stok masuk, stok keluar, waste, dan penyesuaian.
- Perubahan stok tidak dilakukan hanya dengan mengubah angka di client.
- Status persetujuan dan hasil penerimaan berasal dari backend.

### 7.9 Owner read-only

- Melihat ringkasan usaha/outlet yang diizinkan.
- Melihat laporan harian/bulanan jika endpoint menyediakan.
- Tidak menampilkan tombol create, edit, approve, atau delete.
- Jika suatu data tidak boleh diakses Owner, jangan tampilkan melalui UI dan backend harus menolak akses langsung.

## 8. Navigasi dan informasi arsitektur layar

Detail peta layar ada di `SCREEN-FLOW.md`. Secara konseptual:

- Crew: POS, Keranjang/Checkout, Riwayat (jika diaktifkan), Stok, Permintaan Stok, Waste, Profil.
- Manager: Dashboard, Outlet, Waste, Keuangan Harian, Keuangan Bulanan, Pengeluaran, Stok, Permintaan Stok, Profil.
- Owner: Dashboard, Ringkasan Outlet, Laporan, Profil.

Menu harus dibentuk dari role dan permission backend. Jangan hardcode bahwa semua user Manager memiliki scope seluruh outlet.

## 9. Kebutuhan nonfungsional

### Usability
- Crew POS harus dapat dipakai dengan sentuhan berulang dan cepat.
- Elemen aksi utama memiliki ukuran sentuh minimal sekitar 48x48 dp bila ruang memungkinkan.
- Gunakan label yang jelas; jangan mengandalkan ikon tanpa teks untuk aksi penting.
- Tampilkan loading, empty, error, success, dan disabled states.

### Performance
- Render daftar dan katalog tanpa membuat seluruh layar tersendat.
- Hindari request berulang yang tidak perlu.
- Jangan menampilkan data lama seolah-olah baru; beri indikator refresh/stale bila diperlukan.
- Optimasi gambar dan daftar jika jumlah item meningkat.

### Reliability
- Tampilkan status koneksi dan pesan yang dapat dipahami.
- Offline support terbatas pada penyimpanan sementara POS dan waste di Expo SQLite; aplikasi online-first untuk katalog, auth, finance, dan operasi lain kecuali ditetapkan lain.
- Simpan `clientTransactionId` stabil bersama item queue; retry menggunakan ID dan payload yang sama. Backend harus idempotent dan memberikan status/identitas record hasil sync.
- Queue sekurangnya membedakan queued, syncing, synced, retryable failure, dan needs review/conflict. Status lokal tidak boleh disamakan dengan status bisnis final server.
- Retry transient harus dibatasi/backoff. Validation, authorization, duplicate-payload mismatch, konflik harga, dan kegagalan permanen tidak boleh diulang membabi buta.
- QRIS offline harus tampak `pending reconciliation`; jangan menganggap transaksi sudah dibayar atau settlement terverifikasi.
- Transfer/penyesuaian stok online-only dan tidak di-queue saat offline.

### Security
- Token disimpan menggunakan mekanisme penyimpanan aman yang sesuai platform dan keputusan implementasi.
- Jangan menyimpan password plaintext.
- Tidak ada kredensial database atau API secret di bundle mobile.
- Backend menjadi sumber otorisasi final untuk role dan outlet.
- Hindari data sensitif pada log produksi.

### Accessibility and device support
- Layout Crew berorientasi tablet Android, termasuk landscape jika desain POS menggunakan split view.
- Tampilan Manager/Owner responsif untuk perangkat yang lebih kecil.
- Hormati safe area, ukuran teks sistem, keyboard, dan kontras.
- Uji di perangkat fisik yang tersedia; simulator tidak menggantikan UAT perangkat outlet.

## 10. Integrasi backend

Aplikasi berkomunikasi melalui HTTP API Hono. Kontrak endpoint ditulis di `API-CONTRACT.md` dan harus dicocokkan dengan implementasi backend sebelum dipakai.

- API base URL dikonfigurasi per environment.
- Perangkat fisik Android tidak dapat memakai `localhost` laptop sebagai host API; gunakan alamat LAN laptop atau tunnel dev.
- Semua perhitungan final untuk total transaksi, role, akses outlet, status stok, dan rekap keuangan ditetapkan backend.
- Client mengirim input dan menampilkan hasil, bukan dipercaya sebagai sumber kebenaran.

## 11. Indikator keberhasilan pilot

Nilai ambang numerik belum ditetapkan. UAT minimal mengamati:

1. Crew dapat menyelesaikan transaksi uji dari pemilihan produk sampai hasil transaksi.
2. Total transaksi cocok dengan harga master dan pilihan add-on.
3. Crew dapat mencatat waste dan membuat permintaan stok sesuai hak akses.
4. Manager dapat mencatat, mengoreksi, dan membatalkan pengeluaran dengan audit; Manager dapat memproses permintaan stok internal tanpa perubahan stok pada approval.
5. Manager dapat memantau waste/stok dan membuka laporan outlet Rumbai.
6. Owner dapat membaca pengeluaran/audit tanpa dapat mengubah data.
7. Pengguna dapat menyelesaikan tugas utama tanpa bantuan berulang dan memberi umpan balik terhadap kemudahan penggunaan.
8. Data yang ditampilkan pada mobile konsisten dengan data backend untuk outlet dan periode yang sama.

## 12. Risiko utama

- Aturan bisnis dan hak akses pada dokumen lama belum seluruhnya konsisten.
- API backend belum mencakup ringkasan keuangan harian/bulanan; layar pengeluaran hanya menampilkan data Expense yang dikembalikan API.
- Koneksi jaringan outlet mungkin tidak stabil; offline support terbatas, dan kebijakan konflik harga serta rekonsiliasi QRIS masih perlu detail kontrak.
- Penyimpanan queue lokal menambah risiko perangkat hilang/diakses pihak lain; kontrol retensi, perlindungan database, dan penghapusan data logout perlu dirancang sebelum implementasi.
- Pembatasan jumlah session dan expiry per role perlu memperhitungkan pengguna dengan beberapa membership/role serta perilaku ketika batas session tercapai.
- Rumus penggunaan bahan memerlukan resep, satuan, dan ukuran yang tervalidasi.
- Istilah arus kas, saldo, omzet, HPP, dan laba bersih harus digunakan secara tepat.
- Aplikasi untuk banyak outlet memerlukan isolasi data berdasarkan outlet di backend, bukan sekadar filter UI.

## 13. Prioritas implementasi

### P0 — Fondasi
- Bootstrap aplikasi, routing, theme dasar.
- Login, session, identitas role, outlet context.
- API client, loading/error states.
- Session policy, auto-lock, dan online-first/limited-offline contract.

### P1 — Pilot operasional
- Katalog produk dan POS Crew.
- Checkout Cash/QRIS sebagai metode yang dicatat.
- Pencatatan waste.
- Lihat stok dan permintaan stok internal.
- Antrean lokal POS/waste, idempotent sync, status sinkronisasi, dan pending reconciliation QRIS setelah kontrak API serta storage security disetujui.

### P2 — Monitoring Manager
- Dashboard dan outlet selector.
- Pencatatan, koreksi, pembatalan, dan audit pengeluaran Manager.
- Laporan harian/bulanan.
- Pengelolaan stok dan permintaan.

### P3 — Owner dan penyempurnaan
- Dashboard/laporan read-only Owner.
- Accessibility, responsive polish, UAT, bug fixing.

Prioritas dapat berubah setelah evaluasi waktu dan konfirmasi stakeholder. Jangan mengimplementasikan seluruh P0–P3 sekaligus dalam satu perubahan besar.
