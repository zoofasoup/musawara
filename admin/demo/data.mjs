// Everything in the demo is invented. Numbers start with 62800, a range no Indonesian mobile uses.
export const BUSINESS = 'Safar Cahaya Travel';
export const phone = (n) => `62800100${String(n).padStart(5, '0')}`;

// [name, tags]
export const PEOPLE = [
  ['Ibu Ratna Wulandari', ['iklan', 'inbox']], ['Bapak Hendra Saputra', ['inbox']], ['Dewi Anggraini', ['iklan', 'inbox']],
  ['H. Syamsul Bahri', ['alumni']], ['Nadia Putri', ['inbox']], ['Bapak Agus Setiawan', ['iklan']],
  ['Ibu Siti Marlina', ['alumni']], ['Rizky Ramadhan', ['inbox']], ['Fitri Handayani', ['iklan', 'inbox']],
  ['Bapak Joko Prasetyo', ['inbox']], ['Maya Kusuma', ['pameran']], ['Ahmad Fauzi', ['pameran']],
  ['Ibu Lilis Suryani', ['alumni']], ['Yoga Pratama', ['iklan']], ['Hj. Nur Aini', ['alumni']],
  ['Bayu Firmansyah', ['pameran']], ['Intan Permata', ['inbox']], ['Bapak Dedi Kurniawan', ['iklan']],
  ['Rina Oktaviani', ['pameran']], ['Fajar Nugroho', ['inbox']], ['Ibu Wati Rahayu', ['alumni']],
  ['Andi Wijaya', ['iklan']], ['Sari Melati', ['pameran']], ['Bapak Rudi Hartono', ['inbox']],
];

// A small picture drawn here, standing in for the ad's image.
const adPicture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#2f6f5e"/><circle cx="100" cy="82" r="38" fill="#f3d27a"/><text x="100" y="162" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#fff">Umroh Maret</text></svg>')}`;
export const AD = { source_id: '120000000000000001', source_url: null, source_type: 'ad', title: 'Umroh Maret 2027, hotel dekat Haram', body: 'Seat terbatas. Konsultasi gratis via WhatsApp.', thumbnail: adPicture, ctwa_clid: null };

// person index -> [minutes ago of the last message, unread count, messages [fromMe, text]]
export const CHATS = [
  [0, 3, 2, [[0, 'Assalamualaikum, saya lihat iklannya. Mau tanya paket umroh bulan Maret.'], [1, 'Waalaikumsalam Ibu Ratna, terima kasih sudah menghubungi kami. Rencananya berangkat berapa orang, Bu?'], [0, 'Kami 4 orang, 2 dewasa 1 anak 1 lansia. Domisili di Bandung.'], [0, 'Hotelnya jauh tidak dari Masjidil Haram? Ibu saya sudah sepuh.']]],
  [1, 18, 1, [[0, 'Pak, untuk paket 12 hari harganya berapa ya?'], [1, 'Paket 12 hari mulai Rp 34.500.000 per orang, Pak. Sudah termasuk tiket, hotel, visa dan makan.'], [0, 'Bisa dicicil tidak?']]],
  [2, 47, 0, [[0, 'Halo kak, ada keberangkatan Desember?'], [1, 'Ada Kak, tanggal 18 Desember. Sisa 9 seat.'], [0, 'Oke aku diskusikan dulu sama suami ya'], [1, 'Siap Kak Dewi, kami tunggu kabarnya.']]],
  [3, 130, 0, [[1, 'Pak Haji, itinerary untuk keberangkatan Januari sudah final ya.'], [0, 'Alhamdulillah, terima kasih. Manasiknya tanggal berapa?'], [1, 'Manasik Sabtu, 12 Desember, jam 09.00 di kantor.'], [0, 'Insya Allah saya hadir.']]],
  [4, 200, 1, [[0, 'Kak mau tanya syarat paspor buat umroh apa aja?']]],
  [5, 320, 0, [[0, 'Saya mau DP untuk 2 orang, transfer ke rekening mana?'], [1, 'Baik Pak Agus, detail pembayaran kami kirim resmi dari bagian keuangan ya. Atas nama siapa saja jamaahnya?'], [0, 'Agus Setiawan dan istri']]],
  [8, 1500, 0, [[0, 'Umroh plus Turki ada?'], [1, 'Ada, Kak. 14 hari, berangkat April 2027.'], [0, 'Minta brosurnya dong']]],
  [7, 1900, 0, [[0, 'Masih ada seat untuk Februari?'], [1, 'Masih ada 6 seat, Kak Rizky.']]],
  [9, 2900, 0, [[1, 'Selamat siang Pak Joko, apakah sudah ada keputusan soal paket Maret?'], [0, 'Belum, masih nunggu cuti disetujui.']]],
  [16, 4400, 0, [[0, 'Terima kasih infonya.'], [1, 'Sama-sama, Kak Intan. Semoga dimudahkan.']]],
];

export const TEMPLATES = [
  ['Salam pembuka', 'Pertanyaan', 'Assalamualaikum {nama}, terima kasih sudah menghubungi Safar Cahaya Travel. Rencananya mau berangkat bulan apa dan berapa orang?'],
  ['Tanya jumlah jamaah', 'Pertanyaan', 'Boleh tahu {nama}, berangkat berapa orang? Ada anak-anak atau lansia yang ikut?'],
  ['Tanya domisili', 'Pertanyaan', 'Domisili di kota mana, {nama}? Supaya kami bisa sesuaikan titik keberangkatannya.'],
  ['Info paket 12 hari', 'Paket', 'Paket Umroh 12 hari mulai Rp 34.500.000 per orang. Sudah termasuk tiket pesawat, hotel, visa, makan 3x dan muthawif.'],
  ['Info umroh plus Turki', 'Paket', 'Umroh Plus Turki 14 hari mulai Rp 42.900.000 per orang, keberangkatan April 2027.'],
  ['Syarat dokumen', 'Dokumen', 'Dokumen yang disiapkan: paspor berlaku minimal 8 bulan, KTP, KK, pas foto latar putih dan kartu vaksin meningitis.'],
  ['Undangan manasik', 'Jamaah', 'Assalamualaikum {nama}, kami mengundang untuk manasik pada hari Sabtu jam 09.00 di kantor kami. Mohon konfirmasi kehadirannya.'],
  ['Follow up', 'Follow up', 'Assalamualaikum {nama}, kami ingin menanyakan kabar rencana umrohnya. Ada yang bisa kami bantu jelaskan lagi?'],
];

// person index, stage number (0 = first column), deal value, days until expected close, field values
export const LEADS = [
  [4, 0, null, null, {}], [7, 0, null, null, { 'Bulan': 'Februari' }], [10, 0, null, null, {}], [18, 0, null, null, {}],
  [0, 1, 138000000, 45, {}], [8, 1, 85800000, 60, { 'Paket Umroh': 'Plus Turki' }], [13, 1, 34500000, 30, {}],
  [1, 2, 69000000, 21, { 'Paket Umroh': '12 hari', 'Jumlah Jamaah': 2 }], [2, 2, 69000000, 14, { 'Bulan': 'Desember' }], [9, 2, 34500000, 40, {}],
  [5, 3, 69000000, 7, { 'Paket Umroh': '12 hari', 'Bulan': 'Januari', 'Tahun': 2027, 'Jumlah Jamaah': 2, 'Pembayaran': 'DP' }], [17, 3, 103500000, 10, {}],
  [3, 4, 34500000, -5, { 'Paket Umroh': '12 hari', 'Bulan': 'Januari', 'Tahun': 2027, 'Jumlah Jamaah': 1, 'Pembayaran': 'Lunas', 'Pernah Umroh': true }],
  [6, 4, 85800000, -12, { 'Paket Umroh': 'Plus Turki', 'Bulan': 'April', 'Tahun': 2027, 'Jumlah Jamaah': 2, 'Pembayaran': 'Cicilan' }],
  [19, 5, 34500000, -3, { 'Alasan gagal': 'Cuti tidak disetujui' }],
];

// person index, title, days from today
export const TASKS = [[1, 'Kirim simulasi cicilan', 0], [2, 'Tanya hasil diskusi keluarga', 1], [5, 'Pastikan DP sudah masuk', -1], [8, 'Kirim brosur Plus Turki', 0], [0, 'Cek hotel terdekat untuk lansia', 2]];
export const NOTES = [[0, 'Membawa ibu (lansia), butuh hotel dekat Haram dan kursi roda.'], [1, 'Tertarik kalau bisa dicicil 6 bulan.'], [5, 'Sudah siap DP, tunggu info dari keuangan.']];
