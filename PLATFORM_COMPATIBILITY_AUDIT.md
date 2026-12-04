# PLATFORM_COMPATIBILITY_AUDIT.md — Seroo POS (Web & Android APK)

Tanggal audit: 2026-11-30  
Target: Web Browser (static SPA via Nginx) dan Android APK (EAS Build `preview`)

---

## Status Kesiapan

- **Web build:** **PASS** (`npx expo export --platform web` berhasil menghasilkan `dist/` dengan 48 web bundles & 44 assets)
- **Web runtime:** **NOT TESTED** (belum dijalankan & diuji interaktif di browser terhadap backend staging)
- **Web authentication:** **NOT TESTED** (implementasi `tokenStorage.web.js` + SSR guard terverifikasi statis & unit test, belum diuji live di browser)
- **Web SQLite:** **NOT TESTED** (Web memakai `webRepository.js` & `wasteWebRepository.js` berbasis `localStorage` dengan fallback `Map` in-memory; belum diuji live di browser)
- **Android build:** **BLOCKED** (menunggu konfirmasi URL backend staging aktif di `eas.json` — saat ini masih berisi `https://staging-api.seroo.id/api/v1` yang belum dikonfirmasi aktif)
- **Android runtime:** **NOT TESTED** (belum membangun/menginstal APK baru setelah perubahan konfigurasi)
- **Backend integration:** **NOT TESTED** (belum diuji live terhadap VPS staging / Cloudflare Quick Tunnel pada sesi ini)

---

## 1. Temuan Awal

1. **Autentikasi & Penyimpanan Token:**
   - Native (Android/iOS) menggunakan [tokenStorage.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/src/auth/tokenStorage.js) berbasis `expo-secure-store`.
   - Web sudah memiliki pemisahan platform di [tokenStorage.web.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/src/auth/tokenStorage.web.js) berbasis `window.localStorage` dengan guard `typeof window !== "undefined"` (aman SSR) dan fallback `memoryStore` (`Map`).
   - **Trade-off Keamanan:** `localStorage` pada Web **tidak setara** dengan Android Keystore (`expo-secure-store`) karena dapat dibaca oleh JavaScript satu origin bila terjadi XSS. Penyimpanan via `HttpOnly` cookie tidak dilakukan karena membutuhkan perubahan kontrak autentikasi backend (di luar cakupan).

2. **Offline Outbox (POS & Waste):**
   - Native (Android/iOS): [nativeOutbox.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/src/pos/nativeOutbox.js) (`expo-sqlite`) dan [nativeWasteOutbox.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/src/inventory/nativeWasteOutbox.js) (`expo-sqlite`).
   - Web: [nativeOutbox.web.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/src/pos/nativeOutbox.web.js) (`webRepository.js`) dan [nativeWasteOutbox.web.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/src/inventory/nativeWasteOutbox.web.js) (`wasteWebRepository.js`) menggunakan `localStorage` dengan guard SSR dan fallback `Map`.
   - Aturan sinkronisasi, `clientTransactionId`, `markNeedsReview`, dan `requeueSessionOrders` tetap identik tanpa duplikasi.

3. **Metro & Asset WASM:**
   - [metro.config.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/metro.config.js) sudah menambahkan `"wasm"` ke `resolver.assetExts`, tetapi belum memiliki middleware header COEP (`Cross-Origin-Embedder-Policy`) dan COOP (`Cross-Origin-Opener-Policy`) untuk development server.

4. **Konfigurasi Expo Web & API Environment:**
   - [app.json](file:///C:/Users/ASUS/Aidil/sero-system/mobile/app.json) belum mendefinisikan `web.output` dan `web.bundler` secara eksplisit.
   - [eas.json](file:///C:/Users/ASUS/Aidil/sero-system/mobile/eas.json) memiliki `EXPO_PUBLIC_API_URL` untuk profile `preview` (`https://staging-api.seroo.id/api/v1`) dan `production` (`https://api.seroo.id/api/v1`) yang belum dikonfirmasi aktif, sementara [.env](file:///C:/Users/ASUS/Aidil/sero-system/mobile/.env) lokal mengarah ke Cloudflare Quick Tunnel (`https://scanned-meaningful-beneath-handy.trycloudflare.com`).

---

## 2. Masalah yang Ditemukan

1. **`metro.config.js` tanpa COEP/COOP middleware:** Diperlukan jika `expo-sqlite` WASM / `SharedArrayBuffer` dijalankan pada Expo Web dev server.
2. **`app.json` belum menetapkan `web.output: "single"`:** Tanpa penetapan eksplisit, perilaku static export bergantung pada default Expo Router. Dengan `output: "single"`, SPA routing (`Stack.Protected`) bekerja penuh di client tanpa error SSR `window`/`localStorage`.
3. **`report-export.js` pada Web:** Memanggil `FileSystem.getInfoAsync(fileUri)` pada `blob:` URL atau saat `FileSystem.cacheDirectory` bernilai `null` membuat `fileReady` bernilai `false` di Web.
4. **`SplashIntro.js` pada Web:** `useNativeDriver: true` memicu warning console pada React Native Web (`"useNativeDriver" is not supported...`).
5. **`eas.json` domain staging/produksi belum terkonfirmasi:** Domain `staging-api.seroo.id` dan `api.seroo.id` tidak boleh diasumsikan aktif karena staging memakai Cloudflare Quick Tunnel sementara.

---

## 3. File yang Diubah

- [metro.config.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/metro.config.js)
- [app.json](file:///C:/Users/ASUS/Aidil/sero-system/mobile/app.json)
- [report-export.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/app/report-export.js)
- [SplashIntro.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/src/components/SplashIntro.js)
- [PLATFORM_COMPATIBILITY_AUDIT.md](file:///C:/Users/ASUS/Aidil/sero-system/mobile/PLATFORM_COMPATIBILITY_AUDIT.md) *(baru)*

---

## 4. Alasan Setiap Perubahan

1. **[metro.config.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/metro.config.js):** Menjaga `.wasm` di `resolver.assetExts` (tanpa duplikasi) dan menambahkan `server.enhanceMiddleware` untuk menyisipkan header `Cross-Origin-Embedder-Policy: credentialless` dan `Cross-Origin-Opener-Policy: same-origin` sesuai kebutuhan Expo SDK 58.
2. **[app.json](file:///C:/Users/ASUS/Aidil/sero-system/mobile/app.json):** Menambahkan `"bundler": "metro"` dan `"output": "single"` pada `expo.web` agar hasil export (`dist/`) berupa static SPA yang kompatibel dengan `Stack.Protected` dan Nginx `try_files`.
3. **[report-export.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/app/report-export.js):** Menambahkan branch `Platform.OS === 'web'` agar status `fileReady` tidak gagal akibat `FileSystem.getInfoAsync` pada `blob:` URL.
4. **[SplashIntro.js](file:///C:/Users/ASUS/Aidil/sero-system/mobile/src/components/SplashIntro.js):** Mengubah `useNativeDriver: Platform.OS !== 'web'` agar animasi pembuka tetap berjalan mulus di Android (native driver) tanpa warning di console Web.

---

## 5. Dependency yang Ditambah atau Diubah

**Tidak ada** dependency yang ditambah, dihapus, atau dinaikkan versinya.

---

## 6. Hasil Test dan Build

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Expo Doctor | `npx expo-doctor` | **PASS** — 20/20 checks passed |
| Mobile Unit Tests | `npm test --prefix mobile` | **PASS** — 196/196 tests passed (0 fail, 0 skipped) |
| Web Export Build | `npx expo export --platform web` | **PASS** — 1023 modules, 48 web bundles, 44 assets → `dist/` |
| Expo Lint (file diubah) | `npx expo lint src/components/SplashIntro.js app/report-export.js` | **PASS** — 0 error, 0 warning |
| JSON Config Check | `node -e "JSON.parse(...)"` (`eas.json`, `app.json`) | **PASS** — valid JSON |
| TypeScript Check | — | **N/A** (proyek menggunakan JavaScript, tidak ada `tsconfig.json`) |

---

## 7. Risiko yang Masih Tersisa

1. **Keamanan Token di Web:** `tokenStorage.web.js` menyimpan refresh token di `localStorage` sehingga rentan terhadap serangan XSS dibanding `expo-secure-store` di Android. Pastikan CSP ketat diterapkan di Nginx dan tidak ada injeksi skrip pihak ketiga.
2. **Cloudflare Quick Tunnel URL Sementara:** URL di `.env` (`*.trycloudflare.com`) akan berubah setiap kali tunnel di-restart. Jika di-build ke APK, APK akan gagal terhubung bila URL tunnel lama mati.
3. **Header COOP/COEP di Production Nginx:** Middleware Metro hanya berlaku saat development (`expo start`). Nginx di VPS harus dikonfigurasi secara eksplisit bila Web memerlukan isolasi origin / WASM.
4. **Kapasitas `localStorage` Web:** Antrean offline Web (`webRepository.js` & `wasteWebRepository.js`) memakai `localStorage` (~5 MB per origin) dan tidak sekuat SQLite transaksi disk native untuk volume sangat besar.

---

## 8. Langkah Manual yang Harus Dilakukan User

1. **Konfirmasi URL Backend Staging/Production:**
   - Pastikan URL backend aktif untuk profile `preview` dan `production` di [eas.json](file:///C:/Users/ASUS/Aidil/sero-system/mobile/eas.json) sebelum menjalankan `eas build` (ganti `https://staging-api.seroo.id/api/v1` dengan URL Cloudflare Tunnel aktif atau domain staging yang sudah mengarah ke VPS).
2. **Konfigurasi Nginx di VPS untuk Static Hosting (`dist/`):**
   Tambahkan server block untuk melayani hasil `mobile/dist/`:
   ```nginx
   server {
       listen 80;
       server_name <DOMAIN_WEB_ANDA>;

       root /var/www/seroo-web;
       index index.html;

       add_header Cross-Origin-Opener-Policy "same-origin" always;
       add_header Cross-Origin-Embedder-Policy "credentialless" always;

       location / {
           try_files $uri $uri/ /index.html;
       }
   }
   ```
   *(Pastikan backend CORS `corsOrigins` mengizinkan origin Web tersebut.)*
3. **Pengujian Runtime:**
   - Uji Web (`npx expo start --web` atau serve `dist/`) di browser untuk skenario login, refresh halaman, logout, offline POS/waste outbox, dan cetak/ekspor.
   - Uji APK hasil `preview` build di perangkat Android fisik.

---

## 9. Perintah untuk Menjalankan Web

**Development:**
```powershell
cd mobile
npx expo start --web
```

**Production Static Export (untuk di-upload ke Nginx `/var/www/seroo-web`):**
```powershell
cd mobile
npx expo export --platform web
```

---

## 10. Perintah untuk Membangun Android APK

*(Pastikan `EXPO_PUBLIC_API_URL` di `eas.json` profile `preview` sudah diperbarui ke URL staging aktif dan sudah login `npx eas-cli login`)*

```powershell
cd mobile
npx eas-cli@latest build -p android --profile preview
```
