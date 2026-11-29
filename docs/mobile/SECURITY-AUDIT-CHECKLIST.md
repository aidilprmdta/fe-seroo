# Mobile Security Audit Checklist — Seroo

Checklist ini untuk static review dan pengujian terbatas dengan izin. Audit mobile tidak otomatis membuktikan backend aman.

## A. Secrets and repository
- [ ] Tidak ada password, API key, access/refresh token, database URL, atau private key di source.
- [ ] `.env`, keystore, provisioning profile, signing credential, dan file lokal sensitif tidak ikut Git.
- [ ] Tidak ada secret yang dipindahkan ke `EXPO_PUBLIC_*`.
- [ ] Tidak ada secret atau response sensitif di `console.log`, crash report, atau analytics.

## B. Authentication and session
- [ ] Token sensitif tidak disimpan plaintext/AsyncStorage.
- [ ] Secure storage digunakan sesuai mekanisme backend dan platform.
- [ ] Logout menghapus session lokal.
- [ ] Expired/invalid token ditangani tanpa loop atau layar bocor.
- [ ] Tidak ada akses ke screen protected setelah logout.
- [ ] Auto-lock 10 menit berlaku pada semua role dan tidak hanya menutup satu screen sementara.
- [ ] Crew session dibatasi maksimal 1 dan absolute 12 jam; Manager/Owner maksimal 2 serta retention app-abandon 15 menit; server idle timeout 30 menit. Verifikasi enforce di backend, bukan hanya timer client.
- [ ] Setiap Crew/Manager/Owner memakai akun pribadi; MVP provisioning tidak memberi jalur self-signup.

## C. Authorization / IDOR / outlet isolation
- [ ] Crew tidak dapat membuat expense.
- [ ] Owner tidak dapat melakukan operasi write.
- [ ] Crew tidak dapat mengakses outlet lain dengan mengubah parameter.
- [ ] Manager hanya dapat memilih outlet dari membership yang diberikan server.
- [ ] Resource ID yang ditebak/diubah ditolak server bila tidak berwenang.
- [ ] Akses langsung melalui deep link tidak melewati authorization.

## D. API and data handling
- [ ] Mobile hanya berkomunikasi melalui API backend.
- [ ] Production menggunakan HTTPS.
- [ ] Tidak ada bypass TLS/certificate validation.
- [ ] Write request tidak diulang secara buta setelah timeout.
- [ ] POS/waste offline memakai satu `clientTransactionId` stabil dan payload sama untuk retry; server idempotency telah diuji.
- [ ] Status lokal queue dibedakan dari konfirmasi server dan status bisnis.
- [ ] QRIS offline tidak pernah ditampilkan sebagai terverifikasi/lunas sebelum reconciliation.
- [ ] Transfer dan penyesuaian stok tidak dapat dikirim atau diantrikan saat offline.
- [ ] SQLite/outbox tidak memuat credential/token/secret; data protection, retention, account switching, logout, dan perangkat hilang diuji.
- [ ] Perubahan harga katalog saat offline tidak mengubah transaksi yang sudah dicatat/dibayar tanpa review/otorisasi.
- [ ] Nominal, stok, dan tanggal tidak diubah dengan perhitungan client sebagai sumber kebenaran.
- [ ] Pesan error tidak membocorkan detail internal.

## E. Platform and dependency
- [ ] Android permissions sesuai kebutuhan fitur.
- [ ] iOS permissions (jika target iOS) sesuai kebutuhan fitur.
- [ ] Deep links dan external intents divalidasi.
- [ ] Dependency baru punya alasan, versi, dan pemeliharaan yang jelas.
- [ ] Jalankan `npm audit`/alat dependency audit yang tersedia; review temuan, jangan auto-fix massal.
- [ ] Debug configuration tidak masuk release build.

## F. Business data and privacy
- [ ] Data laporan keuangan hanya muncul untuk role/outlet yang diizinkan.
- [ ] Data demo/fixture diberi label.
- [ ] Tidak menampilkan informasi outlet lain pada cache, recent screens, atau state yang tertinggal setelah ganti akun.
- [ ] Logout/account switch membersihkan data sensitif yang tidak boleh dipakai sesi berikutnya.
- [ ] Pending outbox setelah logout/account switch tidak sync dengan identitas user lain dan tidak hilang diam-diam.

## G. Scope and limitations
- [ ] Bedakan pemeriksaan mobile, pemeriksaan backend, dan pengujian API.
- [ ] Semua temuan yang belum dapat diverifikasi diberi status `Not verified`.
- [ ] Tidak melakukan destructive test tanpa izin.
- [ ] Tidak menyebut audit sebagai penetration test jika hanya code review/checklist.
