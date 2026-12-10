// Dummy data: each channel has its OWN shape, like in real life.

export const survey = [
  { respondent_id: 'SRV-0412', nama: 'Budi Santoso', no_hp: '081234567890', unit: 'Poli Jantung', skor: 2,
    komentar: 'Sudah daftar online jam 8 tapi baru dipanggil jam 12. Hubungi saya di 081234567890', tanggal: '2026-11-03' },
  { respondent_id: 'SRV-0413', nama: 'Sari', no_hp: '085711112222', unit: 'Farmasi', skor: 5,
    komentar: 'Apoteker ramah dan jelas menjelaskan obat. Terima kasih!', tanggal: '2026-11-04' },
  { respondent_id: 'SRV-0414', nama: 'Agus', no_hp: '081355556666', unit: 'Rawat Inap Lt 3', skor: 1,
    komentar: 'Bel pasien di kamar 305 tidak berfungsi, ibu saya (No RM 00123456) menunggu lama saat butuh bantuan', tanggal: '2026-11-05' },
];

export const googleReviews = [
  { review_id: 'g-77', author: 'Dewi Lestari', rating: 1,
    text: 'Antrian poli jantung parah, 4 jam nunggu dokter. Jangan berobat ke sini!', published: '2026-11-05T10:12:00+07:00' },
  { review_id: 'g-78', author: 'Promo Herbal', rating: 5,
    text: 'Obat herbal ampuh sembuhkan diabetes! Order WA 089876543210', published: '2026-11-06T02:00:00+07:00' },
  { review_id: 'g-79', author: 'Rudi H', rating: 2,
    text: 'Kasir salah hitung, saya ditagih dua kali untuk rontgen. Bukti sudah saya email dari rudi.h@gmail.com', published: '2026-11-08T15:30:00+07:00' },
  { review_id: 'g-80', author: 'Yanti', rating: 2,
    text: 'Bawa anak kontrol ke poli anak, nunggu dokternya hampir 3 jam. Anak sampai rewel.', published: '2026-11-10T13:00:00+07:00' },
];

export const whatsapp = [
  { msg_id: 'wa-901', from: '+6281298765432', pushname: 'Pak Hendra', body: 'Selamat pagi, jam besuk ICU jam berapa ya?', timestamp: 1793755200 },
  { msg_id: 'wa-902', from: '+6287712340000', pushname: 'Nia', body: 'P', timestamp: 1794060300 },
  { msg_id: 'wa-903', from: '+6281377778888', pushname: 'Mama Kevin',
    body: 'Kemarin di IGD anak saya Kevin dikasih obat yang dia alergi, sekarang bentol2 semua. NIK saya 3171234567890001', timestamp: 1794181200 },
];

export const internal = [
  { no_laporan: 'IKP-2026-031', pelapor: 'Ns. Rina', unit: 'Poli Jantung', tanggal_kejadian: '2026-11-06', jam: '11:30',
    kronologi: 'Pasien antre lebih dari 3 jam, dokter datang terlambat 2 jam karena visite rawat inap. Pasien marah di ruang tunggu.' },
  { no_laporan: 'IKP-2026-032', pelapor: 'Ns. Dian', unit: 'Rawat Inap Lt 3', tanggal_kejadian: '2026-11-07', jam: '02:15',
    kronologi: 'Pasien lansia Tn. Slamet terjatuh saat ke kamar mandi, bel tidak berfungsi. Luka lecet di siku.' },
  { no_laporan: 'IKP-2026-033', pelapor: 'Staf Billing', unit: 'Kasir', tanggal_kejadian: '2026-11-09', jam: '09:00',
    kronologi: 'Keluarga pasien komplain tagihan obat tercatat dua kali di billing.' },
];