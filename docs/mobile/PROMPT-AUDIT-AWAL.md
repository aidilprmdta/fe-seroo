# Prompt pertama untuk Codex — audit mobile read-only

Salin prompt ini ke sesi Codex baru dari root repository `sero-system`:

```text
Baca AGENTS.md, mobile/AGENTS.md, docs/mobile/PRD.md, docs/mobile/ARCHITECTURE.md, docs/mobile/SCREEN-FLOW.md, docs/mobile/API-CONTRACT.md, dan docs/mobile/OPEN-DECISIONS.md.

Lakukan AUDIT READ-ONLY terhadap folder mobile. Jangan mengubah, membuat, menghapus, atau memformat file apa pun. Jangan install package dan jangan menjalankan migration/database command.

Periksa:
1. Struktur folder dan entry point Expo.
2. Versi Expo, React Native, Expo Router, dan dependency yang benar-benar terpasang dari package.json/package-lock.json.
3. Apakah konfigurasi Expo Router sesuai dengan struktur route yang ada.
4. Apakah project menggunakan JavaScript, bukan TypeScript.
5. Apakah ada konfigurasi API URL dan apakah ada secret yang berisiko terekspos (jangan menampilkan isi secret).
6. Apakah ada implementasi auth/session atau API client.
7. Kesenjangan project saat ini dibanding PRD dan arsitektur.
8. Perintah pemeriksaan yang aman untuk dijalankan (misalnya npx expo-doctor). Jangan install atau memperbaiki apa pun.

Laporkan:
- Ringkasan kondisi saat ini.
- File/folder penting yang ditemukan.
- Versi aktual dependency utama.
- Daftar gap yang diprioritaskan P0/P1/P2.
- Perintah verifikasi yang berhasil/gagal (jalankan hanya pemeriksaan read-only yang tidak mengubah file).
- Rencana langkah berikutnya yang paling kecil dan aman.

Jangan mulai implementasi fitur. Jika ada keputusan produk atau API yang belum jelas, rujuk OPEN-DECISIONS.md dan ajukan pertanyaan yang spesifik.
```
