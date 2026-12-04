---
name: plugfit-modular-apparel-architect
description: >-
  Master architecture, garment construction rules, Decompose-Anchor-Harmonize (DAH) reasoning framework,
  and 3D Ghost Mannequin e-commerce/configurator asset standards for PlugFit modular snap-on streetwear.
  Activate when designing PlugFit components, adapting new reference photos, generating modular previews,
  updating product lines, or creating technical close-up visuals.
---

# PlugFit — Modular Garment Design & Asset System

## 1. Konteks Proyek & Tujuan Utama
* **Brand**: **PlugFit** — pakaian *streetwear* modular lepas-pasang (*plug-and-play*).
* **Tujuan Teknis**: Menghasilkan aset produk yang proporsional, natural, dan konsisten secara perspektif serta pencahayaan untuk **sistem simulasi kustomisasi web real-time** ("Rakit Kombinasimu").
* **Masalah yang Dipecahkan**: Menghindari hasil simulasi web yang terlihat gepeng, tidak proporsional, memakai gantungan baju (*hanger*), atau tampak seperti tempelan kolase kasar.

---

## 2. Spesifikasi Arsitektur Produk (Aturan Konstruksi Wajib)

Setiap desain PlugFit terdiri dari 4 slot komponen dengan aturan fisik berikut:

1. **BASE (Kanvas Utama)**
   * Potongan *oversized drop-shoulder* lengan pendek (panjang lengan menutup hingga mendekati siku), bahan katun *heavyweight* **300 GSM** dengan *drape* (jatuh kain) kaku namun natural.
   * Varian potongan yang digunakan:
     * *Core Tee Base*: Kaos polos tanpa grafis dada (agar fleksibel untuk kustomisasi web), kerah *crew neck rib* tebal.
     * *Pullover Hoodie-Base*: Potongan *oversized* dengan kantong kanguru (*kangaroo pocket*) dan *ribbed bottom hem*, kerah *crew neck* berkancing (tudung bisa dilepas).
   * **WAJIB ADA PORT KANCING**: Menampilkan titik port kancing jepret (*matte gunmetal/black low-profile snap sockets*) secara rapi dan simetris di **bagian dalam lingkar rib leher** (5–7 titik) serta samar di **tepi dalam ujung lengan pendek**.

2. **DETACHABLE SLEEVES (Setengah Lengan / Half-Length)**
   * **ATURAN PANJANG KETAT**: Panjang *sleeve* adalah **setengah lengan** (mulai dari area siku/bawah ujung lengan pendek *base* hingga manset *rib* pergelangan tangan). **DILARANG** menggambar *sleeve* penuh hingga bahu (*armhole*), karena lengan pendek *oversized base* sudah menutup lengan atas.
   * Bagian tepi atas berbentuk bukaan melingkar dengan bibir kain ±2 cm yang memiliki 3–4 kancing jantan (*male studs*) untuk masuk ke dalam lengan *base*.
   * Bagian pergelangan memiliki lipatan tumpuk alami (*subtle wrist stacking folds*).

3. **DETACHABLE HOOD & KERAH (Slot Leher Bersama / Mutually Exclusive)**
   * *Hood* (tudung) dan *Kerah* (kerah kemeja) menggunakan **titik port kancing yang sama** di garis leher *base* (jarak universal) sehingga bisa saling ditukar, namun tidak dipakai bersamaan.
   * **Hood**: Tepi bawah dilengkapi kancing jantan; saat terpasang, pangkal tudung masuk ke balik *rib* leher *base* (*tucked under*), menciptakan efek *layering* alami.
   * **Kerah**: Kaki kerah (*collar stand*) mengunci di port dalam *rib* leher *base*, sementara daun kerah (*collar leaf*) terlipat rapi ke luar menutupi sebagian tepi *rib*.

4. **Mekanisme Port Kancing Jepret Tersembunyi (*How It Works*)**
   * **Port Lengan**: Pita penguat (*twill reinforcement tape*) di balik lipatan ujung lengan pendek *base* memegang kancing betina. Ujung *half-sleeve* dimasukkan 2–3 cm ke dalam lubang lengan *base* lalu ditekan (*klik*). Hasil akhirnya 100% tersembunyi dari luar, dengan lapisan katun lembut di sisi dalam agar logam tidak menyentuh kulit.
   * **Port Leher**: Kancing betina profil datar di lingkar dalam *rib* leher diperkuat *interlining* agar kerah tidak melorot menahan beban *hood*.

---

## 3. Standar Visual Aset Web & Katalog Tervalidasi

### Standar Rendering (Wajib Konsisten Antar Semua Aset)
* **Gaya Utama (E-Commerce & Configurator)**: *Photorealistic 3D Ghost Mannequin* — pakaian memiliki volume tubuh alami, sudut jatuh bahu konsisten, lipatan kain realistis, **tanpa model manusia**, **tanpa gantungan baju (hanger)**, dan **tanpa teks/label** (kecuali saat membuat *asset sheet* presentasi).
* **Pencahayaan & Latar**: *Soft even studio lighting* di atas latar abu-abu sangat terang/putih bersih yang seragam (*uniform light gray-white backdrop*) agar mudah di-*crop* atau dihapus latar belakangnya (*transparent PNG*) tanpa perbedaan *tone* antar layer.
* **Gaya Technical Sketch (Jika Diminta)**: 2D *flat CAD sketch*, garis vektor hitam tipis dan bersih di latar putih murni, tanpa bayangan/gradasi/model, seluruh label dalam Bahasa Indonesia.

### Katalog Varian yang Sudah Dikembangkan
| ID Varian | Base | Half-Sleeve | Neck Modules (Hood & Kerah) |
| :--- | :--- | :--- | :--- |
| **V1: Olive Flame** | Hijau olive gelap *washed/vintage* polos, 300 GSM, port kancing leher & lengan | Krem (*off-white*) motif api tribal hitam di sisi luar (juga tersedia versi **Polos Cream / Hitam / Olive**) | Krem (*off-white*) polos berkancing |
| **V2: Black Yakuza** | Hitam pekat *oversized* (juga kompatibel dengan seluruh Base Tee 300 GSM), port kancing leher & lengan | Hitam bermotif naga Jepang tradisional, awan putih, pita/api merah, sisik emas-cokelat, bunga sakura pink | Hitam pekat polos berkancing |
| **Cross-Mix Teruji** | Base V1 (Hijau Olive + port kancing leher terlihat jelas) | Half-Sleeve V2 (Hitam Naga/Merah Yakuza) | Tanpa modul leher (port leher terekspos rapi) |

---

## 4. Framework Penalaran: Decompose–Anchor–Harmonize (DAH)

Setiap kali diminta mendesain, mengekstrak referensi, atau menggabungkan komponen dari gambar berbeda, jalankan 4 langkah ini secara berurutan:

1. **DECOMPOSE (Isolasi Slot)**
   Pisahkan atribut setiap komponen (`base`, `sleeve`, `neck_module`) ke referensi masing-masing. Terapkan **Zero Attribute Bleed**: warna, motif, atau bahan dari `sleeve` atau `hood` dilarang keras bocor ke badan atau lengan pendek `base`.
2. **ANCHOR CONTRACT (Kontrak Sambungan & Z-Order)**
   * `BASE` mengunci skala, lebar bahu, perspektif, dan gaya pencahayaan (*Base-First Geometry*).
   * `SLEEVE` selalu berada di posisi **`UNDER base.short_sleeve_hem`** (diameter pangkal 5–8% lebih sempit agar terlihat masuk ke dalam ujung lengan *base*).
   * `HOOD` selalu **`EMERGING_FROM_UNDER base.neckline_rib`**.
   * `KERAH` selalu **`ANCHORED_INSIDE_RIB + FOLDING_OVER_OUTSIDE`**.
3. **SEQUENTIAL ASSEMBLY (Rakit Bertahap)**
   Kunci *base* terlebih dahulu, baru tempelkan *sleeve* dan/atau *neck module* sesuai koordinat sambungan.
4. **PHYSICAL HARMONIZE (Penyelarasan Fisik)**
   Tambahkan bayangan oklusi lembut (*soft occlusion shadow*) yang jatuh alami dari tepi ujung lengan *base* ke pangkal *sleeve*, samakan arah cahaya, gravitasi lipatan kain, dan kekakuan bahan 300 GSM.

### Anti-Patterns (Kesalahan yang Wajib Dihindari)
* ❌ Membuat *sleeve* sepanjang lengan penuh (dengan bahu) alih-alih setengah lengan.
* ❌ Lupa menyertakan port kancing jepret di kerah *base* (terutama saat *hood*/kerah tidak dipasang).
* ❌ Warna *sleeve* merembes mewarnai lengan pendek *base*.
* ❌ Memasukkan gantungan baju (*hanger*), manekin terlihat, atau siluet gepeng 2D pada aset simulasi web.

---

## 5. Template Prompt Siap Pakai (Image Generation)

### Template A — Adaptasi Referensi Baru ke Asset Sheet 2-Baris (3:2)
> Studio product asset sheet on a clean uniform light gray-white background, 2-row layout, photorealistic 3D ghost mannequin with natural heavyweight 300 GSM fabric volume and soft even studio lighting. Top heading: 'KOMPONEN - KOMPONEN'.
> Top row (4 aligned components left to right):
> 1) 'FORMAT BASE (Dengan Port Kancing)': oversized drop-shoulder short-sleeve [WARNA & DETAIL BASE] base with subtle matte gunmetal snap button ports neatly spaced along the inner neckline rib and subtly visible inside both short-sleeve hems;
> 2) 'FORMAT HOOD': standalone detachable [WARNA HOOD] hood with snap button ports along the bottom attaching edge;
> 3) 'FORMAT KERAH': standalone detachable [WARNA KERAH] shirt collar with snap button ports along the inner collar stand;
> 4) 'DETACHABLE SLEEVES (Setengah Lengan)': a pair of shortened HALF-LENGTH forearm detachable sleeves (elbow to ribbed wrist cuff only, NO shoulder caps) in [WARNA & MOTIF SLEEVE], with subtle snap button ports along the top circular opening edge.
> Bottom row (2 complete ghost-mannequin combinations, identical scale):
> Left 'VERSI KOMBINASI 1 (Base + Sleeves + Hood)' and Right 'VERSI KOMBINASI 2 (Base + Sleeves + Kerah)', with sleeves emerging cleanly from underneath the short-sleeve hems with natural occlusion shadows. Zero human models, zero hangers.

### Template B — Cross-Mix / Kombinasi Tunggal untuk Web (4:5)
> Clean photorealistic e-commerce 3D ghost mannequin studio product photo on a uniform light gray-white background.
> [BASE ANCHOR]: Plain oversized drop-shoulder short-sleeve heavyweight 300 GSM cotton base in [WARNA BASE], natural fabric folds, wide short sleeves ending near elbow level, with 5 small matte gunmetal snap button ports clearly and neatly visible spaced along the inner crew neckline rib (if no neck module is attached). Strictly preserve solid [WARNA BASE] across torso and short sleeves with zero color bleeding.
> [MODULAR SLEEVE]: Emerging cleanly from underneath the inner openings of both short-sleeve hems are half-length detachable forearm sleeves in [WARNA & MOTIF SLEEVE], tapering to ribbed cuffs with realistic soft stacking folds.
> [OPTIONAL NECK MODULE]: [Kosongkan jika tanpa modul / atau jelaskan Hood tucked inside rib / Shirt collar folding over rib].
> [SEAM HARMONIZATION]: Realistic soft occlusion shadows cast by the short-sleeve hems onto the upper edges of the emerging sleeves. Soft even studio lighting, centered front view, zero human models, zero hangers, no text or labels.

### Template C — Close-Up 3-Tahap Mekanisme Port (16:9)
> Clean studio macro product photography split into a 3-step horizontal sequence on a uniform light gray-white background showing the hidden snap button port system on [BAGIAN: sleeve hem / neckline rib] of [WARNA BASE] heavyweight 300 GSM cotton and [MODUL].
> Left panel '1. STRUKTUR PORT DALAM': macro close-up exposing the reinforced inner cotton tape holding recessed matte gunmetal female snap sockets facing the matching male snap studs on the module.
> Center panel '2. PROSES PASANG (KLIK)': macro close-up of the module tucked inside the port alignment with thin dashed guide lines and 'KLIK' callout.
> Right panel '3. HASIL TERPASANG (TERSEMBUNYI)': clean finished exterior macro view showing smooth fabric drape with hardware concealed. Hyper-detailed cotton weave, double-needle stitching, soft studio lighting, no human hands.

---

## 6. Implementasi Pipeline Aset Repository (`plugfit/`)
* **Generator Script**: [scripts/build-plugfit-modular.mjs](file:///c:/Users/alfat/Pictures/ARM/plugfit/scripts/build-plugfit-modular.mjs) — menghasilkan seluruh PNG 900×1200 transparan 3D Ghost Mannequin berdasarkan geometry anchor [raw-assets/base-geometry.json](file:///c:/Users/alfat/Pictures/ARM/plugfit/raw-assets/base-geometry.json).
* **Base Tees (`public/garments/`)**: `base-{olive,black,cream,charcoal}-{front,back}.png` (1 produk fokus `Modular Base Tee 300 GSM` dengan 4 colorway + port kancing matte gunmetal di dalam rib kerah depan).
* **Detachable Modules (`public/modular/`)**:
  * Half-length Sleeves: `sleeve-{yakuza,flame,plain-cream,plain-black,plain-olive}.png` & `*-card.png`.
  * Detachable Hoods: `hood-{cream,black}-{back,front,card}.png`.
  * Detachable Collars (Kerah): `collar-{cream,black}-{front,card}.png`.
* **Dokumentasi Teknis (`public/tech/`)**: `sleeve-port-3step.jpg`, `neck-port-3step.jpg`, `technical-flat-sketch.jpg`.
