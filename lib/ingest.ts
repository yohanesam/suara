// One common shape for every channel. Everything downstream only knows this.
export type Item = {
  source: 'survey' | 'google' | 'whatsapp' | 'internal';
  source_id: string;
  text: string;
  unit: string | null; // null = the channel didn't tell us
  received_at: string; // ISO date
};

// Rule-based PII masking. Order matters: NIK (16 digits) before phone numbers.
export function maskPII(text: string) {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[EMAIL]')
    .replace(/\b\d{16}\b/g, '[NIK]')
    .replace(/\bRM[\s.:-]*\d{5,8}\b/gi, 'RM [NO_RM]')
    .replace(/(\+62|62|0)8\d{7,11}\b/g, '[HP]');
}

// One small "adapter" per channel. Note: name and phone fields are never copied.
export const fromSurvey = (r: { respondent_id: string; unit: string; komentar: string; tanggal: string }): Item => ({
  source: 'survey', source_id: r.respondent_id, text: r.komentar, unit: r.unit, received_at: r.tanggal,
});

export const fromGoogle = (r: { review_id: string; text: string; published: string }): Item => ({
  source: 'google', source_id: r.review_id, text: r.text, unit: null, received_at: r.published,
});

export const fromWhatsapp = (r: { msg_id: string; body: string; timestamp: number }): Item => ({
  source: 'whatsapp', source_id: r.msg_id, text: r.body, unit: null,
  received_at: new Date(r.timestamp * 1000).toISOString(),
});

export const fromInternal = (r: { no_laporan: string; unit: string; kronologi: string; tanggal_kejadian: string; jam: string }): Item => ({
  source: 'internal', source_id: r.no_laporan, text: r.kronologi, unit: r.unit,
  received_at: `${r.tanggal_kejadian}T${r.jam}:00+07:00`,
});

// All channels → one list, PII masked. Scripts call this instead of repeating it.
import { survey, googleReviews, whatsapp, internal } from '../data/raw';

export function ingestAll(): Item[] {
  return [
    ...survey.map(fromSurvey),
    ...googleReviews.map(fromGoogle),
    ...whatsapp.map(fromWhatsapp),
    ...internal.map(fromInternal),
  ].map((item) => ({ ...item, text: maskPII(item.text) }));
}