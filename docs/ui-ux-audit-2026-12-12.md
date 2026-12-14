# Audit UI/UX + struktur menu: app tim Musawara (`admin/`)

12 Desember 2026. Fase audit dan desain. Kode aplikasi tidak diubah.

**Cara cek tiap temuan:** **[code]** dibaca dari kode. **[test]** dilihat di salinan lokal dengan data dummy. **[live]** dilihat di app produksi.

> **Batas audit ini.** Semua temuan di dokumen ini **[code]**. Salinan lokal dengan data dummy sudah disiapkan (database lokal di folder sementara, klien dummy id 900), tapi server lokal tidak bisa dijalankan dari sesi ini: menambah entri server ke `.claude/launch.json` ditolak izin. Jadi tidak ada screenshot 1440px / 375px dan tidak ada login sebagai staf terbatas atau client. Tes 5 detik di bagian 3 adalah **simulasi**, bukan uji ke orang. Lihat "Belum dicek" di akhir.

Rujukan audit sebelumnya: `docs/ux-audit-2026-12-07.md`, ditulis "**A#n**". Temuan yang sama tidak diulang.

---

## 1. Ringkasan

- **Skor rata-rata sekarang: 2,6 / 5** (target setelah perbaikan ≥4, tidak ada poin <3).
- **Masalah 1: satu angka tinggal di 4–6 halaman.** Spend ada di 7 halaman, Sales di 6, CPA/ROAS di 5. Overview klien dan tab Ads hampir sama isinya (`MetaSections`). Orang tidak tahu angka mana yang "resmi".
- **Masalah 2: menu disusun per sumber data, bukan per pertanyaan.** Sales, Orders, Shopee = tiga tab untuk "berapa penjualan". Today, Tasks, Projects, Content Plan, Approvals = lima pintu untuk "apa kerjaanku".
- **Masalah 3: tiap halaman punya kepala, filter tanggal, dan kartu angka sendiri.** 4 jenis filter tanggal, 3 komponen kartu KPI, 3 nama untuk ROAS, 2 komponen judul halaman.
- **Usulan:** sidebar dari 9 menjadi 8 item, tab klien dari 7 + 6 di More menjadi 6 + Lainnya, 4 template halaman.
- **Waktu perbaikan total: ±13–16 hari kerja**, dipecah jadi 17 PR (maks ±1 hari per PR). Fix now ±4,5 hari.

---

## 2. Peta overlap

### 2a. Matriks data per halaman

● = data ini tampil di halaman itu. **Tebal** = jadi rumahnya di IA baru.

| Halaman sekarang | Spend | Leads | CPL | Sales / purchases | CPA | ROAS | Grafik tren | Tabel campaign | Creative | Alert | Pacing | Tugas | Kartu konten | Approval | Follow-up | Input data |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Overview global `/` | ● | ● | ● | ● | ● | | ● | | | ● | | | | | | |
| Spend `/spend` | ● | | | | | | ● | | | | | | | | | ● |
| Klien › Overview (Meta) | ● | ● | ● | ● | ● | ● | ● | ● | ● (top 5) | ● callout | ● | | | ● callout | | |
| Klien › Overview (marketplace) | ● | | | ● | ● | ● | | | | ● callout | | | | ● callout | | |
| Klien › Ads | ● | ● | ● | ● (CS sheet) | ● (Shopee/TikTok) | ● (Shopee/TikTok) | ● | ● | ● | | ● | | | | | |
| Klien › Sales | | | | ● | | | | | | | | | | | | ● |
| Klien › Orders | ● | | | ● | | ● ("Sales ÷ spend") | | | | | | | | | | |
| Klien › Shopee | | | | ● (Revenue) | | | ● | | | | | | | | | |
| Klien › Alerts | | | | | | | | | | ● | | | | | | |
| Klien › Report | ● | ● | | ● | ● | ● ("Sales value per Rp 1") | ● | | | | | | | | | |
| Today `/today` | | | | | | | | | | | | ● | ● | | | |
| Tasks `/board` | | | | | | | | | | | | ● | | | | |
| Projects `/projects` | | | | | | | | | | | | ● | ● | | | |
| Content Plan `/planning` | | | | | | | | | | | | | ● | | | |
| Approvals global `/approvals` | | | | | | | | | | | | | | ● | | |
| Klien › Approvals | | | | | | | | | | | | | | ● | | |
| CRM › Follow-ups | | | | | | | | | | | | ● | | | ● | |
| Klien › Assets | | | | | | | | | | | | | | (sumber file) | | |
| Klien › Brand knowledge | | | | | | | | | | | | | | | | |

Hitungan: Spend 7 halaman, Sales/purchases 7, ROAS 5, Tugas 4, Alert 4, Approval 4.

### 2b. Kenapa membingungkan (satu kalimat per overlap)

| Overlap | Kenapa membingungkan | Cek |
|---|---|---|
| **Spend vs Ads vs Sales vs Overview** | Spend total tampil di Overview global, Spend, Overview klien, Ads, Orders dan Report dengan rentang default yang berbeda, jadi dua orang bisa menyebut dua angka "spend bulan ini" yang beda. | [code] `pages/Spend.tsx:49`, `components/report/ReportView.tsx:219`, `lib/range.ts:21` |
| **Overview klien vs Ads** | Untuk klien non-marketplace, Overview = `MetaSections full` dan Ads = `MetaSections` + grid creative: KPI, tren, Winners, tabel Campaigns dan pacing muncul dua kali. | [code] `pages/ClientDashboard.tsx:129`, `pages/CreativeView.tsx:44`, `components/MetaSections.tsx:1-2` |
| **Overview global vs Overview klien** | Namanya sama, tapi yang satu "semua klien, bulan ini, tidak bisa diubah", yang lain "satu klien, rentang bebas". | [code] `pages/AdminHome.tsx:104`, `pages/ClientDashboard.tsx:109` |
| **Sales vs Orders vs Shopee** | Tiga tab untuk pertanyaan yang sama (berapa penjualan), dibedakan oleh sumber (sheet CS, Jubelio, Shopee) yang tidak perlu diketahui user. | [code] `components/ClientFrame.tsx:60-63` |
| **Tab Sales = alat upload** | Label "Sales" menjanjikan hasil penjualan, tapi halamannya dibuka dengan wizard upload 4 langkah. | [code] `pages/Conversions.tsx:397-455` (lihat juga A#12) |
| **Today vs Tasks vs Projects vs Content Plan** | Keempatnya menampilkan "yang harus dikerjakan" dengan potongan berbeda (tanggal, status, proyek, kalender), dan Tasks di menu bernama "Tasks" padahal CRM juga punya tugas. | [code] `components/AdminShell.tsx:22-30` (lanjutan A#8) |
| **Tasks (board) vs CRM Follow-ups** | Dua daftar tugas terpisah: tugas tim di `/board`, tugas lead di `/crm/tasks`, tanpa satu daftar "punyaku". | [code] `pages/Board.tsx:72`, `pages/crm/CrmTasks.tsx:54` |
| **Approvals global vs Approvals klien** | Halaman yang sama (`Approvals.tsx`) dengan dua pintu; antrean global membuka daftar klien, bukan item (A#16). | [code] `App.tsx:127,170` |
| **Alerts vs Overview** | Alert muncul sebagai callout di Overview, kartu "Latest alerts" di Overview global, badge di tab, dan tab sendiri, tapi tidak ada yang menautkan ke iklannya (A#9). | [code] `pages/ClientDashboard.tsx:114`, `pages/AdminHome.tsx:229` |
| **Assets vs Brand knowledge** | Dua halaman "materi brand" di menu More; Assets = link file, Brand = teks panduan. User mencari "logo" tidak tahu harus ke mana. | [code] `components/ClientFrame.tsx:70-71` |
| **Spend global vs per klien** | `/spend` adalah halaman global yang memakai filter klien, sedangkan angka spend klien juga ada di dalam frame klien. | [code] `pages/Spend.tsx:105-110` |

### 2c. Satu data, satu rumah (keputusan)

| Data | Rumah (sumber) | Boleh tampil sebagai ringkasan + link di |
|---|---|---|
| Spend total per klien | **Klien › Ringkasan** | Beranda (per klien) |
| Spend per campaign / iklan | **Klien › Iklan** | – |
| Leads, CPL | **Klien › Iklan** (per iklan); total di Ringkasan | Beranda |
| Sales / purchases / nilai | **Klien › Penjualan** (baris dan per sumber) | Ringkasan (total), Beranda |
| CPA, ROAS | **Klien › Ringkasan** | Beranda (vs target) |
| Alert | **Klien › Iklan** (strip "Perlu tindakan" di atas) | Beranda (jumlah), Ringkasan (callout) |
| Tugas tim, kartu konten saya, revisi approval, follow-up saya | **Tugasku** | – |
| Kartu konten (semua) | **Konten** | Proyek (per proyek) |
| Approval | **Persetujuan** (menu sendiri, antrean semua klien) + **Klien › Persetujuan** (data sama, satu klien) | Tugasku, Konten (status kartu) |
| Follow-up lead | **CRM › Follow-up** | Tugasku (milik saya, terlambat) |
| Input biaya, import laporan iklan, upload sales | **Input data** | Tombol "Upload" di Penjualan membuka alat yang sama |
| File dan panduan brand | **Klien › Brand** (2 tab: Panduan, File) | – |

---

## 3. Information Architecture baru

### 3a. Pohon menu

```
SIDEBAR GLOBAL (tim)                          TAB PER KLIEN /c/:id  (≤6 terlihat)
─────────────────────                         ─────────────────────────────────
Kerja                                         Ringkasan        /c/:id
  Beranda          /                          Iklan            /c/:id/iklan
  Tugasku          /tugas                     Penjualan        /c/:id/penjualan
  Klien            /clients                   Konten           /c/:id/konten     (organic + jadwal klien ini)
Produksi                                      Persetujuan      /c/:id/persetujuan
  Konten           /konten                    Brand            /c/:id/brand      (Panduan | File)
  Persetujuan      /approvals                 ⋯ Lainnya: Laporan, Setup (onboarding + koneksi)
  Proyek           /projects
Penjualan
  CRM              /crm                       PORTAL CLIENT (login klien)
Data                                          Ringkasan · Iklan · Laporan · Persetujuan · Brand
  Input data       /input
─────────────────────
Pengaturan · Profil

CRM (sub-menu, 5 + pengaturan)
  Inbox · Pipeline · Follow-up · Kontak · Broadcast · ⚙ Pengaturan CRM (Template, Nomor)
```

8 item di sidebar (Beranda, Tugasku, Klien, Konten, Persetujuan, Proyek, CRM, Input data). Grup maks 3 item. Persetujuan tetap menu sendiri sebagai akses cepat (keputusan owner #3). Tab klien 6 + "Lainnya".

### 3b. Fungsi tiap halaman (tes 1 kalimat)

| Halaman | Halaman ini menjawab: | User | Data yang tinggal di sini | Dipindah / dihapus dari sini |
|---|---|---|---|---|
| **Beranda** | Klien mana yang butuh perhatianku hari ini? | Owner, Ads | Tabel klien: spend, sales, CPA/ROAS vs target, alert terbuka, status sync | Grafik "Spend overview" dan "Spend share" (pindah ke Ringkasan klien / dihapus) |
| **Tugasku** | Apa yang harus aku kerjakan sekarang? | Semua staf | Tugas, kartu konten milikku, revisi dari klien, follow-up CRM milikku; tampilan Daftar / Board | `/today` dan `/board` digabung ke sini |
| **Klien** | Klien mana yang mau aku buka? | Semua staf | Daftar klien + tombol "Tambah klien" (A#15) | – |
| **Konten** | Konten apa dibuat dan kapan tayang? | Content | Kalender, board ide | – |
| **Persetujuan** | Apa yang menunggu keputusan klien, di semua klien? | Content, Owner | Antrean approval semua klien, buat permintaan, link langsung ke item (A#16) | – |
| **Proyek** | Proyek besar bulan ini on track atau tidak? | Owner, Content | Proyek, progres, kesehatan | – |
| **CRM** | Siapa yang harus dibalas atau di-follow up? | Sales/CS | Chat, pipeline, follow-up, kontak, broadcast | Template dan Nomor pindah ke pengaturan CRM |
| **Input data** | Data apa yang harus aku masukkan atau sinkronkan? | Ads, Sales, Owner | Biaya marketplace manual, import laporan iklan, upload sales, status sync tiap sumber | Bagian baca di `/spend` dihapus (angkanya ada di Ringkasan) |
| **Klien › Ringkasan** | Klien ini untung atau rugi dari iklan pada periode ini? | Owner, Ads, Client | Spend → leads → sales → CPA/ROAS (+ profit bila ada margin), tren 1 metrik, callout alert/approval | Tabel campaign, Winners, top creative, pacing pindah ke Iklan |
| **Klien › Iklan** | Iklan mana yang dimatikan, dipertahankan, atau dinaikkan? | Ads | Strip "Perlu tindakan" (alert), Winners, campaign, creative, kuadran, pacing, iklan Shopee/TikTok | Tab Alerts digabung ke sini |
| **Klien › Penjualan** | Berapa penjualan dan dari mana asalnya? | Sales, Owner | Tabel sales gabungan, filter sumber (CS sheet / Jubelio / Shopee), status kirim ke Meta | Tab Orders dan Shopee digabung; wizard upload jadi tombol → Input data |
| **Klien › Konten** | Konten klien ini apa yang tayang dan mana yang bekerja? | Content | Organic (performa post) + jadwal konten klien ini | – |
| **Klien › Persetujuan** | Apa yang sedang menunggu keputusan klien ini? | Content, Client | Permintaan approval + buat permintaan | – |
| **Klien › Brand** | Seperti apa brand ini dan di mana filenya? | Semua | Panduan (Brand knowledge) + File (Assets) | Assets jadi tab di sini |
| **Klien › Laporan** (Lainnya) | Apa yang dikirim ke klien untuk periode ini? | Owner, Client | Laporan siap kirim/cetak | – |
| **Klien › Setup** (Lainnya) | Apa yang belum tersambung untuk klien ini? | Owner | Onboarding, Connect Instagram, Connect Shopee | 3 item More digabung |

Tidak ada dua kalimat yang mirip; tidak ada "dan juga".

**Tes 5 detik (simulasi, bukan uji ke orang).** Dari label saja: "Input data", "Tugasku", "Penjualan", "Iklan", "Persetujuan" bisa ditebak. "Beranda" netral, ditolong oleh subjudul "Klien yang butuh perhatian". Label sekarang yang gagal ditebak: "Spend" (baca atau isi?), "Sales" (hasil atau upload?), "Today" vs "Tasks", "More". Perlu diuji ke 2–3 orang tim sebelum PR rename.

### 3c. Tabel migrasi

| Lama | Baru | Apa yang terjadi | Redirect |
|---|---|---|---|
| Overview `/` | Beranda `/` | Ganti label, buang grafik share, tambah kolom target | – |
| Today `/today` | Tugasku `/tugas` (view Daftar) | Ditambah revisi approval + follow-up CRM | `/today` → `/tugas` |
| Tasks `/board` | Tugasku `/tugas?view=board` | Board jadi view | `/board` → `/tugas?view=board` |
| Content Plan `/planning` | Konten `/konten` | Ganti label | `/planning`, `/planning/:id` → `/konten…` |
| Approvals `/approvals` | Persetujuan `/approvals` | Tetap menu sendiri, rename label | – |
| Spend `/spend` | Input data `/input` (bagian input) + Ringkasan klien (bagian baca) | Bagian baca dihapus | `/spend` → `/input` |
| CRM › Templates, Numbers | CRM › Pengaturan | Pindah ke satu halaman pengaturan | `/crm/templates`, `/crm/connection` tetap hidup sebagai tab |
| Klien › Overview | Klien › Ringkasan | Dipangkas jadi cerita bisnis; Meta & marketplace satu komponen | – |
| Klien › Ads `/creatives` | Klien › Iklan `/iklan` | Alert masuk sebagai strip atas | `/creatives` → `/iklan` |
| Klien › Alerts | Klien › Iklan (strip) | Tab dihapus | `/c/:id/alerts` → `/c/:id/iklan#perlu-tindakan` |
| Klien › Sales, Orders, Shopee | Klien › Penjualan | 3 tab jadi 1, filter sumber | `/sales`, `/orders`, `/shopee` → `/penjualan?sumber=…` |
| Klien › Organic | Klien › Konten | + jadwal konten klien | `/organic` → `/konten` |
| Klien › Assets + Brand knowledge | Klien › Brand (2 tab) | Gabung | `/assets` → `/brand?tab=file` |
| Klien › Onboarding, Connect IG/Shopee | Klien › Setup | Gabung | `/onboarding` → `/setup` |
| Klien › Report (tombol) | Klien › Laporan (Lainnya) | Jadi tab tersembunyi + tombol | – |

Catatan teknis: path lama di `App.tsx:153-165` sudah memakai pola `ScopedRedirect`; pola yang sama dipakai untuk semua redirect di atas. Role guard di `shared/permissions.ts:52-70` (`featureForPath`, `CLIENT_TAB_FEATURE`) harus diperbarui bersama, dan `worker/routes/roles.test.ts` ditambah path baru.

### 3d. Rename label

| Sekarang | Usulan | Alasan |
|---|---|---|
| Overview (global) | Beranda | Beda dari Overview klien; satu kata untuk "halaman awal" |
| Overview (klien) | Ringkasan | Menjawab "untung atau rugi", bukan "semua angka" |
| Ads (tim) / Creatives (client) | Iklan (keduanya) | Satu nama (A#19) |
| Today + Tasks | Tugasku | Tugas milik saya, satu pintu |
| Content Plan | Konten | Lebih pendek |
| Approvals | Persetujuan | Bahasa Indonesia (keputusan owner #4) |
| Spend | Input data | Menyebut aksinya, bukan angkanya |
| Sales / Orders / Shopee | Penjualan | Pertanyaan, bukan sumber |
| Brand knowledge + Assets | Brand | Satu tempat materi brand |
| More | Lainnya | Bahasa yang sama dengan menu lain |
| Winners and boncos | Winners & Losers (tim dan client) | Istilah Inggris yang umum, bukan slang (A#18, keputusan owner #6) |
| Ack | Tandai selesai | A#9 |

Bahasa label: Indonesia (lihat 5f). Nama metrik tetap Inggris.

---

## 4. Standar halaman (template)

Aturan untuk **semua** template:

- **Judul = label menu**, selalu lewat `PageHeader` (`components/PageHeader.tsx`). CRM memakai `PageHead` sendiri (`pages/crm/data/shared.tsx`) → disatukan.
- **Filter tanggal:** satu komponen, `RangeBar` (`components/RangeBar.tsx`), **default bulan ini** (keputusan owner #7), posisi kanan atas di filter bar, rentang dibawa ke halaman lain lewat `lib/range.ts`. Halaman tanpa angka periode tidak punya filter tanggal.
- **Filter klien:** di halaman global pakai `ClientFilter` di filter bar; di dalam `/c/:id` tidak ada filter klien (sudah benar).
- **State:** loading = `CardSkeleton` dengan bentuk konten; kosong = `Empty` dengan satu kalimat "apa yang harus dilakukan" + tombol; error = `ErrorState` dengan "Coba lagi". CRM memakai `ListSkeleton` / `ErrorPanel` → disatukan.
- **Satu tombol primary per halaman**, di kanan header.

### T1. Dashboard (angka untuk keputusan)

```
┌───────────────────────────────────────────────────────────┐
│ Judul                                   [Aksi sekunder]    │  PageHeader
│ Subjudul: pertanyaan yang dijawab                          │
├───────────────────────────────────────────────────────────┤
│ [Filter klien]                       [ Bulan ini ▾        ]│  Filter bar
├───────────────────────────────────────────────────────────┤
│ ! Callout (maks 2: alert, approval)                        │
├──────────┬──────────┬──────────┬──────────┬───────────────┤
│ KPI 1    │ KPI 2    │ KPI 3    │ KPI 4    │  (maks 6)      │  KPI row
│ Rp 12,4jt│ 1.240    │ Rp 10rb  │ 3,2x     │                │
│ ▲ 8%     │ ▼ 3%     │          │ target 3x│                │
├──────────┴──────────┴──────────┴──────────┴───────────────┤
│ Grafik: 1 metrik, pilih lewat Segmented                    │
├───────────────────────────────────────────────────────────┤
│ Tabel detail (DataTable) → baris membuka halaman sumber    │
└───────────────────────────────────────────────────────────┘
```

- Slot wajib: header, filter bar, KPI row. Opsional: callout, grafik, tabel.
- KPI urut sesuai cerita uang: **Spend → Leads → Sales → CPA → ROAS** (→ Profit).
- Mobile: KPI 2 kolom, grafik penuh, tabel jadi daftar baris (`hideBelow`).
- Halaman: Beranda, Klien › Ringkasan, Klien › Iklan (bagian atas), Klien › Laporan.

### T2. List / Table (cari, saring, tindak)

```
┌───────────────────────────────────────────────────────────┐
│ Judul                                      [+ Primary]     │
├───────────────────────────────────────────────────────────┤
│ [Cari…]  [Status ▾] [Sumber ▾]          [Rentang ▾ bila ada]│
├───────────────────────────────────────────────────────────┤
│ ☐ Kolom A ▾   Kolom B   Kolom C (angka, kanan)   ⋯        │
│ ☐ ……                                                ⋯      │
├───────────────────────────────────────────────────────────┤
│ 3 dipilih: [Aksi massal]              ‹ 1 2 3 › 50/hal     │
└───────────────────────────────────────────────────────────┘
           klik baris → Sheet (panel kanan / bottom sheet)
```

- Sorting di semua kolom angka; sel kosong = "–"; pagination di atas 50 baris; aksi baris di menu ⋯.
- Mobile: tabel jadi daftar kartu satu kolom, bulk action di bar bawah.
- Halaman: Klien, Klien › Penjualan, CRM › Kontak, CRM › Broadcast, Klien › Persetujuan, Klien › Brand (tab File), Proyek (daftar), Input data (riwayat).

### T3. Board / Workflow (pindah status)

```
┌───────────────────────────────────────────────────────────┐
│ Judul               [Daftar | Board | Kalender]  [+ Primary]│
├───────────────────────────────────────────────────────────┤
│ [Milikku | Semua]   [Filter klien]   [Proyek ▾]            │
├──────────────┬──────────────┬──────────────┬──────────────┤
│ Kolom · 4    │ Kolom · 2    │ Kolom · 7    │ Kolom · 1    │
│ ┌──────────┐ │ ┌──────────┐ │              │              │
│ │ Kartu    │ │ │ Kartu    │ │              │              │
│ │ klien·tgl│ │ └──────────┘ │              │              │
│ └──────────┘ │              │              │              │
└──────────────┴──────────────┴──────────────┴──────────────┘
           klik kartu → Sheet detail (edit semua field)
```

- Satu `Kanban` (sudah ada). Maks 6 kolom terlihat; Content Plan 11 progres dikelompokkan jadi 5 kolom (Ide, Produksi, Review, Siap, Tayang).
- Mobile: satu kolom per layar, geser kiri-kanan, atau view Daftar sebagai default.
- Halaman: Tugasku, Konten, CRM › Pipeline, CRM › Follow-up (view Daftar), Proyek › detail.

### T4. Detail / Form (mengisi atau mengatur)

```
┌───────────────────────────────────────────────────────────┐
│ ‹ Kembali   Judul objek                     [Hapus]        │
├──────────────┬────────────────────────────────────────────┤
│ Isi          │ Bagian 1 (FormGrid)                        │
│ · Bagian 1   │ Bagian 2                                   │
│ · Bagian 2   │ …                                          │
├──────────────┴────────────────────────────────────────────┤
│ Ada perubahan belum disimpan     [Batal]  [Simpan]         │  sticky save bar
└───────────────────────────────────────────────────────────┘
```

- Daftar isi kiri di desktop, hilang di mobile. Save bar menempel bawah, muncul hanya bila ada perubahan; peringatan sebelum keluar (A#5).
- Halaman: Klien › Brand (tab Panduan), Klien › Setup, Pengaturan, Profil, Input data (form), kartu konten penuh `/konten/:id`.

### Pemetaan halaman → template

| Template | Halaman |
|---|---|
| T1 Dashboard | Beranda, Ringkasan, Iklan, Laporan |
| T2 List | Klien, Penjualan, Persetujuan, Brand›File, Kontak, Broadcast, Input data (riwayat) |
| T3 Board | Tugasku, Konten, Proyek, Pipeline, Follow-up |
| T4 Detail/Form | Brand›Panduan, Setup, Pengaturan, Profil, Input data (form), kartu konten |
| Khusus (dibiarkan) | CRM Inbox (tiga panel chat), Login/Invite/Reset |

Tidak ada layout yatim selain dua pengecualian yang disebut.

---

## 5. Standar komponen dan copy

### 5a. Komponen (satu untuk tiap kebutuhan)

| Kebutuhan | Pakai | Hapus / ganti | Cek |
|---|---|---|---|
| Judul halaman | `PageHeader` | `<h1>` manual di `CreativeView.tsx:41`, `Onboarding.tsx:45`; `<h2>` di `BrandKnowledge.tsx:448`; `Bento` sebagai judul di `ClientAlerts.tsx:17`; `PageHead` CRM | [code] |
| Filter tanggal | `RangeBar` | `DateRangePicker` di `Spend.tsx:118` dan `ReportView.tsx:256`; `Segmented` rentang di `Shopee.tsx:181`; tanpa filter di `AdminHome.tsx` | [code] |
| Kartu KPI | `KpiCard` (dengan perbandingan) | `StatTile` di `AdminHome.tsx:112-115`; `Tile` lokal di `Shopee.tsx:64` | [code] |
| Tabel | `DataTable` | Tabel `<table>` manual di `CreativeView.tsx:80-90`; `EntityTable` dan data-grid Sales (catatan di `admin/CLAUDE.md`) | [code] |
| Status | `Pill` + `TONE` | Chip status di Approvals (sudah dicatat di `admin/CLAUDE.md`) | [code] |
| Tombol | `Btn` primary (1 per halaman), secondary, ghost, danger via `ConfirmBtn` | Link berbentuk tombol `ClientDashboard.tsx:103` ("Report") | [code] |
| Toast | `useNotify()` | – | – |
| Kosong / loading / error | `Empty`, `CardSkeleton`, `ErrorState` | `ListSkeleton`, `ErrorPanel` di CRM | [code] |

### 5b. KPI card

- Label (1–2 kata) → angka besar → perubahan vs periode sebelumnya (▲▼ + warna sesuai arah baik) → catatan kecil (target, sumber).
- Angka tidak pernah disingkat beda-beda: di kartu pakai `Rp 12,4 jt`, di tabel pakai angka penuh `Rp 12.400.000`.
- Tooltip ⓘ untuk jargon (CPA, ROAS, CPL, CTR, CPM, CAPI) dengan satu kalimat Indonesia, wajib di portal client.

### 5c. Format

| Hal | Aturan | Contoh |
|---|---|---|
| Mata uang | `Rp` + spasi + titik ribuan; kartu boleh `rb` / `jt` / `M` | Rp 1.250.000 · Rp 1,25 jt |
| Persen | koma desimal, 1 angka | 3,4% |
| Rasio ROAS | 1–2 desimal + "x" | 3,2x |
| Angka besar | titik ribuan | 12.430 |
| Tanggal | `12 Des 2026`; rentang `1–30 Nov 2026`; jam WIB `14.05` | – |
| Kosong | "–", bukan 0 bila datanya tidak ada | – |

Format sudah ada di `lib/format` (`fmtRp`, `fmtNum`, `fmtPct`); cek bahwa semua halaman memakainya, termasuk tabel manual di `CreativeView.tsx:86`.

### 5d. Copy

- Subjudul halaman = pertanyaan yang dijawab, maks 1 kalimat. Contoh: Ringkasan: "Untung atau rugi dari iklan pada periode ini."
- Empty state = apa yang terjadi + apa yang harus dilakukan + tombol.
- Toast sesudah aksi: kata kerja lampau, ≤5 kata: "Tersimpan", "Permintaan dibuat" (A#4).
- Hindari slang ke client: "bonco", "Ack".

### 5e. Satu nama untuk satu hal

| Hal | Sekarang dipakai | Final |
|---|---|---|
| Nilai penjualan ÷ biaya iklan | ROAS, "Sales ÷ spend" (`Orders.tsx:64`), "Sales value per Rp 1 of ads" (`ReportView.tsx:204`) | **ROAS** + tooltip |
| Penjualan | Sales, Purchases, Purchases (CS sheet), Orders, Revenue | **Penjualan** (jumlah) dan **Nilai penjualan** (Rp); "Pembelian (dicatat CS)" hanya sebagai sumber |
| Biaya per lead | CPL, "Cost / Lead" (`MetaSections.tsx:111`), "avg per lead" | **CPL** + tooltip |
| Iklan | Ads, Creatives | **Iklan** |
| Tugas lead | Follow-ups, Tasks | **Follow-up** |
| Persetujuan | Approvals, "Waiting for your approval" | **Persetujuan** |

### 5f. Usulan untuk `GLOSSARY.md`

`GLOSSARY.md` sekarang hanya berisi istilah CRM untuk Dijual (Bisnis, Klien, Salinan, Nomor, Owner…). Tambahkan bagian **"App agensi"**:

- **Ringkasan**: halaman satu klien yang menjawab untung/rugi dari iklan. _Hindari_: Overview, dashboard.
- **Iklan**: halaman optimasi per campaign dan iklan. _Hindari_: Ads, Creatives.
- **Penjualan**: closing yang tercatat, apa pun sumbernya (sheet CS, Jubelio, Shopee). _Hindari_: Sales, Orders, Conversions.
- **Input data**: tempat memasukkan biaya, laporan iklan, dan file penjualan. _Hindari_: Spend.
- **Tugasku**: semua yang harus dikerjakan satu orang. _Hindari_: Today, Board.
- **Persetujuan**: permintaan ke klien untuk menyetujui konten. _Hindari_: Approval, ACC.
- **Follow-up**: tugas menghubungi lead di CRM. _Hindari_: CRM task.
- Metrik tetap Inggris: Spend, Leads, CPL, CPA, ROAS, CTR, CPM (aturan ini sudah ada di `admin/CLAUDE.md`, bagian Language).

Bahasa: label menu, judul, tombol, empty state dalam Indonesia; nama metrik Inggris. Ini melanjutkan A#17.

---

## 6. Temuan per halaman

Skor 1–5. **Jelas** = kejelasan fungsi, **Kons** = konsistensi, **Usab** = usability. Semua **[code]** kecuali disebut. Estimasi = waktu perbaikan.

| Halaman | Jelas | Kons | Usab | Temuan (apa → kenapa masalah → fix) | Prio | Estimasi |
|---|---|---|---|---|---|---|
| Overview global `AdminHome.tsx` | 3 | 2 | 3 | Rentang terkunci "bulan ini" (`:104,121,155`) → tidak bisa dibandingkan dengan halaman lain → pakai `RangeBar`. `StatTile` beda dari `KpiCard` (`:112`) → kartu terlihat lain → ganti. Grafik "Spend share" tidak dipakai untuk keputusan → buang, tambah kolom ROAS vs target. | Fix now | 1 hari |
| Spend `Spend.tsx` | 2 | 2 | 2 | Baca + input + filter klien dalam satu halaman (`:105-259`) → label "Spend" tidak bilang aksinya, dan angka spend dobel dengan Overview → pisah: input ke Input data, bagian baca dihapus. A#13 tetap berlaku. | Fix now | 1 hari |
| Klien › Overview `ClientDashboard.tsx` | 2 | 3 | 3 | Untuk klien Meta isinya = Ads (`:129`) → orang bolak-balik dua tab berisi sama → pangkas jadi Ringkasan: KPI cerita uang + tren + callout. Marketplace pakai komponen lain (`PlatformOverview`) → dua bentuk "overview" → satukan KPI row. Tombol "Report" adalah link berbentuk tombol (`:103`). | Fix now | 1,5 hari |
| Klien › Ads `CreativeView.tsx` | 3 | 2 | 3 | Judul `<h1>` manual (`:41`), tabel manual (`:80`) → beda dari halaman lain → `PageHeader`, `DataTable`. Ads tidak punya daftar "matikan hari ini"; kuadran dan grid ada di bawah KPI → tambah strip "Perlu tindakan" (alert + iklan "Lemah") di atas. | Fix now | 1 hari |
| Klien › Alerts `ClientAlerts.tsx` | 3 | 2 | 2 | Halaman 32 baris, judul = `Bento` (`:17`), tidak ada link ke iklan (A#9) → gabung ke Iklan. | Fix now | 0,5 hari |
| Klien › Sales `Conversions.tsx` | 2 | 2 | 2 | Label "Sales" tapi isi pertama upload 4 langkah (`:397-455`), subjudul 3 kalimat → hasil dulu, upload jadi tombol (A#12). Tiga `<h2>` manual (`:605-617`). | Fix now | 1 hari |
| Klien › Orders `Orders.tsx` | 3 | 2 | 3 | Sales + ad spend + "Sales ÷ spend" (`:59-64`) → ROAS dengan nama ketiga, dan tab hanya muncul untuk satu klien → gabung ke Penjualan (sumber Jubelio) dan ROAS ke Ringkasan. | Fix next | 0,5 hari |
| Klien › Shopee `Shopee.tsx` | 3 | 1 | 3 | Filter tanggal `Segmented` sendiri (`:181`), kartu `Tile` lokal (`:64`) → beda dari semua halaman → `RangeBar`, `KpiCard`; gabung ke Penjualan (sumber Shopee); koneksi ke Setup. | Fix next | 1 hari |
| Klien › Report `ReportView.tsx` | 4 | 2 | 3 | Default "bulan lalu" (`:219`) dan `DateRangePicker` (`:256`) → beda dari Overview (A#11). "Sales value per Rp 1 of ads" (`:204`) = ROAS dengan nama lain. | Fix next | 0,5 hari |
| Today `projects/Today.tsx` | 4 | 4 | 3 | Bagus, tapi tidak memuat approval yang direvisi klien dan follow-up CRM (A#8) → jadi Tugasku. | Fix next | 1,5 hari |
| Tasks `Board.tsx` | 3 | 3 | 2 | Label "Tasks" bentrok dengan CRM; subjudul "in four columns" menjelaskan bentuk, bukan fungsi (`:72`); tidak bisa edit (A#10) → jadi view Board di Tugasku. | Fix next | 0,5 hari |
| Projects `Projects.tsx` | 4 | 4 | 4 | Rapi, satu primary (`:94`). Tetap. | Polish | – |
| Content Plan `Planning.tsx` | 3 | 3 | 2 | Header berisi 4 aksi (`:106`) → tidak ada satu aksi utama; 11 progres (`worker/lib/planning.ts:59`, A#21) → kelompokkan 5 kolom, aksi sinkron Notion ke menu ⋯. | Fix next | 1 hari |
| Approvals `Approvals.tsx` | 3 | 3 | 3 | Satu file, dua pintu (`App.tsx:127,170`), judul beda per peran (`:268`) → global jadi view di Konten, klien tetap tab. | Fix next | 1 hari |
| Clients `Clients.tsx` | 4 | 3 | 3 | Aksi utama "Add a client in Settings" berupa link teks (`:22`) → tombol primary "Tambah klien" (A#15). | Polish | 0,5 hari |
| Assets `Assets.tsx` | 3 | 3 | 3 | Judul "Asset library" ≠ label "Assets" (`:112`) → gabung ke Brand › File. | Fix next | 0,5 hari |
| Brand knowledge `BrandKnowledge.tsx` | 4 | 2 | 3 | Judul `<h2>` (`:448`) bukan `PageHeader`; form panjang tanpa save bar (A#5) → T4 dengan sticky save bar. | Polish | 0,5 hari |
| Organic `Organic.tsx` | 4 | 3 | 3 | Subjudul bagus (`:223`); tab hanya muncul bila akun IG ada → tab Konten selalu ada, isi kosong mengarah ke Setup. | Polish | 0,5 hari |
| Onboarding `Onboarding.tsx` | 3 | 2 | 3 | `<h1>` manual (`:45`); terpisah dari Connect IG/Shopee → satukan jadi Setup. | Polish | 0,5 hari |
| CRM (semua) `crm/*` | 4 | 2 | 4 | Komponen kepala dan state sendiri (`PageHead`, `ErrorPanel`, `ListSkeleton`) → pakai standar app; 7 sub-menu (`CrmLayout.tsx:22-28`) → 5 + pengaturan. | Polish | 1 hari |
| Sidebar `AdminShell.tsx` | 2 | 3 | 3 | 9 item, grup "Tools" campur baca dan CRM (`:19-39`); label Inggris; tab ponsel diambil dari 4 item pertama (`:42`) yang bukan pilihan per peran → IA baru, tab ponsel per peran (Content: Tugasku, Konten, Klien, CRM). | Fix now | 1 hari |
| Frame klien `ClientFrame.tsx` | 2 | 3 | 3 | Tab muncul/hilang per koneksi (`:58-65`) → urutan tab berubah per klien; 6 item di More (`:67-76`) → 6 tab tetap + Lainnya (Laporan, Setup). | Fix now | 1 hari |
| Portal client `Layout.tsx` | 3 | 3 | 3 | Label "Creatives" (`:50`) ≠ tim "Ads"; jargon CPA/ROAS tanpa penjelasan; 6 tab di ponsel (A#20) → 5 tab dengan label sama dengan tim. | Fix next | 0,5 hari |

**Rata-rata sekarang:** Jelas 3,1 · Konsistensi 2,5 · Usability 2,9 · **total 2,6** (dari 22 baris di atas; dihitung dari skor, dibulatkan).

**Ringkasan checklist lintas halaman [code]:**

- Judul = label menu: gagal di 4 tempat (Ads tim / Creatives client, judul "Asset library" / menu "Assets", menu "Tasks" vs CRM "Follow-ups", judul client "Waiting for your approval" / menu "Approvals").
- Satu primary: gagal di Content Plan (4 aksi), Sales (3 primary dalam satu alur), Klien › Overview (tidak ada).
- Filter tanggal: 4 komponen, 3 default (bulan ini, bulan lalu, terkunci).
- KPI: 3 komponen (`KpiCard`, `StatTile`, `Tile`).
- Empty/loading/error: ada di hampir semua halaman (bagus), tapi CRM pakai komponen lain.
- Mobile dan aksesibilitas: target sentuh `min-h-11` (44px) dipakai konsisten di shell (`AdminShell.tsx:61`) — bagus; kontras dan fokus keyboard **belum dicek** (butuh run).

---

## 7. Roadmap

PR kecil, maks ±1 hari. File adalah titik awal; sentuh juga i18n (`lib/i18n.ts`) untuk label baru dan `worker/routes/roles.test.ts` untuk path baru.

### Fix now (bikin bingung atau salah ambil keputusan) — ±4,5 hari

| # | PR | File utama | Jam | Bergantung pada |
|---|---|---|---|---|
| 1 | Satu filter tanggal: `RangeBar` default bulan ini di Overview global, Spend, Report, Shopee | `lib/range.ts`, `pages/AdminHome.tsx`, `pages/Spend.tsx`, `components/report/ReportView.tsx`, `pages/Shopee.tsx` | 6 | Keputusan owner #7 |
| 2 | Satu kartu KPI + satu nama ROAS/CPL | `components/KpiCard.tsx`, `StatTile.tsx`, `Shopee.tsx:64`, `Orders.tsx:64`, `ReportView.tsx:204`, `MetaSections.tsx:111` | 5 | – |
| 3 | Ringkasan klien: pangkas `MetaSections full` jadi KPI cerita uang + tren; satukan dengan `PlatformOverview` | `pages/ClientDashboard.tsx`, `components/MetaSections.tsx`, `components/PlatformOverview.tsx` | 8 | 2 |
| 4 | Iklan: strip "Perlu tindakan" (alert + iklan Lemah, link ke kartu), hapus tab Alerts + redirect | `pages/CreativeView.tsx`, `components/AlertFeed.tsx`, `pages/ClientAlerts.tsx`, `ClientFrame.tsx`, `App.tsx` | 8 | 3 |
| 5 | Sidebar IA baru + label Indonesia + tab ponsel per peran | `components/AdminShell.tsx`, `shared/permissions.ts`, `lib/i18n.ts` | 6 | Keputusan owner #4 |
| 6 | Frame klien: 6 tab tetap + Lainnya | `components/ClientFrame.tsx`, `components/Layout.tsx` | 4 | 5 |

### Fix next (memperlambat kerja harian) — ±7 hari

| # | PR | File utama | Jam | Bergantung pada |
|---|---|---|---|---|
| 7 | Input data: pindah form spend + import laporan + wizard upload sales ke `/input`; redirect `/spend` | `pages/Spend.tsx` → `pages/Input.tsx`, `components/AdReportImport.tsx`, `pages/Conversions.tsx`, `App.tsx` | 8 | 5 |
| 8 | Penjualan: satu tabel dengan filter sumber (CS sheet, Jubelio, Shopee); redirect `/sales`, `/orders`, `/shopee` | `pages/Conversions.tsx`, `SalesGrid.tsx`, `Orders.tsx`, `Shopee.tsx` | 8 | 7 |
| 9 | Tugasku: gabung Today + Board, tambah revisi approval dan follow-up CRM milikku; isi disaring per peran (owner #8) | `pages/projects/Today.tsx`, `pages/Board.tsx`, `worker/routes/projects.ts` (`/plan/today`), `worker/routes/crmTasks.ts` | 8 | Keputusan owner #8 |
| 10 | Tugasku: view Board + edit kartu (A#10) | `pages/Board.tsx`, `components/Kanban.tsx` | 6 | 9 |
| 11 | Konten: rename, kelompokkan 11 progres jadi 5 kolom, aksi Notion ke menu ⋯; Persetujuan: rename + link langsung ke item | `pages/Planning.tsx`, `worker/lib/planning.ts` (hanya pengelompokan tampilan) | 8 | Keputusan owner #3 |
| 12 | Brand: gabung Assets sebagai tab File; Setup: gabung Onboarding + Connect | `pages/BrandKnowledge.tsx`, `pages/Assets.tsx`, `pages/Onboarding.tsx`, `ClientFrame.tsx` | 6 | 6 |
| 13 | Portal client: label sama dengan tim, tooltip jargon, Spend/CPA/ROAS/campaign tetap terlihat (owner #1) | `components/Layout.tsx`, `components/KpiCard.tsx`, `components/MetaSections.tsx` | 4 | 2, keputusan owner #1 |

### Polish — ±2,5 hari

| # | PR | File utama | Jam | Bergantung pada |
|---|---|---|---|---|
| 14 | Semua judul lewat `PageHeader`; CRM pakai `PageHeader`, `ErrorState`, `CardSkeleton` | `CreativeView.tsx`, `Onboarding.tsx`, `BrandKnowledge.tsx`, `pages/crm/data/shared.tsx` | 5 | – |
| 15 | Tabel manual → `DataTable` | `CreativeView.tsx:80`, `components/EntityTable.tsx` | 5 | – |
| 16 | CRM: Template + Nomor ke Pengaturan CRM (5 sub-menu) | `pages/crm/CrmLayout.tsx`, `App.tsx` | 3 | – |
| 17 | Uji guard: tambah aturan di `lib/uiStandard.test.ts` (satu filter tanggal, `PageHeader` wajib di halaman route) | `src/lib/uiStandard.test.ts` | 4 | 1, 14 |

Total ±13–16 hari termasuk review. PR 1, 2, 14, 15 bisa jalan paralel; PR 3→4, 5→6→12, 7→8, 9→10 berurutan.

---

### Status (14 Des 2026): semua PR roadmap sudah di-commit di `feat/platform` (belum di-push, belum dicek di browser)

| PR | Commit | PR | Commit |
|---|---|---|---|
| 1 + 2 | 137365d | 10 | 2f44703 |
| 3 | b1268d6 | 11 | f10341f |
| 4 | 7b690e9 | 12 | 0a68a1a |
| 5 | 1c904f9 | 13 | 26a1505 (terjemahan penjelasan istilah ikut masuk di e533dfc) |
| 6 | 50684fc | 14 | 9337210 |
| 7 | 817fc60 | 15 | 7fb73fa |
| 8 | e82a349 | 16 | cc3bd56 |
| 9 | 609adc0 | 17 | c498d7b |

Sisa yang sengaja ditunda: tabel penjualan gabungan lintas sumber (PR 8 memakai switch sumber), pratinjau impor `Conversions` belum di `DataTable`, kartu ponsel tabel campaign diganti tabel ringkas (budget/link click/CPC tidak tampil di ponsel).

## 8. Hasil validasi skenario

Klik dihitung dari halaman awal user setelah login. **Simulasi dari kode**, bukan pengamatan user.

| # | Skenario | Sekarang: klik / halaman | Usulan: klik / halaman | Catatan |
|---|---|---|---|---|
| 1 | Owner: "Klien X bulan ini untung atau rugi dari iklan?" | 3–4 klik / 2–3 halaman (Overview → Clients atau baris → Overview klien, lalu Orders atau Report untuk marketplace); tidak ada angka profit | **1 klik / 1–2 halaman** (Beranda sudah menunjukkan ROAS vs target; klik baris → Ringkasan) | Profit tampil setelah margin per klien diisi (owner #2) |
| 2 | Ads: "Iklan mana yang harus dimatikan hari ini?" | 3+ klik / 2–3 halaman per klien (Overview → klien → Ads, gulir lewat KPI, tren, campaign; Alerts di tab lain tanpa link) | **2 klik / 2 halaman** (Beranda → Iklan klien, strip "Perlu tindakan" paling atas) | Lintas klien sekaligus belum ada; bisa jadi daftar di Beranda nanti |
| 3 | Content: "Konten apa yang harus aku kerjakan hari ini dan mana yang nunggu approval?" | 3 klik / 3–4 halaman (Content Plan sebagai home → Today → Approvals → Tasks) | **0–1 klik / 1 halaman** (Tugasku; bagian "Menunggu klien") | Antrean lengkap tetap di menu Persetujuan |
| 4 | Sales/CS: "Lead dari iklan kemarin sudah di-follow up belum?" | 4+ klik / 2–3 halaman (CRM → Inbox, buka chat satu per satu untuk lihat kartu iklan, lalu Follow-ups); tidak bisa disaring "dari iklan + kemarin" | **2 klik / 1 halaman** (CRM → Pipeline, filter tersimpan "Dari iklan · kemarin · belum dibalas") | Filter ini fitur baru (data iklan sudah ada di thread, `inbox/AdCard.tsx`); tambah ke roadmap setelah PR 16 |
| 5 | Client: "Uang iklanku dipakai untuk apa dan hasilnya berapa penjualan?" | 0–1 klik / 1–2 halaman, tapi istilah CPA/ROAS tanpa penjelasan dan "Winners and boncos" terlihat | **0 klik / 1 halaman** (Ringkasan: "Rp X untuk iklan → Y chat → Z penjualan senilai Rp W", tooltip jargon) | Spend, CPA, ROAS boleh terlihat (owner #1) |

Semua skenario ≤3 klik dan ≤2 halaman di IA baru. Skenario 4 butuh satu fitur baru (filter), bukan hanya pindah menu.

---

## Keputusan untuk owner

Dijawab owner 12 Desember 2026. Roadmap dan struktur menu di atas sudah mengikuti jawaban ini.

| # | Pertanyaan | Jawaban | Dampak |
|---|---|---|---|
| 1 | Client boleh lihat Spend, CPA, ROAS dan tabel campaign? | **Boleh** | PR 13: angka tidak disembunyikan; cukup tooltip jargon |
| 2 | Margin / HPP per klien boleh disimpan untuk hitung profit? | **Boleh** | PR 3: Ringkasan menampilkan profit. Butuh kolom margin per klien (tambahan ±0,5 hari) |
| 3 | Approvals global jadi view di Konten? | **Tetap menu sendiri, akses cepat** | Sidebar 8 item; PR 11 hanya rename + link langsung ke item |
| 4 | Label full Indonesia, metrik tetap Inggris? | **Ya** | PR 5 jalan sesuai usulan |
| 5 | Siapa boleh input biaya; company-wide dipakai? | **Company-wide tidak dipakai; input hanya Owner dan Ads** | PR 7: hapus opsi company-wide, klien wajib dipilih; role Ads sudah punya fitur `spend` (`shared/permissions.ts`) |
| 6 | Nama "Winners and boncos"? | **Istilah Inggris yang umum** | PR 4: "Winners & Losers", sama untuk tim dan client |
| 7 | Default rentang tanggal? | **Bulan ini** | PR 1: default `month` (sudah default di `lib/range.ts:21`; Report dan Overview global ikut) |
| 8 | Follow-up CRM masuk Tugasku? | **Apa pun tugasnya, disesuaikan dengan role** | PR 9: Tugasku menampilkan tiap jenis tugas hanya ke role yang punya fiturnya (follow-up untuk CRM/Owner, kartu konten untuk Content, dst.) |

---

## Belum dicek

- **Tidak ada [live] atau [test].** Server lokal tidak bisa dijalankan dari sesi ini (izin menolak menambah konfigurasi ke `.claude/launch.json`). Database lokal dummy sudah siap di folder sementara sesi; untuk melanjutkan, tambahkan konfigurasi `wrangler dev` ke `.claude/launch.json` lalu jalankan ulang langkah 2 brief.
- Belum dilihat: tampilan 1440px dan 375px, login staf terbatas (Content, CRM) dan client, kontras, fokus keyboard, label ARIA.
- Tes 5 detik adalah simulasi. Uji ke 2–3 orang tim sebelum PR 5 (rename).
- Skor dan estimasi adalah penilaian dari kode; perlu dikoreksi setelah run.
- Saat audit ini ditulis, sesi lain sedang mengubah `pages/Conversions.tsx` dan `worker/routes/conversions.ts`; nomor baris di file itu bisa bergeser.
