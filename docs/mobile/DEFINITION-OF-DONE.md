# Definition of Done — Mobile

Satu fitur mobile dianggap selesai jika seluruh poin relevan berikut terpenuhi.

## Product and permission

- [ ] Sesuai PRD dan role yang ditetapkan.
- [ ] Outlet context jelas pada layar yang menampilkan data operasional/keuangan.
- [ ] Tidak ada hak akses yang hanya diamankan dengan menyembunyikan tombol.
- [ ] Tidak ada business rule atau endpoint yang dikarang.
- [ ] Akun bersifat perorangan; provisioning MVP Administrator-only; Manager account management hanya fitur masa depan dengan outlet-scoped permission.

## UI and interaction

- [ ] Loading, empty, error, success, dan disabled states tersedia sesuai kebutuhan.
- [ ] Form memiliki label dan pesan validasi.
- [ ] Aksi submit mencegah klik ganda.
- [ ] Aksi berisiko memiliki konfirmasi.
- [ ] Touch target, safe area, keyboard, dan layout responsif diperiksa.
- [ ] Status tidak hanya dibedakan dengan warna.

## Data and security

- [ ] Tidak ada secret/token/password yang ditulis di source code.
- [ ] Tidak ada akses langsung mobile ke database.
- [ ] Nilai uang dan tanggal mengikuti kontrak backend.
- [ ] Write operation tidak memiliki retry buta.
- [ ] POS/waste offline menggunakan Expo SQLite, stable `clientTransactionId`, idempotent retry, status sync terpisah, dan acknowledgement server.
- [ ] QRIS offline berstatus `PENDING_RECONCILIATION`; transfer/penyesuaian stok diblokir saat offline.
- [ ] Session cap, auto-lock, idle timeout, dan expiry per role diverifikasi pada backend dan UI; local timer bukan satu-satunya enforcement.
- [ ] Queue lokal tidak menyimpan password/token/secret; logout/account switch tidak mencampur antrean antar-user.
- [ ] Konflik harga offline ditangani eksplisit, tidak direprice diam-diam. Harga global belum dianggap final sebelum konfirmasi Seroo.
- [ ] Tidak ada data contoh yang tampil sebagai data produksi.

## Code quality

- [ ] JavaScript konsisten; tidak memperkenalkan TypeScript tanpa keputusan baru.
- [ ] Komponen dan service mengikuti pola repo.
- [ ] Tidak menambah package yang tidak diperlukan.
- [ ] Tidak ada perubahan tak terkait.
- [ ] Tidak meninggalkan `console.log` untuk data sensitif.

## Verification

- [ ] Pemeriksaan yang tersedia dijalankan dan hasilnya dilaporkan.
- [ ] Screen diuji pada ukuran perangkat yang relevan.
- [ ] Jika menyentuh API, diuji terhadap backend yang benar atau mock yang ditandai jelas.
- [ ] Jika tidak dapat diuji, tulis alasan dan langkah verifikasi manual.
- [ ] File yang berubah dan risiko yang belum terselesaikan dilaporkan.


## Anti-AI-slop review

- [ ] Tidak ada tombol/fitur palsu, dead control, placeholder tak terdokumentasi, atau mock data yang terlihat seperti data produksi.
- [ ] Tidak ada dependency, abstraksi, atau komponen generik yang tidak punya kebutuhan jelas.
- [ ] UI konsisten dengan Design System dan alur kerja Seroo, bukan template generik.
- [ ] Hasil review AI quality/maintainability dilakukan untuk perubahan besar atau UI yang dihasilkan AI.

## Security review

- [ ] Tidak ada hardcoded secret, token, password, atau database credential.
- [ ] Token/session disimpan sesuai secure-storage policy yang telah diverifikasi.
- [ ] Role, outlet membership, dan resource authorization diperiksa oleh backend.
- [ ] Tidak ada data sensitif pada logs, mock fixtures, cache yang tertinggal setelah logout, atau screenshot evidence.
- [ ] Security checklist relevan diperiksa; temuan P0/P1 diselesaikan atau risk acceptance dicatat.
- [ ] Audit code statis tidak diklaim sebagai penetration test.

## Accessibility and release quality

- [ ] Checklist `ACCESSIBILITY-UX-QA.md` diperiksa.
- [ ] `TEST-STRATEGY.md` menentukan skenario dan evidence untuk fitur.
- [ ] Uji fisik Crew pada tablet Android dilakukan sebelum menyatakan siap UAT/release.
