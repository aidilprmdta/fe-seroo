# AI Code Quality & Anti-Slop Standard — Seroo Mobile

Dokumen ini menjadi quality gate untuk kode dan UI yang dibuat manusia maupun AI. Tujuannya bukan mengejar banyaknya kode, tetapi menghasilkan aplikasi yang konsisten, dapat dipahami, aman, dan sesuai proses bisnis Seroo.

## 1. Definisi AI slop dalam proyek ini

Anggap hasil sebagai AI slop bila ditemukan satu atau lebih kondisi berikut:

- UI generik hasil template yang tidak mencerminkan alur kasir tablet Seroo.
- Tombol, menu, filter, tab, atau form yang terlihat berfungsi tetapi tidak memiliki aksi nyata atau state yang jelas.
- Data dummy, angka omzet, transaksi, outlet, stok, atau nama pengguna yang tampil seolah data produksi.
- Komponen besar dan berulang, duplikasi logika, helper abstrak tanpa kebutuhan, atau arsitektur berlebihan untuk satu fitur sederhana.
- Dependency baru ditambahkan hanya karena AI menyukainya, bukan karena kebutuhan yang terukur.
- Kode yang tidak konsisten dengan pola repo, nama variabel kabur, komentar berlebihan, atau fungsi yang tidak digunakan.
- `try/catch` kosong, error disembunyikan, `console.log` berisi data sensitif, atau fallback yang membuat kegagalan tampak sukses.
- Validasi yang hanya ada di UI sementara server dianggap dapat dipercaya.
- Angka total, nominal uang, status transaksi, atau stok dihitung sendiri di client padahal sumber kebenarannya backend.
- Placeholder seperti `TODO`, `Coming soon`, alert generik, atau mock API dibiarkan tanpa label dan tanpa dijelaskan.
- Layar tampak menarik pada satu screenshot tetapi tidak menangani loading, empty, error, keyboard, safe area, ukuran tablet, atau aksesibilitas.

## 2. Aturan implementasi

1. Pahami kebutuhan dan acceptance criteria sebelum coding.
2. Audit pola yang sudah ada; jangan mengganti struktur hanya karena preferensi agent.
3. Implementasikan satu vertical slice yang kecil: layar, state, validasi, API, error handling, dan test terkait.
4. Gunakan komponen reusable bila benar-benar dipakai ulang, bukan membuat design system besar sebelum kebutuhan muncul.
5. Semua kontrol interaktif harus memiliki aksi yang benar, state disabled/loading, dan feedback.
6. Pisahkan screen, reusable components, API service, dan utilitas sesuai kebutuhan nyata.
7. Jangan memasukkan mock data ke jalur produksi. Fixture harus berada di lokasi test/demo dan diberi label.
8. Pertahankan istilah bisnis yang konsisten: omzet/penjualan, pengeluaran, stok, waste, bukan istilah keuangan yang belum disepakati.
9. Jangan mengklaim fitur selesai bila hanya UI statis.
10. Jangan membuat komentar yang menjelaskan hal yang sudah jelas. Tulis komentar untuk alasan atau aturan bisnis yang tidak jelas dari kode.
11. API client wajib berupa class yang `extends` `BaseApiClient` dengan factory `createXApi({ request })`; jangan lagi membuat objek literal berisi method. Layar (React) dan route backend (Hono) tetap fungsional, bukan class.

## 3. Standar UI anti-template

- Crew POS harus touch-first, efisien untuk transaksi berulang, dan mengutamakan keterbacaan katalog/keranjang.
- Layout tablet Crew harus diuji pada ukuran nyata dan tidak sekadar memperbesar layout smartphone.
- Manager dan Owner harus menampilkan konteks outlet/periode dengan jelas.
- Gunakan design tokens dari `DESIGN-SYSTEM.md`; jangan menambahkan warna, radius, shadow, atau typography acak pada setiap layar.
- Setiap layar memiliki hierarchy yang jelas, bukan semua elemen diberi card.
- Gunakan bahasa Indonesia yang singkat, operasional, dan spesifik. Hindari microcopy generik seperti “Oops! Something went wrong” bila dapat memberi instruksi yang berguna.
- Jangan menggunakan emoji sebagai pengganti ikon produk/UI secara sembarangan.
- Status harus memiliki teks atau label; jangan mengandalkan warna saja.

## 4. Review sebelum menyatakan selesai

Jalankan review berikut:

- Apakah setiap elemen punya fungsi nyata?
- Apakah UI mengikuti alur kerja Crew/Manager/Owner yang disetujui?
- Apakah data berasal dari API atau fixture yang diberi label?
- Apakah ada duplikasi, abstraksi berlebihan, dependency tak perlu, atau dead code?
- Apakah error benar-benar terlihat dan dapat ditindaklanjuti?
- Apakah permission dan outlet scope tetap aman bila route/parameter dimanipulasi?
- Apakah layout diuji pada tablet Android dan ukuran mobile yang relevan?
- Apakah hasil bisa dipahami developer lain tanpa penjelasan dari AI pembuatnya?

## 5. Output review AI quality

Laporkan temuan dengan format:

| Severity | File/area | Temuan | Dampak | Perbaikan yang disarankan |
|---|---|---|---|---|

Severity: `P0` blocker/data integrity/security; `P1` kualitas atau UX penting; `P2` polish/maintainability. Sertakan bukti file/baris bila tersedia. Jangan mengubah file selama audit read-only.
