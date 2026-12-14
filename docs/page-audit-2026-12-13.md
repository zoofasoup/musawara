# Audit halaman + riset open source — 13 Des 2026

Branch `feat/platform`. Lanjutan dari `docs/ui-ux-audit-2026-12-12.md` (menu dan template T1–T4). Bahasa singkat.

Cara audit (bisa diulang tiap bulan):

1. `node admin/dev/audit-server.mjs` menjalankan salinan lokal app tim (worker + D1 lokal + Vite di `localhost:5181/admin/`) dengan data dummy: 3 klien, 4 user per peran, 4 proyek, 33 task, 16 kartu konten, klien 900 dengan 75 hari data iklan. `--reset` menghapus datanya.
2. `PW_DIR=<playwright-core> node admin/dev/page-audit.mjs docs/page-audit-<tanggal>` membuka 48 halaman sebagai 4 peran (admin, konten, client, publik) di 1440px dan 375px. Hasilnya screenshot, state loading/kosong/error yang dipaksa, dan `results.json`.
3. Tes tugas dijalankan tangan di browser pane.

Label bukti: **[live]** produksi (tidak dipakai, audit hanya lokal), **[test]** dicoba di app lokal, **[code]** dibaca dari kode.

Batasan:
- Gateway WhatsApp tidak jalan lokal. Halaman CRM hanya dites tampilannya. Tugas CRM dinilai sebagian dari kode, ditulis di kartunya.
- Deteksi "state kosong" otomatis memakai teks petunjuk ("Belum ada…", "Tambahkan… pertama"). Skor 3 berarti tidak terdeteksi. Lihat screenshot `-empty.jpg` sebelum memperbaiki.
- Kontras tombol primary (gradien) terbaca 1.1:1 oleh skrip. Itu salah ukur, tidak dihitung.
- Sesi lain sedang mengubah `admin/` di branch yang sama. Papan Tugasku berubah di tengah audit (15:15 → 15:30); dua versi dicatat.

---

## 1. Ringkasan

- Rata-rata **3.9/5** di 38 halaman. Terendah: Proyek detail 3.0, CRM Pipeline 3.0, Pengaturan 3.1. Kategori terlemah: **State 2.9** (6 halaman <3).
- Temuan 1: **Proyek tidak usable.** Tes "buat proyek → 5 task → Board → assign → tenggat" **gagal** di halaman proyek: tidak ada Board, baris tidak bisa dibuka, 5 task = 15 interaksi.
- Temuan 2: **State hilang.** Input data, Pengaturan, Profil tanpa skeleton; 6 halaman error tanpa "Coba lagi".
- Temuan 3: **Bahasa campur** walau ID dipilih ("Projects", "Content calendar…", "Requests waiting…"); 2 h1 di semua tab klien.
- Keputusan open source: **Plate (MIT)** untuk editor blok, **TanStack Table + Kanban (dnd-kit)** yang sudah ada untuk Table/Board, **Schedule-X** (kalender), **SVAR Gantt core** (timeline), **cmdk** (Cmd+K). BlockNote ditolak sebagai pilihan utama (MPL + paket xl GPL).
- Spike lolos: editor blok + Table + Board jalan di React 19 + Tailwind kita, simpan ke worker, tugas PM selesai < 2 menit. Plate menambah ±175 KB gzip, dimuat hanya di halaman proyek.
- Estimasi total roadmap: **±17 hari kerja** (19 PR). PM inti (PR 1–9) ±9 hari.

---

## 2. Tabel skor semua halaman

Skor 1–5 per kategori A2, cara ukur A3. Rata² per baris.

| Halaman | Route | Jelas | Konsisten | Usability | State | Mobile | A11y | Performa | Rata² |
|---|---|---|---|---|---|---|---|---|---|
| Beranda | `/` | 4 | 4 | 5 | 3 | 4 | 5 | 3 | **4.0** |
| Tugasku (Daftar) | `/today` | 5 | 4 | 5 | 3 | 2 | 5 | 5 | **4.1** |
| Tugasku (Papan) | `/board` | 4 | 4 | 4 | 3 | 2 | 5 | 4 | **3.7** |
| Klien | `/clients` | 5 | 5 | 5 | 3 | 5 | 5 | 5 | **4.7** |
| Konten (kalender) | `/planning` | 4 | 3 | 4 | 3 | 4 | 5 | 4 | **3.9** |
| Kartu konten (halaman penuh) | `/planning/1` | 4 | 4 | 4 | 3 | 3 | 5 | 4 | **3.9** |
| Persetujuan | `/approvals` | 4 | 4 | 4 | 3 | 4 | 5 | 4 | **4.0** |
| Proyek (daftar) | `/projects` | 3 | 4 | 3 | 3 | 4 | 3 | 5 | **3.6** |
| Proyek (detail) | `/projects/1` | 3 | 3 | 1 | 3 | 3 | 4 | 4 | **3.0** |
| CRM Inbox | `/crm/inbox` | 3 | 3 | 3 | 3 | 3 | 4 | 3 | **3.1** |
| CRM Pipeline | `/crm/pipeline` | 3 | 4 | 3 | 2 | 3 | 4 | 2 | **3.0** |
| CRM Follow up | `/crm/tasks` | 3 | 4 | 3 | 2 | 3 | 4 | 5 | **3.4** |
| CRM Kontak | `/crm/contacts` | 4 | 4 | 3 | 3 | 3 | 5 | 5 | **3.9** |
| CRM Template | `/crm/templates` | 4 | 4 | 3 | 3 | 3 | 5 | 5 | **3.9** |
| CRM Broadcast | `/crm/broadcasts` | 4 | 4 | 3 | 3 | 3 | 5 | 5 | **3.9** |
| CRM Nomor | `/crm/connection` | 4 | 3 | 3 | 3 | 3 | 4 | 5 | **3.6** |
| Input data | `/input` | 5 | 4 | 4 | 1 | 4 | 5 | 4 | **3.9** |
| Pengaturan | `/settings` | 4 | 3 | 3 | 1 | 3 | 4 | 4 | **3.1** |
| Profil | `/profile` | 5 | 3 | 5 | 1 | 5 | 5 | 5 | **4.1** |
| Styleguide | `/styleguide` | 4 | 3 | 4 | 3 | 2 | 3 | 1 | **2.9** |
| Klien: Ringkasan | `/c/1` | 5 | 5 | 5 | 3 | 4 | 5 | 4 | **4.4** |
| Klien: Iklan | `/c/1/creatives` | 4 | 4 | 4 | 3 | 4 | 3 | 3 | **3.6** |
| Klien: Penjualan | `/c/1/sales` | 4 | 4 | 4 | 2 | 5 | 4 | 5 | **4.0** |
| Klien: Konten (organik) | `/c/1/organic` | 4 | 4 | 4 | 3 | 5 | 4 | 5 | **4.1** |
| Klien: Persetujuan | `/c/1/approvals` | 4 | 4 | 4 | 3 | 5 | 4 | 5 | **4.1** |
| Klien: Brand | `/c/1/brand` | 4 | 4 | 4 | 3 | 5 | 5 | 5 | **4.3** |
| Klien: Laporan | `/c/1/report` | 4 | 4 | 4 | 3 | 5 | 4 | 2 | **3.7** |
| Klien: File brand | `/c/1/assets` | 4 | 3 | 4 | 3 | 4 | 4 | 5 | **3.9** |
| Klien: Onboarding | `/c/1/onboarding` | 4 | 4 | 4 | 3 | 5 | 4 | 5 | **4.1** |
| Portal client: Ringkasan | `/c/1 (client)` | 5 | 4 | 5 | 3 | 4 | 4 | 4 | **4.1** |
| Portal client: Iklan | `/c/1/creatives (client)` | 4 | 4 | 4 | 3 | 3 | 4 | 2 | **3.4** |
| Portal client: Laporan | `/c/1/report (client)` | 5 | 4 | 4 | 3 | 4 | 5 | 5 | **4.3** |
| Portal client: Persetujuan | `/c/1/approvals (client)` | 4 | 4 | 5 | 3 | 4 | 5 | 5 | **4.3** |
| Portal client: Brand | `/c/1/brand (client)` | 4 | 4 | 4 | 5 | 4 | 4 | 4 | **4.1** |
| Login | `/login` | 5 | 5 | 5 | 4 | 5 | 5 | 4 | **4.7** |
| Undangan | `/invite/:token` | 4 | 4 | 3 | 4 | 5 | 4 | 4 | **4.0** |
| Reset password | `/reset/:token` | 4 | 5 | 4 | 4 | 5 | 5 | 4 | **4.4** |
| Share link laporan | `/share/:token` | 5 | 4 | 5 | 4 | 4 | 4 | 2 | **4.0** |

---

## 3. Kartu audit per halaman

Urutan: halaman tim (menu), halaman klien, portal client, publik. Kartu Proyek dan Tugasku juga dibahas di Bagian 4. Link bukti relatif ke `docs/`.

### Beranda — `/` — `admin/src/pages/AdminHome.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Klien mana yang butuh perhatian hari ini?" · User utama: Owner, tim Ads

Bukti: [1440](page-audit-2026-12-13/admin-beranda-1440.jpg) · [375](page-audit-2026-12-13/admin-beranda-375.jpg) · [loading](page-audit-2026-12-13/admin-beranda-loading.jpg) · [kosong](page-audit-2026-12-13/admin-beranda-empty.jpg) · [error](page-audit-2026-12-13/admin-beranda-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T1 |
| Usability tugas utama | 5 | 1 klik, 2 halaman, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 3 target <44px (mis. a "HHabi" 184x32, a "MMusafar" 184x32) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 3 | 1.5 dtk, 5 API; 1.3 dtk di 375px |

Tes tugas utama: Buka klien yang paling bermasalah → 1 klik, 2 halaman, berhasil
Temuan:
- Baris klien di 375px hanya 32px tinggi → susah diketuk → tinggikan baris ke 44px [test]
Kandidat open source: — · Prioritas: Polish, 1 jam

### Tugasku (Daftar) — `/today` — `admin/src/pages/projects/Today.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Apa yang harus saya kerjakan sekarang?" · User utama: Semua peran tim

Bukti: [1440](page-audit-2026-12-13/admin-tugasku-1440.jpg) · [375](page-audit-2026-12-13/admin-tugasku-375.jpg) · [loading](page-audit-2026-12-13/admin-tugasku-loading.jpg) · [kosong](page-audit-2026-12-13/admin-tugasku-empty.jpg) · [error](page-audit-2026-12-13/admin-tugasku-error.jpg) · [konten tugasku 1440](page-audit-2026-12-13/konten-tugasku-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 5 | 1 klik, 1 halaman, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 2 | tidak ada scroll samping; 16 target <44px (mis. a "Daftar" 63x40, a "Papan" 63x40) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.8 dtk, 7 API; 0.8 dtk di 375px |

Tes tugas utama: Tandai satu task selesai → 1 klik, 1 halaman, berhasil
Temuan:
- Label campur bahasa: "Task", "Move to Copy / Script" saat bahasa ID [test]
- 16 target sentuh <44px di 375px (link "Buka kartu", tombol "Selesai") [test]
Kandidat open source: — · Prioritas: Fix next, 2 jam

### Tugasku (Papan) — `/board` — `admin/src/pages/Board.tsx`
Template target: T3 · Fungsi: "Halaman ini menjawab: Task tim ada di kolom status mana?" · User utama: Tim konten

Bukti: [1440](page-audit-2026-12-13/admin-tugasku-board-1440.jpg) · [375](page-audit-2026-12-13/admin-tugasku-board-375.jpg) · [loading](page-audit-2026-12-13/admin-tugasku-board-loading.jpg) · [kosong](page-audit-2026-12-13/admin-tugasku-board-empty.jpg) · [error](page-audit-2026-12-13/admin-tugasku-board-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T3 |
| Usability tugas utama | 4 | v1 (15:15): gagal, tidak ada drag dan tidak bisa ubah PIC/tenggat. v2 (15:30, sesi lain, belum commit): drag + sheet edit, 3 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 2 | tidak ada scroll samping; 73 target <44px (mis. a "Daftar" 63x40, a "Papan" 63x40) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 4 | 1.1 dtk, 7 API; 1.1 dtk di 375px |

Tes tugas utama: Pindah task ke kolom lain lalu set PIC dan tenggat → v1 (15:15): gagal, tidak ada drag dan tidak bisa ubah PIC/tenggat. v2 (15:30, sesi lain, belum commit): drag + sheet edit, 3 klik, berhasil
Temuan:
- v1 yang di-commit: tiap kartu hanya punya select status + Hapus; tidak bisa assign atau ubah tenggat → tugas PM gagal [test] [admin-tugasku-board-1440.jpg](page-audit-2026-12-13/admin-tugasku-board-1440.jpg)
- v2 sedang dikerjakan sesi lain (PR 10 audit 12 Des): Kanban drag + sheet Edit task, sudah lolos tes [test] [admin-tugasku-board-1440-v2.jpg](page-audit-2026-12-13/admin-tugasku-board-1440-v2.jpg)
- Belum ada filter proyek di papan [test]
Kandidat open source: Sudah pakai `@dnd-kit` lewat `Kanban`. Pertahankan. · Prioritas: Fix now (selesaikan PR 10), 2 jam

### Klien — `/clients` — `admin/src/pages/Clients.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Klien mana yang mau saya buka?" · User utama: Semua tim

Bukti: [1440](page-audit-2026-12-13/admin-klien-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-error.jpg) · [konten klien 1440](page-audit-2026-12-13/konten-klien-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 5 | dibanding T2 |
| Usability tugas utama | 5 | 1 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.9 dtk, 5 API; 0.8 dtk di 375px |

Tes tugas utama: Buka satu klien → 1 klik, berhasil
Temuan: tidak ada yang berarti.
Kandidat open source: — · Prioritas: —

### Konten (kalender) — `/planning` — `admin/src/pages/Planning.tsx`
Template target: T3 · Fungsi: "Halaman ini menjawab: Konten apa yang tayang kapan?" · User utama: Tim konten

Bukti: [1440](page-audit-2026-12-13/admin-konten-1440.jpg) · [375](page-audit-2026-12-13/admin-konten-375.jpg) · [loading](page-audit-2026-12-13/admin-konten-loading.jpg) · [kosong](page-audit-2026-12-13/admin-konten-empty.jpg) · [error](page-audit-2026-12-13/admin-konten-error.jpg) · [konten home 1440](page-audit-2026-12-13/konten-home-1440.jpg) · [konten konten 1440](page-audit-2026-12-13/konten-konten-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 3 | dibanding T3 |
| Usability tugas utama | 4 | 3 klik (+ di tanggal, isi judul, Enter), berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 1 target <44px (mis. input "" 1x44) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 4 | 1.1 dtk, 13 API; 0.9 dtk di 375px |

Tes tugas utama: Buat kartu konten di tanggal tertentu → 3 klik (+ di tanggal, isi judul, Enter), berhasil
Temuan:
- Subjudul masih Inggris: "Content calendar and idea board…" `Planning.tsx:106` [test]
- Tiga tombol di kanan header (filter, Notifications, chip Notion) tanpa urutan template T3 [test]
Kandidat open source: Kalender dibuat sendiri. Kandidat Schedule-X kalau butuh minggu/drag antar hari. · Prioritas: Fix next, 2 jam

### Kartu konten (halaman penuh) — `/planning/1` — `admin/src/pages/planning/CardPage.tsx + CardEditor.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Apa isi dan status satu konten?" · User utama: Tim konten

Bukti: [1440](page-audit-2026-12-13/admin-konten-kartu-1440.jpg) · [375](page-audit-2026-12-13/admin-konten-kartu-375.jpg) · [loading](page-audit-2026-12-13/admin-konten-kartu-loading.jpg) · [kosong](page-audit-2026-12-13/admin-konten-kartu-empty.jpg) · [error](page-audit-2026-12-13/admin-konten-kartu-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T4 |
| Usability tugas utama | 4 | 2–3 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 3 | tidak ada scroll samping; 6 target <44px (mis. input "" 1x44, input "" 1x44) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 4 | 1.1 dtk, 11 API; 1.1 dtk di 375px |

Tes tugas utama: Ubah status dan caption → 2–3 klik, berhasil
Temuan:
- 6 target sentuh kecil di 375px [test]
- Isi kartu masih textarea, bukan editor blok [code] `CardEditor.tsx`
Kandidat open source: Body kartu → editor blok Plate (sama dengan halaman proyek). · Prioritas: v2, 1 hari

### Persetujuan — `/approvals` — `admin/src/pages/Approvals.tsx (TeamApprovals)`
Template target: T2 · Fungsi: "Halaman ini menjawab: Permintaan mana yang masih menunggu client?" · User utama: Owner, tim konten

Bukti: [1440](page-audit-2026-12-13/admin-persetujuan-1440.jpg) · [375](page-audit-2026-12-13/admin-persetujuan-375.jpg) · [loading](page-audit-2026-12-13/admin-persetujuan-loading.jpg) · [kosong](page-audit-2026-12-13/admin-persetujuan-empty.jpg) · [error](page-audit-2026-12-13/admin-persetujuan-error.jpg) · [konten persetujuan 1440](page-audit-2026-12-13/konten-persetujuan-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 4 | 1 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 2 target <44px (mis. input "" 1x44, input "" 1x44) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 4 | 1.1 dtk, 5 API; 1.1 dtk di 375px |

Tes tugas utama: Lihat status satu permintaan → 1 klik, berhasil
Temuan:
- Subjudul Inggris "Requests waiting on clients…" [test]
- Chip status masih buatan sendiri (lihat admin/CLAUDE.md, "left to move") [code]
Kandidat open source: — · Prioritas: Polish, 1 jam

### Proyek (daftar) — `/projects` — `admin/src/pages/projects/Projects.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Proyek besar bulan ini, sehat atau tidak?" · User utama: Owner, tim konten

Bukti: [1440](page-audit-2026-12-13/admin-proyek-1440.jpg) · [375](page-audit-2026-12-13/admin-proyek-375.jpg) · [loading](page-audit-2026-12-13/admin-proyek-loading.jpg) · [kosong](page-audit-2026-12-13/admin-proyek-empty.jpg) · [error](page-audit-2026-12-13/admin-proyek-error.jpg) · [konten proyek 1440](page-audit-2026-12-13/konten-proyek-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 3 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 3 | 7 interaksi (tombol, brand, pilih, nama, mulai, selesai, Create), berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 1 target <44px (mis. input "" 1x44) |
| Aksesibilitas | 3 | kontras <4.5: "At risk" 4.3, "At risk" 4.3 |
| Performa | 5 | 0.9 dtk, 5 API; 1.0 dtk di 375px |

Tes tugas utama: Buat proyek baru → 7 interaksi (tombol, brand, pilih, nama, mulai, selesai, Create), berhasil
Temuan:
- Menu "Projects" tidak diterjemahkan `AdminShell.tsx:25` [test]
- Pill "At risk" kontras 4.3:1 (<4.5) [test]
- Buat proyek butuh 7 interaksi; Notion cukup 2 (klik New, ketik judul) [test]
Kandidat open source: Database view (Table/Board/Timeline) di Bagian C. · Prioritas: Fix now, 3 jam

### Proyek (detail) — `/projects/1` — `admin/src/pages/projects/ProjectDetail.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Apa isi dan kemajuan satu proyek?" · User utama: Owner, tim konten

Bukti: [1440](page-audit-2026-12-13/admin-proyek-detail-1440.jpg) · [375](page-audit-2026-12-13/admin-proyek-detail-375.jpg) · [loading](page-audit-2026-12-13/admin-proyek-detail-loading.jpg) · [kosong](page-audit-2026-12-13/admin-proyek-detail-empty.jpg) · [error](page-audit-2026-12-13/admin-proyek-detail-error.jpg) · [konten proyek-detail 1440](page-audit-2026-12-13/konten-proyek-detail-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 3 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 3 | dibanding T4 |
| Usability tugas utama | 1 | GAGAL. 5 task = 15 interaksi (sheet tertutup tiap item). Tidak ada Board, baris tidak bisa dibuka, tidak bisa assign atau set tenggat di sini |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 3 | tidak ada scroll samping; 4 target <44px (mis. a "Open in Content Plan" 134x16, a "Open in Content Plan" 134x16) |
| Aksesibilitas | 4 | kontras <4.5: "At risk" 4.3 |
| Performa | 4 | 1.1 dtk, 5 API; 1.1 dtk di 375px |

Tes tugas utama: Tambah 5 task, pindah ke Board, assign, set tenggat → GAGAL. 5 task = 15 interaksi (sheet tertutup tiap item). Tidak ada Board, baris tidak bisa dibuka, tidak bisa assign atau set tenggat di sini
Temuan:
- Tidak ada view Table/Board/Kalender di halaman proyek [test]
- Baris item tidak bisa dibuka; hanya "Open in Content Plan" ke /planning (bukan ke kartu) `ProjectDetail.tsx:125` [test]
- Sheet "Add item" tertutup setelah tiap item `ProjectDetail.tsx:49` [test]
- Catatan proyek = teks polos 4000 karakter, bukan halaman [code] `worker/routes/projects.ts`
- Link "Open in Content Plan" tingginya 16px di 375px [test]
Kandidat open source: Ganti badan halaman: editor blok Plate + database view (spike Bagian 7). · Prioritas: Fix now, 4–5 hari (roadmap PR 1–8)

### CRM Inbox — `/crm/inbox` — `admin/src/pages/crm/CrmInbox.tsx`
Template target: T2+detail · Fungsi: "Halaman ini menjawab: Chat siapa yang harus dibalas?" · User utama: Tim CRM

Bukti: [1440](page-audit-2026-12-13/admin-crm-inbox-1440.jpg) · [375](page-audit-2026-12-13/admin-crm-inbox-375.jpg) · [loading](page-audit-2026-12-13/admin-crm-inbox-loading.jpg) · [kosong](page-audit-2026-12-13/admin-crm-inbox-empty.jpg) · [error](page-audit-2026-12-13/admin-crm-inbox-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 3 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 3 | dibanding T2+detail |
| Usability tugas utama | 3 | Tidak bisa dites: gateway WhatsApp tidak jalan lokal (15 API gagal 503). Dinilai dari layar kosong + [code] |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 3 | tidak ada scroll samping; 7 target <44px (mis. a "Inbox" 81x40, a "Pipeline" 94x40) |
| Aksesibilitas | 4 | h1=0 |
| Performa | 3 | 1.2 dtk, 21 API; 0.9 dtk di 375px |

Tes tugas utama: Balas satu chat → Tidak bisa dites: gateway WhatsApp tidak jalan lokal (15 API gagal 503). Dinilai dari layar kosong + [code]
Temuan:
- Tidak ada h1 [test]
- Usability dinilai sebagian dari kode karena gateway tidak tersedia [code]
Kandidat open source: — · Prioritas: Fix next, 1 jam

### CRM Pipeline — `/crm/pipeline` — `admin/src/pages/crm/pipeline/CrmPipeline.tsx`
Template target: T3 · Fungsi: "Halaman ini menjawab: Lead ada di tahap mana?" · User utama: Tim CRM

Bukti: [1440](page-audit-2026-12-13/admin-crm-pipeline-1440.jpg) · [375](page-audit-2026-12-13/admin-crm-pipeline-375.jpg) · [loading](page-audit-2026-12-13/admin-crm-pipeline-loading.jpg) · [kosong](page-audit-2026-12-13/admin-crm-pipeline-empty.jpg) · [error](page-audit-2026-12-13/admin-crm-pipeline-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 3 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T3 |
| Usability tugas utama | 3 | Tidak bisa dites (gateway). Board pakai `Kanban` [code] |
| State | 2 | loading ada, kosong tidak jelas, error+retry TIDAK |
| Mobile | 3 | tidak ada scroll samping; 7 target <44px (mis. a "Inbox" 81x40, a "Pipeline" 94x40) |
| Aksesibilitas | 4 | h1=0 |
| Performa | 2 | 4.4 dtk, 11 API; 1.1 dtk di 375px |

Tes tugas utama: Geser lead ke tahap berikut → Tidak bisa dites (gateway). Board pakai `Kanban` [code]
Temuan:
- Tidak ada h1 [test]
- Error API tidak menampilkan "Coba lagi" [test] [admin-crm-pipeline-error.jpg](page-audit-2026-12-13/admin-crm-pipeline-error.jpg)
- Muat 4.4 detik [test]
Kandidat open source: Sudah `Kanban`. Pertahankan. · Prioritas: Fix next, 2 jam

### CRM Follow up — `/crm/tasks` — `admin/src/pages/crm/CrmTasks.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Follow-up mana yang jatuh tempo?" · User utama: Tim CRM

Bukti: [1440](page-audit-2026-12-13/admin-crm-followup-1440.jpg) · [375](page-audit-2026-12-13/admin-crm-followup-375.jpg) · [loading](page-audit-2026-12-13/admin-crm-followup-loading.jpg) · [kosong](page-audit-2026-12-13/admin-crm-followup-empty.jpg) · [error](page-audit-2026-12-13/admin-crm-followup-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 3 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 3 | Tidak bisa dites (gateway) |
| State | 2 | loading ada, kosong tidak jelas, error+retry TIDAK |
| Mobile | 3 | tidak ada scroll samping; 7 target <44px (mis. a "Inbox" 81x40, a "Pipeline" 94x40) |
| Aksesibilitas | 4 | h1=0 |
| Performa | 5 | 0.8 dtk, 11 API; 1.1 dtk di 375px |

Tes tugas utama: Tandai follow-up selesai → Tidak bisa dites (gateway)
Temuan:
- Tidak ada h1 [test]
- Error tanpa "Coba lagi" [test]
Kandidat open source: Bisa pakai database view yang sama (Table) nanti. · Prioritas: Fix next, 1 jam

### CRM Kontak — `/crm/contacts` — `admin/src/pages/crm/CrmContacts.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Siapa saja kontak nomor ini?" · User utama: Tim CRM

Bukti: [1440](page-audit-2026-12-13/admin-crm-kontak-1440.jpg) · [375](page-audit-2026-12-13/admin-crm-kontak-375.jpg) · [loading](page-audit-2026-12-13/admin-crm-kontak-loading.jpg) · [kosong](page-audit-2026-12-13/admin-crm-kontak-empty.jpg) · [error](page-audit-2026-12-13/admin-crm-kontak-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 3 | Tidak bisa dites (gateway) |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 3 | tidak ada scroll samping; 7 target <44px (mis. a "Inbox" 81x40, a "Pipeline" 94x40) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.8 dtk, 11 API; 1.1 dtk di 375px |

Tes tugas utama: Cari satu kontak → Tidak bisa dites (gateway)
Temuan:
- 5 API gagal karena gateway [test]
Kandidat open source: Tabel → TanStack (sudah). · Prioritas: Polish

### CRM Template — `/crm/templates` — `admin/src/pages/crm/CrmTemplates.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Template balasan apa yang ada?" · User utama: Tim CRM

Bukti: [1440](page-audit-2026-12-13/admin-crm-template-1440.jpg) · [375](page-audit-2026-12-13/admin-crm-template-375.jpg) · [loading](page-audit-2026-12-13/admin-crm-template-loading.jpg) · [kosong](page-audit-2026-12-13/admin-crm-template-empty.jpg) · [error](page-audit-2026-12-13/admin-crm-template-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 3 | Tidak bisa dites (gateway) |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 3 | tidak ada scroll samping; 7 target <44px (mis. a "Inbox" 81x40, a "Pipeline" 94x40) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.8 dtk, 11 API; 0.8 dtk di 375px |

Tes tugas utama: Buat template → Tidak bisa dites (gateway)
Temuan: tidak ada yang berarti.
Kandidat open source: — · Prioritas: Polish

### CRM Broadcast — `/crm/broadcasts` — `admin/src/pages/crm/CrmCampaigns.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Broadcast apa yang terjadwal?" · User utama: Tim CRM

Bukti: [1440](page-audit-2026-12-13/admin-crm-broadcast-1440.jpg) · [375](page-audit-2026-12-13/admin-crm-broadcast-375.jpg) · [loading](page-audit-2026-12-13/admin-crm-broadcast-loading.jpg) · [kosong](page-audit-2026-12-13/admin-crm-broadcast-empty.jpg) · [error](page-audit-2026-12-13/admin-crm-broadcast-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 3 | Tidak bisa dites (gateway) |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 3 | tidak ada scroll samping; 7 target <44px (mis. a "Inbox" 81x40, a "Pipeline" 94x40) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.9 dtk, 13 API; 1.1 dtk di 375px |

Tes tugas utama: Buat broadcast → Tidak bisa dites (gateway)
Temuan: tidak ada yang berarti.
Kandidat open source: — · Prioritas: Polish

### CRM Nomor — `/crm/connection` — `admin/src/pages/crm/CrmConnection.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Nomor WhatsApp mana yang tersambung?" · User utama: Owner

Bukti: [1440](page-audit-2026-12-13/admin-crm-nomor-1440.jpg) · [375](page-audit-2026-12-13/admin-crm-nomor-375.jpg) · [loading](page-audit-2026-12-13/admin-crm-nomor-loading.jpg) · [kosong](page-audit-2026-12-13/admin-crm-nomor-empty.jpg) · [error](page-audit-2026-12-13/admin-crm-nomor-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 3 | dibanding T4 |
| Usability tugas utama | 3 | Tidak bisa dites (gateway) |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 3 | tidak ada scroll samping; 7 target <44px (mis. a "Inbox" 81x40, a "Pipeline" 94x40) |
| Aksesibilitas | 4 | h1=0 |
| Performa | 5 | 0.8 dtk, 7 API; 0.7 dtk di 375px |

Tes tugas utama: Sambungkan nomor → Tidak bisa dites (gateway)
Temuan:
- Tidak ada h1 di layar kosong; judul "WhatsApp numbers" h1 hanya saat data ada `CrmConnection.tsx:348` [test]
Kandidat open source: — · Prioritas: Polish

### Input data — `/input` — `admin/src/pages/Input.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Di mana saya memasukkan biaya dan laporan?" · User utama: Owner, tim Ads

Bukti: [1440](page-audit-2026-12-13/admin-input-data-1440.jpg) · [375](page-audit-2026-12-13/admin-input-data-375.jpg) · [loading](page-audit-2026-12-13/admin-input-data-loading.jpg) · [kosong](page-audit-2026-12-13/admin-input-data-empty.jpg) · [error](page-audit-2026-12-13/admin-input-data-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T4 |
| Usability tugas utama | 4 | 4 interaksi, berhasil |
| State | 1 | loading TIDAK, kosong tidak jelas, error+retry TIDAK |
| Mobile | 4 | tidak ada scroll samping; 1 target <44px (mis. input "" 1x44) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 4 | 1.0 dtk, 3 API; 1.0 dtk di 375px |

Tes tugas utama: Input biaya iklan satu klien → 4 interaksi, berhasil
Temuan:
- Tidak ada skeleton saat loading [test] [admin-input-data-loading.jpg](page-audit-2026-12-13/admin-input-data-loading.jpg)
- Error API tanpa "Coba lagi" [test]
Kandidat open source: — · Prioritas: Fix next, 1 jam

### Pengaturan — `/settings` — `admin/src/pages/AdminSettings.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Bagaimana menyambung Meta, klien, tim?" · User utama: Owner

Bukti: [1440](page-audit-2026-12-13/admin-pengaturan-1440.jpg) · [375](page-audit-2026-12-13/admin-pengaturan-375.jpg) · [loading](page-audit-2026-12-13/admin-pengaturan-loading.jpg) · [kosong](page-audit-2026-12-13/admin-pengaturan-empty.jpg) · [error](page-audit-2026-12-13/admin-pengaturan-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 3 | dibanding T4 |
| Usability tugas utama | 3 | 4–5 interaksi, berhasil |
| State | 1 | loading TIDAK, kosong tidak jelas, error+retry TIDAK |
| Mobile | 3 | tidak ada scroll samping; 5 target <44px (mis. input "Change photo for Habi" 1x44, input "Change photo for Musafar" 1x44) |
| Aksesibilitas | 4 | kontras <4.5: "Connect Meta in step 1 first, " 4.0, "Content" 3.4 |
| Performa | 4 | 1.1 dtk, 11 API; 1.1 dtk di 375px |

Tes tugas utama: Tambah anggota tim → 4–5 interaksi, berhasil
Temuan:
- Tidak ada skeleton, error tanpa "Coba lagi" [test]
- Banyak bagian dalam satu halaman panjang [test]
Kandidat open source: — · Prioritas: Fix next, 2 jam

### Profil — `/profile` — `admin/src/pages/Profile.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Akun saya" · User utama: Semua

Bukti: [1440](page-audit-2026-12-13/admin-profil-1440.jpg) · [375](page-audit-2026-12-13/admin-profil-375.jpg) · [loading](page-audit-2026-12-13/admin-profil-loading.jpg) · [kosong](page-audit-2026-12-13/admin-profil-empty.jpg) · [error](page-audit-2026-12-13/admin-profil-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 3 | dibanding T4 |
| Usability tugas utama | 5 | 2 klik, berhasil |
| State | 1 | loading TIDAK, kosong tidak jelas, error+retry TIDAK |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.8 dtk, 3 API; 0.8 dtk di 375px |

Tes tugas utama: Ganti nama → 2 klik, berhasil
Temuan:
- 3 tombol primary sekaligus (Save name, Set up, Change password) melanggar aturan 1 primary [test]
- Tanpa skeleton dan "Coba lagi" [test]
- Teks Inggris "Choose a new password" [test]
Kandidat open source: — · Prioritas: Polish, 1 jam

### Styleguide — `/styleguide` — `admin/src/pages/Styleguide.tsx`
Template target: — · Fungsi: "Halaman ini menjawab: Contoh semua komponen (internal)" · User utama: Developer

Bukti: [1440](page-audit-2026-12-13/admin-styleguide-1440.jpg) · [375](page-audit-2026-12-13/admin-styleguide-375.jpg) · [loading](page-audit-2026-12-13/admin-styleguide-loading.jpg) · [kosong](page-audit-2026-12-13/admin-styleguide-empty.jpg) · [error](page-audit-2026-12-13/admin-styleguide-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 3 | dibanding — |
| Usability tugas utama | 4 | — |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 2 | tidak ada scroll samping; 10 target <44px (mis. a "Overview" 80x40, a "Ads" 50x40) |
| Aksesibilitas | 3 | kontras <4.5: "Sync finished. 1.240 rows upda" 4.2, "Data may be stale: Musafar Ads" 4.0; h1=2 |
| Performa | 1 | 9.2 dtk, 3 API; 9.1 dtk di 375px |

Tes tugas utama: — → —
Temuan:
- Muat 9.2 detik dan 2 h1; wajar untuk halaman demo, tapi jangan dibuka di HP [test]
Kandidat open source: — · Prioritas: Polish

### Klien: Ringkasan — `/c/1` — `admin/src/pages/ClientDashboard.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Apakah iklan klien ini untung?" · User utama: Owner, Ads

Bukti: [1440](page-audit-2026-12-13/admin-klien-ringkasan-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-ringkasan-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-ringkasan-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-ringkasan-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-ringkasan-error.jpg) · [admin klien900-ringkasan 1440](page-audit-2026-12-13/admin-klien900-ringkasan-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 5 | dibanding T1 |
| Usability tugas utama | 5 | 0 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 1 target <44px (mis. input "" 1x44) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 4 | 1.0 dtk, 19 API; 1.0 dtk di 375px |

Tes tugas utama: Lihat ROAS bulan ini → 0 klik, berhasil
Temuan:
- Dua h1 (sr-only di `ClientFrame.tsx:123` + judul halaman) di semua tab klien [test]
Kandidat open source: — · Prioritas: Polish, 0.5 jam

### Klien: Iklan — `/c/1/creatives` — `admin/src/pages/CreativeView.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Iklan mana yang menang atau kalah?" · User utama: Ads

Bukti: [1440](page-audit-2026-12-13/admin-klien-iklan-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-iklan-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-iklan-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-iklan-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-iklan-error.jpg) · [admin klien900-iklan 1440](page-audit-2026-12-13/admin-klien900-iklan-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T1 |
| Usability tugas utama | 4 | 1–2 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 3 target <44px (mis. input "" 1x44, input "Search campaigns" 31x44) |
| Aksesibilitas | 3 | kontras <4.5: "paused" 4.3, "paused" 4.3; h1=2 |
| Performa | 3 | 1.2 dtk, 33 API; 1.1 dtk di 375px |

Tes tugas utama: Temukan iklan lemah → 1–2 klik, berhasil
Temuan:
- 33 request API per buka [test]
- 2 h1 [test]
Kandidat open source: — · Prioritas: Fix next, 3 jam (gabung request)

### Klien: Penjualan — `/c/1/sales` — `admin/src/pages/Sales.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Berapa penjualan klien ini?" · User utama: Owner, Ads

Bukti: [1440](page-audit-2026-12-13/admin-klien-penjualan-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-penjualan-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-penjualan-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-penjualan-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-penjualan-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 4 | 1 klik, berhasil |
| State | 2 | loading ada, kosong tidak jelas, error+retry TIDAK |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 4 | h1=2 |
| Performa | 5 | 0.9 dtk, 19 API; 0.9 dtk di 375px |

Tes tugas utama: Ganti sumber ke CS sheet → 1 klik, berhasil
Temuan:
- Error API tanpa "Coba lagi" [test]
- 2 h1 [test]
Kandidat open source: Tabel penjualan → `DataTable` (belum). · Prioritas: Fix next, 1 jam

### Klien: Konten (organik) — `/c/1/organic` — `admin/src/pages/Organic.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Bagaimana performa Instagram organik?" · User utama: Konten

Bukti: [1440](page-audit-2026-12-13/admin-klien-konten-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-konten-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-konten-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-konten-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-konten-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T1 |
| Usability tugas utama | 4 | 1 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 4 | h1=2 |
| Performa | 5 | 0.9 dtk, 17 API; 0.8 dtk di 375px |

Tes tugas utama: Lihat post terbaik → 1 klik, berhasil
Temuan:
- 2 h1 [test]
Kandidat open source: — · Prioritas: Polish

### Klien: Persetujuan — `/c/1/approvals` — `admin/src/pages/Approvals.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Apa yang perlu disetujui client ini?" · User utama: Konten

Bukti: [1440](page-audit-2026-12-13/admin-klien-persetujuan-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-persetujuan-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-persetujuan-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-persetujuan-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-persetujuan-error.jpg) · [konten klien-ringkasan 1440](page-audit-2026-12-13/konten-klien-ringkasan-1440.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 4 | 3–4 interaksi, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 4 | h1=2 |
| Performa | 5 | 0.9 dtk, 15 API; 0.8 dtk di 375px |

Tes tugas utama: Kirim permintaan baru → 3–4 interaksi, berhasil
Temuan:
- 2 h1 [test]
Kandidat open source: — · Prioritas: Polish

### Klien: Brand — `/c/1/brand` — `admin/src/pages/BrandKnowledge.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Apa pengetahuan brand klien ini?" · User utama: Semua

Bukti: [1440](page-audit-2026-12-13/admin-klien-brand-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-brand-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-brand-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-brand-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-brand-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T4 |
| Usability tugas utama | 4 | 2 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.8 dtk, 13 API; 0.9 dtk di 375px |

Tes tugas utama: Ubah satu catatan brand → 2 klik, berhasil
Temuan:
- Teks brand = textarea; cocok jadi halaman blok nanti [code]
Kandidat open source: Plate (v2). · Prioritas: v2

### Klien: Laporan — `/c/1/report` — `admin/src/pages/ClientReport.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Laporan bulan ini untuk client" · User utama: Owner

Bukti: [1440](page-audit-2026-12-13/admin-klien-laporan-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-laporan-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-laporan-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-laporan-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-laporan-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T1 |
| Usability tugas utama | 4 | 2 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 4 | h1=2 |
| Performa | 2 | 4.4 dtk, 13 API; 4.4 dtk di 375px |

Tes tugas utama: Buka laporan bulan lalu → 2 klik, berhasil
Temuan:
- Muat 4.4 detik [test]
Kandidat open source: — · Prioritas: Fix next, 2 jam

### Klien: File brand — `/c/1/assets` — `admin/src/pages/Assets.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: File apa yang dimiliki brand ini?" · User utama: Konten

Bukti: [1440](page-audit-2026-12-13/admin-klien-file-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-file-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-file-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-file-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-file-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 3 | dibanding T2 |
| Usability tugas utama | 4 | 2–3 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 2 target <44px (mis. input "" 1x44, input "" 1x44) |
| Aksesibilitas | 4 | h1=2 |
| Performa | 5 | 0.9 dtk, 15 API; 0.9 dtk di 375px |

Tes tugas utama: Upload file → 2–3 klik, berhasil
Temuan:
- Akan digabung ke Brand (PR 12 audit 12 Des) [code]
Kandidat open source: — · Prioritas: —

### Klien: Onboarding — `/c/1/onboarding` — `admin/src/pages/Onboarding.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Langkah setup klien baru" · User utama: Owner

Bukti: [1440](page-audit-2026-12-13/admin-klien-onboarding-1440.jpg) · [375](page-audit-2026-12-13/admin-klien-onboarding-375.jpg) · [loading](page-audit-2026-12-13/admin-klien-onboarding-loading.jpg) · [kosong](page-audit-2026-12-13/admin-klien-onboarding-empty.jpg) · [error](page-audit-2026-12-13/admin-klien-onboarding-error.jpg) · login sebagai admin (Owner)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T4 |
| Usability tugas utama | 4 | 1 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 4 | h1=2 |
| Performa | 5 | 0.9 dtk, 13 API; 0.9 dtk di 375px |

Tes tugas utama: Centang satu langkah → 1 klik, berhasil
Temuan:
- Bisa jadi template SOP per layanan (fitur owner B3) [code]
Kandidat open source: Template halaman Plate (v2). · Prioritas: v2

### Portal client: Ringkasan — `/c/1 (client)` — `admin/src/pages/ClientDashboard.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Apakah iklan saya untung?" · User utama: Client

Bukti: [1440](page-audit-2026-12-13/client-home-1440.jpg) · [375](page-audit-2026-12-13/client-home-375.jpg) · [loading](page-audit-2026-12-13/client-home-loading.jpg) · [kosong](page-audit-2026-12-13/client-home-empty.jpg) · [error](page-audit-2026-12-13/client-home-error.jpg) · login sebagai client (Approver, Musafar)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T1 |
| Usability tugas utama | 5 | 0 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 2 target <44px (mis. a "MTMusafar Team · MusafarProfil" 40x44, input "" 1x44) |
| Aksesibilitas | 4 | h1=0 |
| Performa | 4 | 1.0 dtk, 18 API; 1.3 dtk di 375px |

Tes tugas utama: Lihat hasil bulan ini → 0 klik, berhasil
Temuan:
- Tidak ada h1 yang terlihat (hanya sr-only tidak ada di portal) [test]
Kandidat open source: — · Prioritas: Polish

### Portal client: Iklan — `/c/1/creatives (client)` — `admin/src/pages/CreativeView.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Iklan saya mana yang jalan?" · User utama: Client

Bukti: [1440](page-audit-2026-12-13/client-iklan-1440.jpg) · [375](page-audit-2026-12-13/client-iklan-375.jpg) · [loading](page-audit-2026-12-13/client-iklan-loading.jpg) · [kosong](page-audit-2026-12-13/client-iklan-empty.jpg) · [error](page-audit-2026-12-13/client-iklan-error.jpg) · login sebagai client (Approver, Musafar)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T1 |
| Usability tugas utama | 4 | 1 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 3 | tidak ada scroll samping; 4 target <44px (mis. a "MTMusafar Team · MusafarProfil" 40x44, input "" 1x44) |
| Aksesibilitas | 4 | kontras <4.5: "paused" 4.3, "paused" 4.3 |
| Performa | 2 | 2.3 dtk, 30 API; 1.2 dtk di 375px |

Tes tugas utama: Lihat iklan terbaik → 1 klik, berhasil
Temuan:
- Muat 2.3 detik di desktop, 30 request [test]
Kandidat open source: — · Prioritas: Fix next

### Portal client: Laporan — `/c/1/report (client)` — `admin/src/pages/ClientReport.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Laporan bulanan" · User utama: Client

Bukti: [1440](page-audit-2026-12-13/client-laporan-1440.jpg) · [375](page-audit-2026-12-13/client-laporan-375.jpg) · [loading](page-audit-2026-12-13/client-laporan-loading.jpg) · [kosong](page-audit-2026-12-13/client-laporan-empty.jpg) · [error](page-audit-2026-12-13/client-laporan-error.jpg) · login sebagai client (Approver, Musafar)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T1 |
| Usability tugas utama | 4 | 1 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 1 target <44px (mis. a "MTMusafar Team · MusafarProfil" 40x44) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.9 dtk, 10 API; 2.6 dtk di 375px |

Tes tugas utama: Buka laporan → 1 klik, berhasil
Temuan:
- Muat 2.6 detik di 375px [test]
Kandidat open source: — · Prioritas: Polish

### Portal client: Persetujuan — `/c/1/approvals (client)` — `admin/src/pages/Approvals.tsx`
Template target: T2 · Fungsi: "Halaman ini menjawab: Apa yang perlu saya setujui?" · User utama: Client Approver

Bukti: [1440](page-audit-2026-12-13/client-persetujuan-1440.jpg) · [375](page-audit-2026-12-13/client-persetujuan-375.jpg) · [loading](page-audit-2026-12-13/client-persetujuan-loading.jpg) · [kosong](page-audit-2026-12-13/client-persetujuan-empty.jpg) · [error](page-audit-2026-12-13/client-persetujuan-error.jpg) · login sebagai client (Approver, Musafar)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T2 |
| Usability tugas utama | 5 | 2 klik, berhasil |
| State | 3 | loading ada, kosong tidak jelas, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 1 target <44px (mis. a "MTMusafar Team · MusafarProfil" 40x44) |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 5 | 0.9 dtk, 12 API; 0.9 dtk di 375px |

Tes tugas utama: Setujui satu permintaan → 2 klik, berhasil
Temuan:
- Teks "Waiting for your approval" belum diterjemahkan [test]
Kandidat open source: — · Prioritas: Polish

### Portal client: Brand — `/c/1/brand (client)` — `admin/src/pages/BrandKnowledge.tsx`
Template target: T4 · Fungsi: "Halaman ini menjawab: Catatan brand saya" · User utama: Client

Bukti: [1440](page-audit-2026-12-13/client-brand-1440.jpg) · [375](page-audit-2026-12-13/client-brand-375.jpg) · [loading](page-audit-2026-12-13/client-brand-loading.jpg) · [kosong](page-audit-2026-12-13/client-brand-empty.jpg) · [error](page-audit-2026-12-13/client-brand-error.jpg) · login sebagai client (Approver, Musafar)

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T4 |
| Usability tugas utama | 4 | 0 klik, berhasil |
| State | 5 | loading ada, kosong ada, error+retry ada |
| Mobile | 4 | tidak ada scroll samping; 1 target <44px (mis. a "MTMusafar Team · MusafarProfil" 40x44) |
| Aksesibilitas | 4 | h1=0 |
| Performa | 4 | 1.4 dtk, 10 API; 0.8 dtk di 375px |

Tes tugas utama: Baca catatan → 0 klik, berhasil
Temuan:
- Tidak ada h1 [test]
Kandidat open source: — · Prioritas: Polish

### Login — `/login` — `admin/src/pages/Login.tsx`
Template target: — · Fungsi: "Halaman ini menjawab: Masuk" · User utama: Semua

Bukti: [1440](page-audit-2026-12-13/public-login-1440.jpg) · [375](page-audit-2026-12-13/public-login-375.jpg) · login sebagai tanpa login

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 5 | dibanding — |
| Usability tugas utama | 5 | 3 interaksi, berhasil |
| State | 4 | tidak dipaksa (halaman publik) |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 4 | 1.0 dtk, 2 API; 0.9 dtk di 375px |

Tes tugas utama: Login → 3 interaksi, berhasil
Temuan:
- 2 request gagal saat belum login (401 /auth/me, wajar) [test]
Kandidat open source: — · Prioritas: —

### Undangan — `/invite/:token` — `admin/src/pages/Invite.tsx`
Template target: — · Fungsi: "Halaman ini menjawab: Buat akun dari undangan" · User utama: Orang baru

Bukti: [1440](page-audit-2026-12-13/public-invite-1440.jpg) · [375](page-audit-2026-12-13/public-invite-375.jpg) · login sebagai tanpa login

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding — |
| Usability tugas utama | 3 | Pesan error tampil, tapi tanpa h1 dan tanpa elemen fokus |
| State | 4 | tidak dipaksa (halaman publik) |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 4 | h1=0 |
| Performa | 4 | 1.1 dtk, 4 API; 0.7 dtk di 375px |

Tes tugas utama: Buka link salah → Pesan error tampil, tapi tanpa h1 dan tanpa elemen fokus
Temuan:
- Token salah: tidak ada tombol "ke halaman login" (0 elemen fokus) [test]
Kandidat open source: — · Prioritas: Polish, 0.5 jam

### Reset password — `/reset/:token` — `admin/src/pages/Reset.tsx`
Template target: — · Fungsi: "Halaman ini menjawab: Buat password baru" · User utama: Semua

Bukti: [1440](page-audit-2026-12-13/public-reset-1440.jpg) · [375](page-audit-2026-12-13/public-reset-375.jpg) · login sebagai tanpa login

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 4 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 5 | dibanding — |
| Usability tugas utama | 4 | Pesan error tampil |
| State | 4 | tidak dipaksa (halaman publik) |
| Mobile | 5 | tidak ada scroll samping; 0 target <44px |
| Aksesibilitas | 5 | fokus terlihat, kontras ok |
| Performa | 4 | 1.0 dtk, 2 API; 1.1 dtk di 375px |

Tes tugas utama: Buka link salah → Pesan error tampil
Temuan:
- Teks "Choose a new password" Inggris [test]
Kandidat open source: — · Prioritas: Polish

### Share link laporan — `/share/:token` — `admin/src/pages/ShareView.tsx`
Template target: T1 · Fungsi: "Halaman ini menjawab: Hasil iklan untuk dibagikan" · User utama: Client / pihak luar

Bukti: [1440](page-audit-2026-12-13/public-share-1440.jpg) · [375](page-audit-2026-12-13/public-share-375.jpg) · login sebagai tanpa login

| Kategori | Skor | Catatan |
|---|---|---|
| Kejelasan fungsi | 5 | dinilai dari 5 detik pertama di screenshot |
| Konsistensi template | 4 | dibanding T1 |
| Usability tugas utama | 5 | 0 klik, berhasil |
| State | 4 | tidak dipaksa (halaman publik) |
| Mobile | 4 | tidak ada scroll samping; 2 target <44px (mis. input "" 1x44, input "Search campaigns" 31x44) |
| Aksesibilitas | 4 | kontras <4.5: "paused" 4.3 |
| Performa | 2 | 2.0 dtk, 22 API; 1.8 dtk di 375px |

Tes tugas utama: Lihat hasil → 0 klik, berhasil
Temuan:
- 22 request; muat 2 detik [test]
Kandidat open source: — · Prioritas: Polish


---

## 4. Project Management

### 4.1 Tes tugas PM [test]

Tugas: "buat proyek → tambah 5 task → pindah ke Board → assign → set due date". Login admin, app lokal, 13 Des.

| Langkah | App sekarang | Spike (Bagian 7) |
|---|---|---|
| Buat proyek | 7 interaksi di sheet "New project" | belum di spike (pakai proyek 5) |
| Tambah 5 task | 15 interaksi; sheet tertutup tiap item | 5× ketik + Enter, fokus tetap di baris baru |
| Pindah ke Board | tidak ada Board di halaman proyek; harus ke `/board` (semua klien) | 1 klik switch Tabel/Board |
| Assign | v1: tidak bisa. v2 (sesi lain, belum commit): lewat sheet di `/board` | 2 klik di sel PIC |
| Due date | v1: tidak bisa. v2: lewat sheet | 1 isian di sel Tenggat |
| Hasil | **GAGAL** (v1), ±3 menit lintas 2 halaman (v2) | **berhasil, ±1,5 menit** |

Bukti:

| App sekarang: proyek detail | Papan v1 (15:15) | Papan v2 (15:30, sesi lain) |
|---|---|---|
| ![Proyek detail](page-audit-2026-12-13/admin-proyek-detail-1440.jpg) | ![Papan v1](page-audit-2026-12-13/admin-tugasku-board-1440.jpg) | ![Papan v2](page-audit-2026-12-13/admin-tugasku-board-1440-v2.jpg) |

### 4.2 Lima alasan PM belum usable

1. **Halaman proyek bukan tempat kerja.** Isinya daftar baca-saja. Tidak ada Table, Board, atau Kalender di dalam proyek. `ProjectDetail.tsx:142` hanya punya Edit / Attach / Add item. [test]
2. **Item tidak bisa dibuka.** Baris task tidak punya halaman atau peek. Kartu konten hanya ditautkan ke `/planning` umum, bukan ke kartunya (`ProjectDetail.tsx:125`). [test]
3. **Menambah banyak task lambat.** Sheet "Add item" tertutup setelah tiap item (`ProjectDetail.tsx:49`): 3 interaksi per task. Notion: ketik + Enter. [test]
4. **Data proyek tersebar di 3 tempat.** Task di `/board`, konten di `/planning`, proyek di `/projects`. Tiap tempat punya filter dan aksi berbeda. Pindah konteks terus. [test]
5. **Tidak ada dokumen.** Catatan proyek = teks polos maks 4000 karakter (`worker/routes/projects.ts`). Brief, SOP, notulen tidak punya tempat. Tim kembali ke Notion. [code]

### 4.3 Checklist kesetaraan Notion (B2)

Ada / Sebagian / Tidak · prioritas Wajib v1 / v2 / Tidak perlu · rencana.

**Struktur & navigasi**

| Fitur | Sekarang | Prioritas | Library / rencana | Estimasi |
|---|---|---|---|---|
| Sidebar pohon halaman, drag pindah | Tidak | v2 | tabel `pages` + `Kanban`-style tree dari dnd-kit sortable | 2 hari |
| Favorit, recent | Tidak | v2 | kolom di `page_members` | 0.5 hari |
| Breadcrumb | Ada (`PageHeader`) | Wajib v1 | pakai yang ada | — |
| Halaman penuh / side peek / modal | Sebagian (kartu konten saja) | Wajib v1 | `Sheet` yang ada sebagai peek, route `?peek=` | 1 hari |
| Search global + Cmd+K | Tidak | Wajib v1 | **cmdk** (MIT) | 1 hari |
| Template halaman & database | Tidak | v2 (jadi fitur owner SOP) | baris `pages.is_template` + duplikat | 1 hari |

**Editor blok**

| Fitur | Sekarang | Prioritas | Library / rencana | Estimasi |
|---|---|---|---|---|
| Teks, heading, to-do, bullet/numbered, quote, divider | Tidak | Wajib v1 | **Plate** basic-nodes + list (terbukti di spike) | — (spike) |
| Toggle, callout, code | Tidak | v2 | `@platejs/toggle`, `callout`, `code-block` | 0.5 hari |
| Gambar / file / embed link | Tidak | v2 | `@platejs/media` + upload R2/Assets yang ada | 1 hari |
| Tabel sederhana | Tidak | v2 | `@platejs/table` | 0.5 hari |
| Slash `/`, drag handle, markdown shortcut | Tidak | Wajib v1 | spike: `/` menu sendiri, `@platejs/dnd`, inputRules. v1: ganti ke `@platejs/slash-command` | 0.5 hari |
| Turn-into | Tidak | v2 | menu blok dari drag handle | 0.5 hari |
| Mention @orang, @halaman, @tanggal | Tidak | Wajib v1 (@orang) | `@platejs/mention` + `@platejs/date` | 1 hari |
| Komentar inline + per halaman, resolve | Tidak | v2 | `@platejs/comment` + tabel `comments` | 2 hari |
| Undo/redo, autosave | Tidak | Wajib v1 | bawaan Plate + autosave 1 dtk (spike) | — |
| Riwayat versi | Tidak | v2 | tabel `page_versions` (snapshot tiap 10 menit) | 1 hari |
| Kolaborasi realtime | Tidak | v2 | Yjs + `@platejs/yjs` + Durable Object (`y-durableobjects`) | 3 hari |

**Database**

| Fitur | Sekarang | Prioritas | Library / rencana | Estimasi |
|---|---|---|---|---|
| Properti text, number, select, status, date, person, checkbox, URL | Sebagian (kolom tetap task/kartu) | Wajib v1 | kolom tetap untuk task; `properties` untuk tambahan | 2 hari |
| Multi-select, date range, file, relation, rollup, formula, created/edited by | Tidak | v2 | `properties.kind` baru satu per satu | 3 hari |
| View Table | Sebagian (DataTable di tempat lain) | Wajib v1 | **TanStack Table** + `reui/data-grid` (spike) | — |
| View Board | Ada di `/board` (v2 sesi lain) | Wajib v1 | `Kanban` (dnd-kit) di dalam proyek | 0.5 hari |
| View Calendar | Ada untuk konten saja | Wajib v1 | **Schedule-X** atau kalender `Planning` yang ada | 1 hari |
| View Timeline (Gantt) | Tidak | v2 | **SVAR React Gantt** core | 2 hari |
| View List, Gallery | List ada (Tugasku) | v2 | komponen sendiri | 1 hari |
| Filter, sort, group by, hide property | Sebagian (filter klien) | Wajib v1 (filter, sort, group) | TanStack (sort/filter/grouping) | 1.5 hari |
| Saved views per database | Tidak | Wajib v1 | tabel `views` (JSON config) | 1 hari |
| Tiap baris = halaman dengan editor | Tidak (kecuali kartu konten) | Wajib v1 | `documents` per task + peek | 1 hari |
| Inline edit sel, keyboard di tabel | Tidak | Wajib v1 | spike: inline edit; keyboard nav TanStack | 1 hari |
| Bulk edit | Tidak | v2 | row selection TanStack | 1 hari |
| Sub-task, dependency | Tidak | v2 | `tasks.parent_id`, `task_links` | 1.5 hari |

**Kerja tim**

| Fitur | Sekarang | Prioritas | Library / rencana | Estimasi |
|---|---|---|---|---|
| Assignee, due date | Ada di data, edit hanya di `/board` v2 | Wajib v1 | sel Table + peek | — (spike) |
| Reminder & notifikasi | Sebagian (notifikasi konten) | v2 | cron yang ada + tabel `notifications` | 1.5 hari |
| My tasks lintas proyek | Ada (Tugasku) | Wajib v1 | pertahankan | — |
| Permission per halaman (tim, client lihat/komentar), share link | Sebagian (per klien) | v2 | `page_members` + aturan `canReachClient` | 2 hari |
| Activity log per halaman | Tidak | v2 | tabel `activity` | 1 hari |

Semua item "Wajib v1" punya library atau rencana build: total ±9 hari (PR 1–9 di Bagian 8).

### 4.4 Fitur tambahan owner (B3)

Owner memilih keempatnya.

| Fitur | Masuk di mana | Didukung Plate / stack? |
|---|---|---|
| **Proyek ↔ client & spend iklan** | Properti tetap `client_id` (sudah ada) + blok khusus "Spend & hasil" di halaman proyek: baca `dashboard_sales` dan spend klien untuk rentang proyek. Rollup di database proyek: spend, leads, ROAS. | Ya. Plate custom void element (React biasa) yang memanggil API kita. |
| **Konten → approval → posting** | Database "Konten" = `content_plans` yang ada, view Board per status. Tombol "Minta approval" di peek memakai alur Approvals yang ada; status Scheduled/Posted dari Notion/IG tetap. | Ya. Peek = komponen kita; editor hanya untuk caption/brief. |
| **Time tracking per client** | Tabel baru `time_entries` (user, task, client, menit, tanggal). Tombol start/stop di peek task. Rollup jam per proyek dan per klien. Laporan di Beranda/Ringkasan klien. | Tidak butuh editor. TanStack untuk tabel jam. |
| **Template SOP per layanan** | `pages.is_template` + `template_kind` (Ads, Konten, Onboarding). "Proyek baru dari template" menyalin dokumen + task default (tenggat relatif ke tanggal mulai). Onboarding klien (`/c/:id/onboarding`) pindah ke template ini. | Ya. Dokumen Plate = JSON, gampang disalin. |

### 4.5 Model data (B4)

Prinsip: **task dan kartu konten tetap tabel sendiri** (sudah dipakai Tugasku, Notion sync, approvals, health proyek). Yang baru: halaman, dokumen, properti tambahan, view. Ini lebih aman daripada memindah semua ke tabel `rows` generik.

```
pages            id, parent_id → pages, kind (page|project|database|template), title, icon,
                 client_id → clients, project_id → projects (nullable), position, is_template,
                 template_kind, created_by, created_at, updated_at, archived_at
documents        page_id PK → pages, task_id → tasks (nullable, unik), card_id → content_plans (nullable, unik),
                 body_json TEXT (Plate value), version INT, updated_by, updated_at
page_versions    id, page_id, body_json, created_by, created_at        -- snapshot tiap 10 menit
databases        id, page_id → pages, source (tasks|content_plans|custom), title
properties       id, database_id, key, label, kind (text|number|select|multi|date|person|checkbox|url|relation|rollup),
                 options_json, position
property_values  property_id, row_ref (task:12 / card:8 / row:3), value_json   PK(property_id,row_ref)
rows             id, database_id, title, created_by, ...                -- hanya untuk database "custom"
views            id, database_id, name, kind (table|board|calendar|timeline|list),
                 config_json (filter, sort, group, hidden, kolom board), position, created_by
comments         id, page_id, block_id (nullable), parent_id, body, author_id, resolved_at, created_at
activity         id, page_id, row_ref, actor_id, action, diff_json, created_at
time_entries     id, user_id, client_id, task_id (nullable), minutes, day, note, created_at
page_members     page_id, user_id (atau client_role), access (edit|comment|view), favorite, last_seen_at
```

Dibanding sekarang:

| Sekarang | Jadi |
|---|---|
| `projects` (0035) + `projects.notes` 4000 karakter | `projects` tetap. Tiap proyek dapat satu `pages` (kind=project) dan `documents` untuk catatan. |
| `tasks` (status, owner_user_id, due, project_id) | Tetap. Isi task = `documents.task_id`. Properti tambahan lewat `property_values`. |
| `content_plans` (+ format, thumbnail) | Tetap. Body kartu boleh pindah ke `documents.card_id` (v2). Notion sync tidak berubah. |
| Tidak ada | `views`, `comments`, `activity`, `time_entries`, `page_members` |

Rencana migrasi tanpa kehilangan data:

1. Migrasi 0039 membuat tabel baru saja. Tidak mengubah tabel lama.
2. Backfill idempoten: untuk tiap `projects` buat `pages` (kind=project) dan `documents` dengan `projects.notes` dibungkus sebagai paragraf Plate (satu baris = satu paragraf, sama seperti spike).
3. Buat satu `databases` (source=tasks) dan satu (source=content_plans) per proyek, plus view default Table dan Board.
4. `projects.notes` tetap diisi (teks polos dari dokumen) selama 1 rilis, supaya rollback aman.
5. Setelah 2 minggu tanpa masalah: berhenti menulis `projects.notes`.
6. Urutan deploy: backup D1 → apply 0039 → jalankan backfill → deploy worker → deploy SPA.

### 4.6 Wireframe

Halaman proyek (desktop):

```
┌ Sidebar ─────────┐┌──────────────────────────────────────────────────────────────┐
│ Kerja            ││ Proyek › Musafar › Umroh Ramadhan 2027           ⌘K  Bagikan │
│  Beranda         ││                                                              │
│  Tugasku         ││ 🕋 Umroh Ramadhan 2027                                       │
│ Proyek           ││ [● Musafar] 23 Nov → 11 Feb  PIC: Rina   29% ▓▓▓░░░ At risk  │
│  ▾ Umroh Ramadhan││ Spend Rp 12,4 jt · Leads 342 · ROAS 3,1   (blok "Spend")     │
│     Brief        ││ ──────────────────────────────────────────────────────────── │
│     SOP Ads      ││ ⋮⋮ # Tujuan                                                  │
│  ▸ Rebranding IG ││ ⋮⋮ Onboarding klien dalam 2 minggu.                         │
│  + Proyek baru   ││ ⋮⋮ ☑ Kick-off   ☐ Akses akun iklan   @Dimas  📅 20 Des       │
│ Produksi         ││ ⋮⋮ /  ← menu blok                                            │
│  Konten          ││ ──────────────────────────────────────────────────────────── │
│  Persetujuan     ││ Task 14   [Tabel|Board|Kalender|Timeline]  Filter Sort Group │
│ Penjualan · CRM  ││ ┌ database view (lihat bawah) ───────────────────────────┐   │
└──────────────────┘└──────────────────────────────────────────────────────────────┘
```

Database view (Table):

```
 Task 14                         [Tabel] Board  Kalender  Timeline   ⚲ Filter ⇅ Sort ▦ Group  + Task
┌───────────────────────────────┬──────────┬────────────┬──────────┬─────────┬───────────┐
│ Nama                          │ Status   │ PIC        │ Tenggat  │ Jenis   │ ⏱ Jam     │
├───────────────────────────────┼──────────┼────────────┼──────────┼─────────┼───────────┤
│ Brief kreatif            Buka │ To do  ▾ │ Rina     ▾ │ 20 Des   │ Task    │ 1j 30m ▶  │
│ Reels doa safar #6       Buka │ Review ▾ │ Dimas    ▾ │ 14 Des   │ Konten  │ —         │
│ Setup campaign Meta      Buka │ Doing  ▾ │ —        ▾ │ 12 Des ! │ Task    │ 0j 45m ▶  │
│ + Task baru, tekan Enter                                                                │
└─────────────────────────────────────────────────────────────────────────────────────────┘
 Board = kolom per Status (Kanban kita, drag). Kalender = tenggat. Timeline = mulai–tenggat.
```

Side peek (klik "Buka" atau baris):

```
                                   ┌───────────────────────────────── ⤢  ✕ ┐
                                   │ Brief kreatif                          │
                                   │ Status   [To do ▾]   PIC [Rina ▾]      │
                                   │ Tenggat  [20/12/2026] Proyek Umroh R.  │
                                   │ Jam      1j 30m  [▶ Mulai]             │
                                   │ [Minta approval client]  (kartu konten)│
                                   │ ────────────────────────────────────── │
                                   │ ⋮⋮ Isi task: editor blok yang sama     │
                                   │ ⋮⋮ ☐ Kumpulkan foto jamaah             │
                                   │ ────────────────────────────────────── │
                                   │ Komentar (2)        Aktivitas          │
                                   │ Rina: draft sudah di Drive · Resolve   │
                                   └────────────────────────────────────────┘
 Phone: Sheet bawah (sudah ada). ⤢ = buka penuh di /projects/:id/t/:taskId.
```

---

## 5. Riset open source

Semua lisensi dicek **13 Des 2026** dari file LICENSE di tarball npm dan di repo GitHub. Ragu = tidak boleh.

### 5.1 Daftar lisensi

| Paket | Versi | Lisensi | Repo | Catatan |
|---|---|---|---|---|
| `platejs`, `@platejs/*` (core, basic-nodes, list, indent, dnd, markdown, slash-command, mention, comment, table, toggle, callout, code-block, media, link, date, yjs, selection, combobox, floating, resizable, suggestion, ai) | 53.5.x | MIT | [udecode/plate](https://github.com/udecode/plate) | `@plate-pro/*`, `@plate-business/*`, template berbayar, Plate Space/Agent **di luar**. Jangan pasang. |
| `@tiptap/core`, `react`, `starter-kit`, `pm`, `extension-collaboration` | 3.35.2 | MIT | [ueberdosis/tiptap](https://github.com/ueberdosis/tiptap) | Tiptap Cloud/Pro terpisah |
| `novel` | 1.0.2 | Apache-2.0 | [steven-tey/novel](https://github.com/steven-tey/novel) | push terakhir 18 Jan 2025 (mati) |
| `@blocknote/core`, `react`, `mantine`, `shadcn` | 0.57.1 | MPL-2.0 | [TypeCellOS/BlockNote](https://github.com/TypeCellOS/BlockNote) | hati-hati |
| `@blocknote/xl-*` (multi-column, ai, pdf, docx) | 0.57.1 | GPL-3.0 atau komersial | sama | **tidak boleh** |
| `lexical` | 0.54.0 | MIT | [facebook/lexical](https://github.com/facebook/lexical) | |
| `@yoopta/editor` | 6.0.5 | MIT di repo, **tanpa LICENSE di paket npm** | [yoopta-editor/Yoopta-Editor](https://github.com/yoopta-editor/Yoopta-Editor) | ragu |
| `@blocksuite/affine` | 0.22.4 | package.json MIT, tanpa LICENSE di paket, repo MPL-2.0 | [toeverything/blocksuite](https://github.com/toeverything/blocksuite) | ragu |
| `@tanstack/react-table` | 9.3.1 | MIT | [TanStack/table](https://github.com/TanStack/table) | sudah dipakai |
| `@glideapps/glide-data-grid` | 6.0.3 | MIT | [glideapps/glide-data-grid](https://github.com/glideapps/glide-data-grid) | |
| `react-data-grid` | 7.0.0-beta.64 | MIT | [adazzle/react-data-grid](https://github.com/adazzle/react-data-grid) | masih beta |
| `@dnd-kit/core` / `sortable` | 6.3.1 / 10.0.0 | MIT | [clauderic/dnd-kit](https://github.com/clauderic/dnd-kit) | sudah dipakai; rilis terakhir Des 2024 |
| `@hello-pangea/dnd` | 18.0.1 | Apache-2.0 | [hello-pangea/dnd](https://github.com/hello-pangea/dnd) | |
| `react-dnd`, `react-dnd-html5-backend` | 16.0.1 | MIT | [react-dnd/react-dnd](https://github.com/react-dnd/react-dnd) | dipakai `@platejs/dnd` |
| `@schedule-x/calendar` / `react` / `drag-and-drop` | 4.9.2 / 4.1.0 / 3.7.3 | MIT | [schedule-x/schedule-x](https://github.com/schedule-x/schedule-x) | plugin premium terpisah (berbayar) — jangan pasang |
| `@fullcalendar/core` (standard) | 7.1.5 | MIT | [fullcalendar/fullcalendar](https://github.com/fullcalendar/fullcalendar) | |
| `@fullcalendar/resource-timeline` | 6.1.22 | lisensi komersial premium | — | **tidak boleh** |
| `frappe-gantt` | 1.3.0 | MIT | [frappe/gantt](https://github.com/frappe/gantt) | |
| `@svar-ui/react-gantt` | 2.8.5 | MIT (core) | [svar-widgets/react-gantt](https://github.com/svar-widgets/react-gantt) | edisi PRO komersial — jangan pasang |
| `gantt-task-react` | 0.3.9 | MIT | [MaTeMaTuK/gantt-task-react](https://github.com/MaTeMaTuK/gantt-task-react) | mati sejak 2022 |
| `cmdk` | 1.1.1 | MIT | [dip/cmdk](https://github.com/dip/cmdk) | |
| `yjs` | 13.6.33 | MIT | [yjs/yjs](https://github.com/yjs/yjs) | |
| `@hocuspocus/server`, `provider` | 4.10.0 | MIT | [ueberdosis/hocuspocus](https://github.com/ueberdosis/hocuspocus) | butuh server Node |
| `y-partykit` | 0.0.33 | ISC di package.json, **tanpa LICENSE di paket** | [partykit/partykit](https://github.com/partykit/partykit) | ragu |
| `y-durableobjects` | 1.0.5 | MIT | [napolab/y-durableobjects](https://github.com/napolab/y-durableobjects) | cocok Cloudflare |
| shadcn/ui | — | MIT | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | |

### 5.2 Matriks C3

Skor 1–5 × bobot. Lisensi gagal = gugur sebelum dinilai.

| Kandidat | Lisensi | Stack 20% | Fitur B2 25% | Bisa diperluas 20% | Maintenance 15% | Bundle 10% | Dokumentasi 10% | **Total** |
|---|---|---|---|---|---|---|---|---|
| **Plate** | MIT ✔ | 5 (shadcn + Tailwind, React 19 terbukti) | 5 | 5 (plugin + komponen React) | 5 (rilis harian, 18 issue terbuka) | 3 (±175 KB gzip) | 4 | **4.70** |
| Tiptap core (+ Novel) | MIT / Apache ✔ | 4 | 4 (UI blok dibuat sendiri; Novel mati) | 5 | 5 | 4 | 5 | **4.45** |
| BlockNote | MPL-2.0 ⚠ | 3 (UI Mantine; varian shadcn) | 5 | 4 | 5 | 3 | 5 | **4.20** |
| Lexical | MIT ✔ | 4 | 2 (semua UI blok dibuat sendiri) | 5 | 5 | 5 | 3 | **3.85** |
| TanStack Table | MIT ✔ | 5 (sudah dipakai, v9) | 4 | 5 | 5 | 5 | 4 | **4.65** |
| Glide Data Grid | MIT ✔ | 3 (canvas, tidak ikut Tailwind) | 4 | 3 | 4 | 4 | 4 | **3.60** |
| react-data-grid | MIT ✔ | 4 | 3 | 3 | 3 (beta) | 4 | 3 | **3.30** |
| dnd-kit (Kanban kita) | MIT ✔ | 5 | 4 | 5 | 3 (tidak rilis sejak Des 2024) | 5 | 4 | **4.35** |
| @hello-pangea/dnd | Apache ✔ | 4 | 3 (list saja) | 3 | 4 | 4 | 4 | **3.55** |
| Schedule-X core | MIT ✔ | 4 | 4 | 4 | 5 | 4 | 4 | **4.15** |
| FullCalendar standard | MIT ✔ | 4 | 4 (timeline = premium) | 4 | 5 | 3 | 5 | **4.15** |
| SVAR React Gantt core | MIT ✔ | 4 | 4 | 4 | 4 | 3 | 4 | **3.90** |
| frappe-gantt | MIT ✔ | 3 (vanilla JS) | 3 | 3 | 4 | 5 | 3 | **3.35** |
| cmdk | MIT ✔ | 5 | 4 | 5 | 4 | 5 | 4 | **4.50** |
| Yjs + y-durableobjects | MIT ✔ | 5 (Durable Object di worker kita) | 4 | 4 | 3 (y-durableobjects kecil) | 4 | 3 | **3.95** |

Pilihan: **Plate**, TanStack Table, Kanban (dnd-kit), Schedule-X atau FullCalendar standard (seri, lihat Keputusan owner), SVAR Gantt core, cmdk, Yjs + y-durableobjects (v2).

### 5.3 Kandidat yang gugur

| Kandidat | Alasan |
|---|---|
| Yoopta-Editor | Paket npm tanpa file LICENSE. Ragu = tidak boleh. |
| BlockSuite / AFFiNE | package.json MIT tapi repo MPL-2.0, paket tanpa LICENSE; AFFiNE app campuran lisensi. Ragu. |
| BlockNote xl-* | GPL-3.0 atau komersial. Paket inti MPL boleh dengan hati-hati, tapi Plate lebih baik. |
| Novel | Lisensi aman, tapi tidak dirawat sejak Jan 2025. |
| gantt-task-react | Tidak dirawat sejak 2022. |
| FullCalendar resource-timeline | Premium berbayar. |
| y-partykit | Paket tanpa LICENSE; butuh PartyKit. Pakai y-durableobjects. |
| Plane, AppFlowy, Docmost | AGPL-3.0. Hanya referensi UX. Tidak menyalin kode. |
| Outline | BSL 1.1. Hanya referensi UX. |
| Huly | EPL-2.0 + produk SaaS. Hanya referensi UX. |
| Twenty | AGPL + file komersial. Hanya referensi UX. |

---

## 6. Ganti vs pertahankan (C4)

| Kode sekarang | Kandidat | Keputusan | Alasan | Biaya (hari) | Risiko | Data dimigrasi |
|---|---|---|---|---|---|---|
| `projects.notes` (textarea 4000) | Plate | **Ganti** | Notion-style butuh blok, to-do, mention | 2 | Ukuran bundle (lazy-load) | `notes` → `documents.body_json` (backfill) |
| Isi task (tidak ada) | Plate | **Bangun** di balik `components/BlockEditor` | Tiap baris = halaman | 1 | — | — |
| `ProjectDetail.tsx` daftar item | TanStack Table + `Kanban` | **Ganti** badan halaman | Tutup Table/Board/peek | 2 | Sesi lain sedang ubah Board | tidak ada |
| `Kanban` (dnd-kit) | @hello-pangea/dnd | **Pertahankan** | Kecil, stabil, sudah standar app | 0 | dnd-kit lambat rilis: pantau | — |
| `reui/data-grid` (TanStack v9) | Glide | **Pertahankan** | Sudah di stack, Tailwind | 0 | — | — |
| Kalender di `Planning.tsx` | Schedule-X | **Bungkus nanti** (v2) | Kalender konten jalan; dipakai ulang untuk view Kalender dulu | 1 | dua kalender kalau ganti setengah | — |
| Tidak ada timeline | SVAR Gantt core | **Bangun** (v2) | Tidak ada pengganti sendiri | 2 | Edisi PRO jangan terpasang | — |
| Tidak ada Cmd+K | cmdk | **Bangun** | Kecil, MIT | 1 | — | — |
| `CardEditor.tsx` body kartu | Plate | **Ganti** (v2) | Satu editor di semua tempat | 1 | Notion sync membaca teks: simpan juga teks polos | body kartu → `documents.card_id` |
| `BrandKnowledge.tsx`, `Onboarding.tsx` | Plate + template | **Ganti** (v2) | Jadi halaman + template SOP | 2 | — | teks → dokumen |
| CRM Kanban, tabel | — | **Pertahankan** | Spesifik bisnis, sudah memakai kit | 0 | — | — |

Semua library dipasang di balik wrapper kita: `components/BlockEditor`, `components/DatabaseView`, `components/CommandMenu`.

---

## 7. Hasil spike (C5)

Kode: `admin/spike/notion-pm/` (paket sendiri; `admin/package.json` tidak berubah). Jalan: `cd admin/spike/notion-pm && npm i && npx vite` → `http://localhost:5182/spike/?project=5`, butuh `audit-server.mjs` jalan dan sudah login di `:5181`.

Isi: satu halaman proyek. Editor blok Plate di atas. Database task dengan switch Tabel / Board. Peek (`Sheet`) untuk satu task. Semua komponen UI dari kit admin (`Input`, `NativeSelect`, `Checkbox`, `Segmented`, `Pill`, `Sheet`, `Kanban`, `reui/data-grid`). Data dari worker lokal.

| Yang dibuktikan | Hasil | Bukti |
|---|---|---|
| React 19 jalan | Ya, React 19.3.1, satu salinan React (`dedupe`) | build + [spike-editor-table](page-audit-2026-12-13/spike/spike-editor-table.jpg) |
| Styling Tailwind cocok | Ya. CSS admin di-`@import`, token tema sama, tanpa CSS tambahan selain ukuran heading | [spike-board-after-reload](page-audit-2026-12-13/spike/spike-board-after-reload.jpg) |
| Editor blok | Heading `#`, to-do `[]` dengan centang, bullet `-`, kutipan, pembatas, menu `/` dengan filter, drag handle ⋮⋮, autosave 1 dtk | [spike-slash-menu](page-audit-2026-12-13/spike/spike-slash-menu.jpg), [spike-editor-table](page-audit-2026-12-13/spike/spike-editor-table.jpg) |
| Table | Inline edit nama (simpan saat blur), status, PIC, tenggat; sort per kolom; "+ Task baru, tekan Enter" fokus tetap | [spike-editor-table](page-audit-2026-12-13/spike/spike-editor-table.jpg) |
| Board | `Kanban` kita, drag ubah status, tersimpan | [spike-board-after-reload](page-audit-2026-12-13/spike/spike-board-after-reload.jpg) |
| Simpan ke API worker | Ya: `POST/PUT /api/admin/tasks`, `PATCH /api/admin/plan/projects/:id`. Reload → semua tetap (nama, PIC, tenggat, kolom, centang to-do) | [spike-board-after-reload](page-audit-2026-12-13/spike/spike-board-after-reload.jpg) |
| Mobile 375px | Tanpa scroll samping; Board jadi kolom bertumpuk | [spike-375](page-audit-2026-12-13/spike/spike-375.jpg) |
| Peek | Status/PIC/tenggat jalan. Belum ada judul dan isi halaman (butuh tabel `documents`) | [spike-peek](page-audit-2026-12-13/spike/spike-peek.jpg) |
| Tugas PM | 5 task + Board + assign + tenggat ±1,5 menit, satu halaman | Bagian 4.1 |

Ukuran bundle (vite 8 build produksi, gzip):

| Chunk | Raw | Gzip | Catatan |
|---|---|---|---|
| plate (platejs + plugin + slate) | 577 KB | **175 KB** | baru, hanya di halaman proyek (lazy) |
| dnd (react-dnd) | 18.5 KB | 5.9 KB | baru |
| app spike | 88 KB | 22 KB | |
| react | 218 KB | 68 KB | sudah ada di admin |
| admin-ui (kit, TanStack, dnd-kit) | 317 KB | 97 KB | sudah ada di admin |
| CSS | 135 KB | 21.6 KB | sama dengan admin |

Pembanding: entry admin hari ini 722 KB raw / **221 KB gzip** (`npx vite build`). Halaman proyek baru menambah ±181 KB gzip, dimuat saat route proyek dibuka.

Temuan selama spike:

1. **Markdown menghilangkan centang to-do.** Versi pertama menyimpan Markdown ke `projects.notes`; setelah reload, to-do jadi bullet biasa. Diganti ke JSON Plate (lossless, 811 byte untuk contoh). Bonus: `@platejs/markdown` (241 KB gzip) tidak perlu. Total JS turun dari 509 → 369 KB gzip.
2. **Menu `/` buatan sendiri punya 2 bug** (huruf filter masuk ke teks; kursor lompat). Sudah diperbaiki di spike. Di v1 pakai `@platejs/slash-command` resmi.
3. `@platejs/autoformat` sudah usang dan diam saja. Pakai `inputRules` per plugin.
4. TanStack v9 API (`useTable` + `dataGridFeatures`), bukan `useReactTable`. Spike memakai salinan TanStack milik admin.
5. Browser pane tidak mengirim ketikan asli ke editor (contenteditable). Tes editor dijalankan dengan Playwright (keyboard asli).
6. Satu 404 di console saat buka halaman (bukan request API; tidak diselidiki).

| Editor + Table | Menu `/` | Board setelah reload |
|---|---|---|
| ![Editor dan tabel](page-audit-2026-12-13/spike/spike-editor-table.jpg) | ![Menu slash](page-audit-2026-12-13/spike/spike-slash-menu.jpg) | ![Board setelah reload](page-audit-2026-12-13/spike/spike-board-after-reload.jpg) |

| Peek | 375px |
|---|---|
| ![Peek](page-audit-2026-12-13/spike/spike-peek.jpg) | ![Spike di 375px](page-audit-2026-12-13/spike/spike-375.jpg) |

Kesimpulan: **Plate + TanStack + Kanban jalan di stack kita.** Siap masuk roadmap.

---

## 8. Roadmap (PR ≤ 1 hari, urut prioritas)

Jangan mulai sebelum owner menyetujui Bagian 9. PR 5 menunggu PR 10 sesi lain (Board) selesai.

| # | PR | File utama | Library | Migrasi | Verifikasi | Hari |
|---|---|---|---|---|---|---|
| 1 | Tabel halaman & dokumen + backfill proyek | `migrations/0039_pages.sql`, `worker/routes/pages.ts`, `worker/lib/pages.ts` | — | 0039 + backfill `projects.notes` → `documents` | test worker: backfill idempoten, role matrix di `roles.test.ts` | 1 |
| 2 | `BlockEditor` (lazy) + API dokumen | `src/components/BlockEditor/*`, `worker/routes/pages.ts` | platejs, @platejs/basic-nodes, list, indent, dnd, slash-command | — | vitest serialisasi; manual: ketik, reload | 1 |
| 3 | Halaman proyek: editor menggantikan catatan | `pages/projects/ProjectDetail.tsx` | — | tulis juga teks polos ke `projects.notes` | 375 + 1440, styleguide demo | 1 |
| 4 | `DatabaseView` Table di proyek | `src/components/DatabaseView/Table.tsx` | TanStack (ada) | — | tes tugas PM: 5 task via Enter | 1 |
| 5 | Board di proyek + switch view | `DatabaseView/Board.tsx` | `Kanban` (ada) | — | drag, reload | 1 |
| 6 | Side peek task + halaman penuh | `DatabaseView/Peek.tsx`, route `/projects/:id/t/:taskId` | Plate | `documents.task_id` | peek → ⤢ → kembali | 1 |
| 7 | Filter, sort, group + saved views | `DatabaseView/Toolbar.tsx`, `worker/routes/views.ts` | TanStack | tabel `views` (0039) | view tersimpan per proyek | 1 |
| 8 | Mention @orang / @tanggal | `BlockEditor/plugins.ts` | @platejs/mention, date | — | mention memberi notifikasi di Tugasku | 1 |
| 9 | Cmd+K cari halaman, proyek, task, klien | `components/CommandMenu.tsx`, `worker/routes/search.ts` | cmdk | — | ⌘K dari semua halaman tim | 1 |
| 10 | View Kalender di proyek | `DatabaseView/Calendar.tsx` | kalender `Planning` atau Schedule-X (Keputusan 3) | — | geser tanggal | 1 |
| 11 | State lengkap di 7 halaman | `Input.tsx`, `AdminSettings.tsx`, `Profile.tsx`, `crm/pipeline/CrmPipeline.tsx`, `crm/CrmTasks.tsx`, `Sales.tsx` | — | — | `page-audit.mjs`: semua state ada | 1 |
| 12 | Bahasa + satu h1 | `lib/i18n.ts`, `AdminShell.tsx:25`, `Planning.tsx:106`, `ClientFrame.tsx:123`, CRM | — | — | audit: h1=1 di semua halaman | 0.5 |
| 13 | Target sentuh 44px + satu primary di Profil | `AdminHome.tsx`, `Today.tsx`, `ProjectDetail.tsx`, `Profile.tsx` | — | — | audit: target kecil turun | 0.5 |
| 14 | Time tracking per client | `migrations/0040_time.sql`, `worker/routes/time.ts`, Peek | — | 0040 `time_entries` | jam muncul di proyek dan Ringkasan klien | 1 |
| 15 | Template SOP + proyek dari template | `worker/lib/templates.ts`, `Projects.tsx` | — | `pages.is_template` (0039) | buat proyek dari template Ads | 1 |
| 16 | Blok "Spend & hasil" di proyek | `BlockEditor/blocks/SpendBlock.tsx` | Plate void element | — | angka sama dengan Ringkasan klien | 1 |
| 17 | Konten → minta approval dari peek | `DatabaseView/Peek.tsx`, `Approvals` | — | — | permintaan muncul di portal client | 0.5 |
| 18 | Timeline (Gantt) proyek | `DatabaseView/Timeline.tsx` | @svar-ui/react-gantt (core) | — | geser bar = ubah tanggal | 1 |
| 19 | Audit bulanan jadi script npm | `admin/package.json` (`audit:pages`), `dev/page-audit.mjs` | playwright-core (dev) | — | jalan dari bersih, banding bulan lalu | 0.5 |

Total ±17 hari. PR 1–9 (Wajib v1 PM) ±9 hari. v2 (komentar, riwayat, realtime, pohon halaman, relation/rollup) belum dihitung: ±15 hari lagi.

Target setelah roadmap: rata-rata ≥4/5, tidak ada kategori <3, tugas PM ≤2 menit oleh orang baru.

---

## 9. Keputusan untuk owner

1. **Editor: Plate (MIT) atau BlockNote (MPL-2.0)?** Rekomendasi Plate. BlockNote lebih "jadi", tapi MPL mewajibkan perubahan file library dibuka, dan fitur multi-kolom/AI/PDF-nya GPL atau berbayar.
2. **Simpan dokumen sebagai JSON (bukan Markdown)?** Rekomendasi JSON. Spike membuktikan Markdown kehilangan centang to-do. Konsekuensi: proyek tidak bisa di-sync dua arah ke Notion sebagai teks.
3. **Kalender: pakai ulang kalender Konten dulu, atau pasang Schedule-X sekarang?** Rekomendasi pakai ulang dulu (0 dependensi baru), Schedule-X saat butuh view minggu/drag.
4. **Task dan kartu konten tetap tabel sendiri?** Rekomendasi ya (Bagian 4.5). Alternatif tabel `rows` generik lebih mirip Notion, tapi merusak Tugasku, approvals dan Notion sync.
5. **Kolaborasi realtime (kursor orang lain) di v1 atau v2?** Rekomendasi v2: ±3 hari + biaya Durable Objects.
6. **Client boleh lihat/komentar halaman proyek?** Kalau ya, masuk v1 sebagai "lihat saja" (±1 hari tambahan).
7. **Konten: tetap tarik dari Notion, atau pindah penuh ke app setelah PM jadi?** Menentukan apakah body kartu ikut Plate (C4).
8. **Time tracking: timer atau isi manual? Client boleh lihat jam?**
9. **Jalankan audit ini tiap bulan?** Script sudah ada (`admin/dev/page-audit.mjs`); bisa dijadwalkan.
10. **Lisensi ragu (Yoopta, BlockSuite, y-partykit) dianggap tidak boleh.** Setuju, atau ada yang ingin dicek ulang ke pembuatnya?

### Jawaban owner (14 Des 2026)

Semua rekomendasi disetujui. Nomor 6–9 tidak punya rekomendasi tertulis, jadi ditanyakan terpisah dan dijawab owner di hari yang sama. Semua jawaban sudah sesuai dengan yang live (deploy 14 Des, Worker `25e6adcc`), kecuali jadwal audit bulanan (nomor 9), yang belum dipasang.

| # | Keputusan | Jawaban | Dampak |
|---|---|---|---|
| 1 | Editor | **Plate (MIT)** | Sudah dipakai di halaman proyek dan panel task |
| 2 | Format dokumen | **JSON** | Proyek tidak di-sync ke Notion sebagai teks |
| 3 | Kalender | **Pakai ulang kalender sendiri dulu** | Schedule-X baru dipasang kalau butuh view minggu atau drag lanjutan |
| 4 | Task dan kartu konten | **Tetap tabel sendiri** | Tugasku, approvals dan Notion sync tetap utuh |
| 5 | Realtime | **v2** | Masuk paket v2 bersama komentar dan riwayat |
| 6 | Client di halaman proyek | **Belum, tim saja** | Tidak ada pekerjaan v1 |
| 7 | Konten | **Tetap tarik dari Notion dulu** | Isi kartu konten belum pakai Plate |
| 8 | Time tracking | **Timer dan isi manual; client tidak lihat jam** | Sesuai yang live |
| 9 | Audit bulanan | **Ya, tiap bulan** | Jalankan `npm run audit:pages` sebulan sekali, bandingkan dengan bulan sebelumnya; jadwalnya belum dipasang |
| 10 | Lisensi ragu | **Dianggap tidak boleh** | Yoopta, BlockSuite, y-partykit tidak dipakai |

Catatan koreksi: draf awal menandai `PUT/DELETE /api/admin/tasks/:id` tanpa cek akses klien. Salah: `worker/routes/admin.ts:46` sudah memasang `reachVia` untuk `/tasks/:id`. Tidak ada temuan keamanan.
