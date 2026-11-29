# Prompt Codex — AI Slop & Maintainability Review (read-only)

```text
Baca AGENTS.md, mobile/AGENTS.md, docs/mobile/PRD.md, docs/mobile/DESIGN-SYSTEM.md, docs/mobile/AI-CODE-QUALITY.md, dan docs/mobile/DEFINITION-OF-DONE.md.

Lakukan read-only review pada folder mobile. Jangan mengedit, memformat, menghapus, membuat file, atau memasang dependency.

Cari:
- Tombol/menu/form yang tidak memiliki aksi nyata.
- Placeholder, mock data, hardcoded metrics, atau data demo yang tampak seperti data real.
- UI generik/tidak konsisten dengan Design System dan alur Seroo.
- Duplikasi komponen/logika, abstraksi berlebihan, dead code, dependency tidak perlu.
- Loading/empty/error/disabled states yang hilang.
- Aksesibilitas tablet, touch target, keyboard, safe area, font scaling, dan hierarchy.
- Business logic/total uang/stok/permission yang keliru diletakkan di client.
- Penamaan, struktur, komentar, dan error handling yang membuat kode sulit dipelihara.

Berikan temuan P0/P1/P2 dengan bukti file/baris, dampak, dan perbaikan spesifik. Bedakan bug nyata dari preferensi visual. Jangan menyarankan rewrite besar jika perbaikan lokal cukup. Jangan mengubah file.
```
