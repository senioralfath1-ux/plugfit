# PlugFit Modular Apparel — Workspace Rules

Seluruh pengembangan produk, aset visual, dan UI simulator **PlugFit** wajib mematuhi standar skill `.agents/skills/plugfit-modular-apparel-architect/SKILL.md`:

1. **Standar Rendering 3D Ghost Mannequin**: Semua aset katalog dan simulator wajib bervolume 3D ghost mannequin di atas transparansi/latar abu-abu sangat terang seragam, **tanpa gantungan baju (hanger)**, tanpa manekin terlihat, dan tanpa model manusia pada kartu komponen.
2. **Base Tee 300 GSM (Kaos Polos Modular Fokus)**: Potongan oversized drop-shoulder lengan pendek (hingga mendekati siku), polos tanpa grafis dada, serta **wajib memperlihatkan port kancing jepret matte gunmetal** di bagian dalam rib kerah leher (5–7 titik simetris).
3. **Detachable Sleeves Setengah Lengan (Half-Length)**: Panjang sleeve hanya dari bawah ujung lengan pendek base hingga manset rib pergelangan. Dilarang membuat lengan penuh hingga bahu. Selalu ter-render `UNDER base.short_sleeve_hem` dengan bayangan oklusi alami dan **Zero Attribute Bleed**.
4. **Slot Leher Bersama (Hood / Kerah Mutually Exclusive)**: `Hood` dan `Kerah` memakai titik port kancing leher universal yang sama — tidak pernah dipasang bersamaan. `Hood` muncul dari balik rib (`EMERGING_FROM_UNDER base.neckline_rib`); `Kerah` mengunci di rib dalam dan melipat keluar (`ANCHORED_INSIDE_RIB + FOLDING_OVER_OUTSIDE`).
5. **Framework DAH**: Setiap penambahan varian atau penggabungan visual wajib mengikuti alur **Decompose → Anchor Contract → Sequential Assembly → Physical Harmonize**.
