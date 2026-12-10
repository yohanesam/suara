// The knowledge base: past themes and what the hospital already did about them.
// In the real app this comes from Supabase. For now it's a file, so you can read it.
export const knowledge = [
  { id: 1, unit: 'Rawat Inap Lt 3', theme: 'Bel pasien di kamar tidak berfungsi',
    action: 'Teknisi mengganti panel bel kamar 301–310 pada 12 Nov 2026.', status: 'selesai' },
  { id: 2, unit: 'Poli Jantung', theme: 'Antrean dokter lebih dari 3 jam karena dokter visite rawat inap dulu',
    action: 'Jadwal visite dipindah ke jam 07.00 mulai 1 Okt 2026.', status: 'berjalan, belum dievaluasi' },
  { id: 3, unit: 'Kasir', theme: 'Tagihan tercatat dua kali di sistem billing',
    action: 'Bug dilaporkan ke vendor SIMRS pada 20 Okt 2026.', status: 'menunggu vendor' },
  { id: 4, unit: 'Rawat Inap Lt 3', theme: 'Pasien lansia jatuh di kamar mandi',
    action: 'Pegangan tangan dipasang di semua kamar mandi Lt 3, Sep 2026.', status: 'selesai' },
  { id: 5, unit: 'IGD', theme: 'Obat diberikan ke pasien yang punya alergi',
    action: 'Gelang alergi merah wajib sejak Agu 2026, sosialisasi ke perawat IGD.', status: 'selesai' },
  { id: 6, unit: 'Umum', theme: 'Parkir selalu penuh dan susah cari tempat',
    action: 'Kerja sama parkir dengan gedung sebelah, Jul 2026.', status: 'selesai' },
  { id: 7, unit: 'Umum', theme: 'Toilet umum kotor dan tidak ada sabun',
    action: 'Jadwal cleaning toilet setiap 2 jam.', status: 'berjalan' },
  { id: 8, unit: 'Radiologi', theme: 'AC ruang tunggu radiologi mati, pasien kepanasan',
    action: 'Unit AC diganti Okt 2026.', status: 'selesai' },
  { id: 9, unit: 'Lobby', theme: 'Lift B rusak, sehingga menghalangi pasien ke lantai atas selama 1 jam',
    action: 'Lift lobby diperbaiki Okt 2026', status: 'selesai' },
  { id: 10, unit: 'Radiologi', theme: 'AC ruang tunggu radiologi mati lagi, padahal 2 minggu kemarin sudah diperbaiki',
    action: 'Unit AC diperbaiki kembali Nov 2026', status: 'selesai' },
];