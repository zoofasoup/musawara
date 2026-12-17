# Handoff: platform musawara.id (CRM WhatsApp)

Dibuat 26 Nov 2026. Tidak berisi password, token, atau data pelanggan.

## Lokasi
| Apa | Di mana |
|---|---|
| Platform (web, API, D1) | `~/Projects/musawara-platform`, branch `feat/platform`; CRM di `admin/` |
| Gateway WhatsApp | `~/Projects/wa-crm`, branch `main`, remote `github.com/zoofasoup/wa-crm` |
| Gateway di VPS | `root@103.247.8.88`, SSH key `~/.ssh/musawara_vps`, kode `/opt/wa-gateway`, data `/var/lib/wa-gateway`, service `wa-gateway` (user `wacrm`) |
| URL | `app.musawara.id` (tim), `portal.` (klien), `go.`, `wa-gateway.` (mesin ke mesin) |
| Aturan UI | `admin/CLAUDE.md` (wajib dibaca sebelum mengubah layar) |

Ada worktree lain milik pekerjaan lain (`git worktree list`). Jangan diubah atau dihapus tanpa tanya.

## Keadaan saat ini (dicek 26 Nov)
- Platform: `feat/platform` di-merge ke `main` lewat PR #1 (`2474fcf`, 14 Des). Deploy terakhir versi Worker `25e6adcc` (14 Des 17:15 WIB). Semua migrasi D1 sudah diterapkan (sampai `0043`). Backup sebelum deploy: `~/musawara-backups/musawara-ads-20261214-1709.sql`.
- Commit terbaru di platform (Jubelio, Shopee per jam, dashboard sales, migrasi 0031 dan 0032) **dari sesi lain**; di sini hanya terlihat dari pesan commit.
- Gateway: file di VPS identik dengan lokal, service aktif. **10 commit belum di-push ke GitHub.**
- Belum di-commit: dua dokumen bisnis di `docs/` dan file ini.
- Tes terakhir yang saya jalankan: 199 lulus (sebelum commit sesi lain). Belum dijalankan ulang.

## Deploy platform
Hanya setelah pemilik bilang "ya, deploy". Cek dulu tidak ada sesi lain yang sedang deploy.

```bash
cd ~/Projects/musawara-platform && npm run build
```

Kalau ada migrasi baru, backup lalu terapkan:

```bash
bash scripts/backup-d1.sh && npx wrangler d1 migrations apply musawara-ads --remote -c wrangler.noR2.jsonc
```

```bash
npx wrangler deploy -c wrangler.noR2.jsonc
```

Selalu jalankan wrangler dari root repo (bukan `admin/`). `wrangler.noR2.jsonc` tidak di-track: R2 belum aktif, jadi Publish media belum jalan.

## Deploy gateway
Restart memutus WhatsApp sebentar; NurAlive biasanya minta scan QR lagi.

1. Backup di VPS: salin `db.js wa.js server.js campaigns.js` ke `/root/wa-gateway-backup-<tanggal>/`, dan snapshot DB lewat `node:sqlite` `VACUUM INTO` (CLI `sqlite3` tidak ada).
2. `scp` keempat file ke `/opt/wa-gateway/`, `chown wacrm:`, `systemctl restart wa-gateway`.
3. Cek `journalctl -u wa-gateway`: tiap nomor harus `ready` (atau `qr`).

Perubahan skema DB gateway berjalan otomatis saat start (`db.js`).

## Yang sudah ada di CRM
Inbox (foto profil, nama dokumen, catatan internal, panel kontak yang bisa dilipat, `/` untuk template), pipeline dan funnel, follow-up, kontak dan impor, custom field (wajib sebelum Won; set Musafar dan NurAlive), template (kategori, lampiran), broadcast (filter, placeholder, preview), deteksi jawaban field "From the chat" (berbasis aturan), autosave chat masuk ke kontak dan pipeline, kartu iklan Click-to-WhatsApp, role dan 2FA.

Data produksi yang pernah diisi: 28 template di nomor Musafar (per 25 Nov).

## Belum diverifikasi
- Kartu iklan belum pernah dites dengan klik iklan asli; nama field data iklan WhatsApp Web bisa berbeda (`extractAd` di `wa.js`).
- Sebagian besar perombakan UI 24 sampai 25 Nov belum dicek di browser oleh saya (templates, broadcast, panel kontak).
- Peningkatan kecepatan pindah menu baru diukur di server, belum di browser.
- Status QR NurAlive saat ini tidak diketahui.

## Jebakan
- Jangan ubah `JWT_SECRET` (mengenkripsi 2FA dan token Meta/Shopee).
- `REQUIRE_STAFF_MFA` belum diaktifkan; nyalakan hanya setelah semua Owner punya 2FA dan backup code.
- Route admin baru harus masuk `gate(...)` dan matrix di `worker/routes/roles.test.ts`.
- Tes admin butuh Node 24+ (`/opt/homebrew/bin`).
- Data yang di-memo di UI harus stabil referensinya (pernah menyebabkan loop hitung penerima broadcast).
- WhatsApp Web di gateway di-pin versinya; versi baru pernah membuat QR tidak muncul.
- Koneksi WhatsApp tidak resmi: ada risiko nomor diblokir.
- Jangan kirim pesan WhatsApp tanpa penerima dan teks yang disetujui pemilik.

## Terbuka
**Rilis 15 Des 2026** (Worker `44baba3d`, commit `513bf92`): mode gelap (Light/Dark/System), sudut lebih tipis, menu Client (dropdown, satu kata) menggantikan halaman kartu klien (daftar klien dan Add client ada di Home), flyout sidebar saat dilipat, bel notifikasi satu (iklan + konten), sparkline di Home, perbaikan bel untuk peran Ads (guard `/alerts/:id/*` menelan `/alerts/open`), peringatan iklan keluar dari My tasks. Tidak ada migrasi baru. Backup D1 sebelum deploy: `~/musawara-backups/musawara-ads-20261215-1012.sql`.

**Rilis 15 Des 2026, sore** (Worker `135d9689`, commit `e3c8d05`): gambar latar per mode (3 terang, 3 gelap) dan blur latar (Off/Soft/Medium/Deep, Even/Gradual) di Profile → Appearance; login kartu kaca dengan logo putih saat gelap dan tombol terang/gelap; top bar phone polos dengan blur progresif, tab bar di atas blur progresif, menu phone dari kanan; blur overlay menurut kedalaman. Tidak ada migrasi baru. Backup D1: `~/musawara-backups/musawara-ads-20261215-1216.sql`.
**Rilis 15 Des 2026, malam** (commit lihat `git log`): tab navigasi jadi teks bergaris bawah (pill cekung khusus filter), tombol sekunder berborder jelas, baris My tasks dirapikan, Home tanpa Latest alerts dan Sync health, daftar Clients Home rapi di phone, header phone halaman klien = satu pemilih klien (logo+nama), tanggal dan Compare berdampingan, gauge "On target" diperbaiki, animasi sheet/kalender lebih halus (kurva iOS), kalender phone tertutup saat ketuk luar, PageHeader menumpuk di phone, Settings diganti Configuration dan Profile diganti My account (alamat `/settings` dan `/profile` tetap). Tidak ada migrasi baru. Preferensi tampilan masih per browser (localStorage), belum per akun: butuh migrasi.

**Rilis 17 Des 2026**: otomasi (Instagram, Facebook, WhatsApp) dan MCP aksi. Migrasi 0045 (`automations`, `automation_runs`) dan 0046 (`automation_pending`, `automation_runs.continued`) sudah jalan; backup `musawara-ads-20261217-1139.sql`. Mesin di `worker/lib/automation.ts`: pemicu komentar/story mention/story reply/live/DM, langkah kirim DM/tautan/Ask for Follow/balasan publik, batas harian, dedupe per event, lanjut saat mereka membalas (24 jam). Webhook publik bertanda tangan: `/api/webhooks/meta` (secret `META_WEBHOOK_VERIFY_TOKEN`, `META_APP_SECRET`) dan `/api/webhooks/whatsapp` (secret `WA_AUTOMATION_SECRET`, header `x-wa-automation-secret`). Halaman `/c/:id/automations` (tab ketujuh). MCP: lima tool baru, hanya `create_task` yang menulis (judul diawali `[AI]`). BELUM JALAN: secret belum diisi, Meta belum memberi izin pesan/komentar (App Review), gateway wa-crm belum punya webhook keluar (tambalan ±15 baris di `~/Projects/wa-crm`), semua belum teruji dengan Meta/WhatsApp sungguhan. Automasi baru mati secara bawaan. Belum ada: Rewind Komentar, TikTok, lynk.id.

**Rilis 15 Des 2026, tengah malam**: Configuration → Connections (menggantikan "Meta"): token Meta bersama, token Meta tambahan berlabel (migrasi 0044 `meta_tokens`, `ad_accounts.token_id`; kosong = token bersama; dipilih per akun iklan oleh Owner; `envForToken` dipakai sync), toko Shopee, Jubelio, tautan WhatsApp Numbers. Kartu klien dirapikan (x di foto, pensil Setup, menu tiga titik untuk hapus, Target CPA dan Margin berdampingan, tombol plus sejajar judul). Report dan Setup keluar dari dropdown Client di sidebar. Migrasi 0044 sudah jalan di produksi (backup `musawara-ads-20261215-2245.sql`). Belum ada: banyak login Jubelio, Tokopedia/TikTok Shop.

**Rilis 15 Des 2026, malam kedua**: sub menu client dirapikan. Needs action pindah dari tab Ads ke Overview (kompak, 3 baris, hilang bila kosong); Ads punya filter Weak/Fatigued dan "Go to ad" membuka `?ad=<id>`. Tab Report dan menu More dihapus (Report = tombol di Overview dan Ads); Setup pindah ke Configuration → Clients (tombol Setup per klien, rute `/c/:id/setup` tetap). Tab Content jadi Organic, Approvals di klien jadi Client approvals. Tidak ada migrasi.

**Produk**
- Sinkron lead ke sistem Musafar (Halo AI): belum dirancang final; token diisi pemilik.
- Salam dan balasan di luar jam, batas kirim ke nomor baru, ekspor data (kontak, chat, pipeline), teks risiko blokir: **dibuat 6 Des 2026**, sudah di-commit (platform `5b61204`, gateway `dd4128b`), **live sejak 14 Des**: platform (Worker `25e6adcc`) dan gateway `dd4128b` (di-deploy 14 Des 18:25 WIB; backup kode + snapshot DB di `/root/wa-gateway-backup-20261214/`). Saat deploy, kedua nomor (NurAlive id 1, Musafar Tour id 5) sudah di status `qr` sejak sebelum restart (Musafar sejak 11 Des 11:32): perlu scan QR ulang.
- Gateway punya `EVENT_PAGES=off` untuk mematikan halaman acara Nobar yang masih publik (daftar nama peserta). Belum dinyalakan di VPS; tunggu keputusan pemilik.

**Rencana jual ke bisnis lain** (`docs/plan-crm-for-others.md`, riset di `docs/research-crm-competitors-2026-11.md`)
- Sudah dibangun: workspace demo (`npm run demo`), batas kirim, ekspor, salam otomatis. Sisa Minggu 1: daftar payment gateway, status langganan, setup salinan terpisah, cek keamanan server (riwayat Git sudah dicek bersih 6 Des).
- Harga di dokumen rencana (199k/399k) sudah dibahas ulang di chat (usulan 299k/499k, founder 199k) dan **belum diperbarui di dokumen** serta belum disetujui final.
- Belum diputuskan: bisnis pertama, penyedia payment gateway, biaya AI, ukuran server, teks perjanjian, pemegang saham lain dan pembagian hasil.

## Cara kerja yang disepakati
Bahasa Indonesia dengan pemilik; minta persetujuan eksplisit sebelum deploy, push, kirim pesan, atau hapus; rahasia tidak pernah ditulis di chat.
