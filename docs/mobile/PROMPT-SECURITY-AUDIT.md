# Prompt Codex — Mobile Security Audit (read-only)

Jalankan dari root repository. Audit ini read-only; jangan mengubah file, memasang package, menampilkan secret, menjalankan migration, atau melakukan pengujian destruktif.

```text
Baca AGENTS.md, mobile/AGENTS.md, docs/mobile/SECURITY-BASELINE.md, docs/mobile/SECURITY-AUDIT-CHECKLIST.md, docs/mobile/OPEN-DECISIONS.md, dan docs/mobile/API-CONTRACT.md.

Lakukan read-only security review pada folder mobile dan titik integrasinya dengan backend yang tersedia. Jangan tampilkan isi .env, token, password, API key, private key, database URL, atau data pengguna. Jangan menjalankan serangan aktif terhadap sistem eksternal atau produksi.

Periksa setidaknya:
1. Hardcoded secrets, EXPO_PUBLIC_* misuse, logs, source maps/build config yang berisiko.
2. Token/session storage, logout, expired session, auth navigation.
3. Role-based UI versus server-side authorization; identifikasi potensi IDOR/BOLA pada outlet/resource IDs.
4. API client, HTTPS configuration, timeout, retry behavior, error leakage.
5. Data sensitif di cache/state/recent screens setelah logout atau account switch.
6. Android/iOS permissions, deep links, debug/release configuration.
7. Dependency inventory dan audit advisories bila npm audit dapat dijalankan read-only.
8. Batas audit: tandai hal backend yang tidak dapat dibuktikan dari mobile sebagai NOT VERIFIED.

Jangan mengklaim backend aman hanya dari pemeriksaan mobile. Jangan auto-fix. Laporkan temuan Critical/High/Medium/Low/Info dengan file/baris, bukti, dampak, rekomendasi, dan status Confirmed/Potential/Not verified. Akhiri dengan daftar prioritas perbaikan.
```
