import { generateText, Output } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';

// ---------- Step A: AI turns slang into ONE standard sentence + labels ----------
// Why: "apotek lelet" and "nunggu obat lama" share no words, so their raw vectors are far apart.
// After this step both become "Waktu tunggu obat lama di farmasi", and their vectors land together.

export const UNIT = ['farmasi', 'rawat_jalan', 'rawat_inap', 'IGD', 'lab', 'radiologi', 'kasir', 'parkir', 'call_center', 'tidak_jelas'] as const;
export const ASPEK = ['waktu_tunggu', 'sikap_petugas', 'kebersihan', 'kesalahan_obat', 'keselamatan_pasien', 'biaya', 'fasilitas', 'makanan', 'informasi', 'lainnya'] as const;
export const URGENSI = ['keselamatan', 'layanan', 'fasilitas', 'info'] as const;

// 1) Schema: the exact shape we want back. Enums mean the AI can't invent a new unit name.
const Normalized = z.object({
  ringkasan_baku: z.string().describe('Satu kalimat pendek bahasa Indonesia baku, pola "[masalah] di [unit]"'),
  unit: z.enum(UNIT),
  aspek: z.enum(ASPEK),
  urgensi: z.enum(URGENSI),
});
export type Normalized = z.infer<typeof Normalized>;

// 2) Rules. The examples matter most: they teach the AI to write the SAME sentence for the same problem.
const SYSTEM = `Kamu analis keluhan pasien di rumah sakit Indonesia. Pasien menulis dengan bahasa gaul, singkatan, dan campur Inggris.
Tugasmu: tulis ulang setiap keluhan ke bentuk baku yang SERAGAM, supaya keluhan dengan masalah yang sama tertulis hampir sama persis.

ringkasan_baku:
- Satu kalimat pendek, pola "[masalah] di [unit]". Contoh:
  "apotek lelet" → "Waktu tunggu obat lama di farmasi"
  "resep ga dipanggil2" → "Waktu tunggu obat lama di farmasi"
  "susternya jutek bgt" → "Sikap perawat tidak ramah di rawat inap"
  "wc poli bau pesing" → "Toilet kotor di rawat jalan"
  "obat yg dikasih beda sama resep" → "Obat yang diberikan salah di farmasi"
  "pelayanannya lambat banget" → "Waktu tunggu lama di unit tidak jelas"
- Ganti slang dan singkatan ke istilah baku: apotek/apotik/depo obat → farmasi; suster → perawat; nunggu/antri/lelet/lama → waktu tunggu lama; wc/kamar mandi → toilet; poli → rawat jalan; WA/chat/telepon/CS → call center.
- Buang detail yang tidak mengubah masalahnya: jam, menit, nomor kamar, emosi, kata kasar. "nunggu obat 3 jam" dan "obat lama banget" ditulis sama.

unit: tempat masalah terjadi.
- Pilih hanya jika teks menyebut atau jelas menunjukkannya ("resep" → farmasi, "hasil darah" → lab, "rontgen" → radiologi, "ditagih" → kasir, "dirawat/bangsal/kamar" → rawat_inap, "poli" → rawat_jalan, "WA/telepon/CS tidak dibalas" → call_center).
- Jika tidak disebut, pakai "tidak_jelas". Jangan menebak.

aspek: jenis masalahnya. Obat salah, dosis salah, atau alergi diabaikan → kesalahan_obat. Pasien jatuh, infeksi, salah pasien → keselamatan_pasien.

urgensi:
- keselamatan: ada bahaya atau risiko ke pasien (obat atau dosis salah, alergi diabaikan, jatuh, infeksi, salah pasien, kondisi memburuk karena terlambat). Cukup disebut sekali. Jika ragu antara keselamatan dan lainnya, pilih keselamatan.
- layanan: waktu tunggu, sikap petugas, biaya, informasi, respons lambat.
- fasilitas: toilet, parkir, AC, makanan, ruangan atau alat rusak yang tidak membahayakan pasien.
- info: hanya bertanya atau memberi saran, tanpa masalah.
Jangan menilai urgensi dari satu kata: "obat lama keluarnya" = layanan, "obat salah dikasih" = keselamatan.

Nilai hanya dari teks. Jangan menambah fakta.`;

// 3) One call per complaint.
export async function normalize(text: string): Promise<Normalized> {
  const { output } = await generateText({
    model: anthropic('claude-opus-5-5'),
    system: SYSTEM,
    prompt: `Keluhan: ${text}`,
    output: Output.object({ schema: Normalized }),
    providerOptions: { anthropic: { effort: 'low' } },
  });
  return output;
}
