# Themes: from slang to a priority board

The problem: "nunggu obat lama", "apotek lelet", "resep ga dipanggil2" and "farmasi kayak siput" are the same complaint, but they share almost no words. Counting keywords misses it, and even embedding the raw slang puts them far apart.

The fix: **AI rewrites every complaint into one standard sentence first, then we embed that sentence.** All four become "Waktu tunggu obat lama di farmasi", so their vectors land together.

## The steps

| Step | Who | What | File |
|---|---|---|---|
| Mask phone, email, NIK | Code | regex | `lib/ingest.ts` (`maskPII`) |
| A. Normalize | **AI** | slang → `ringkasan_baku` + `unit`, `aspek`, `urgensi` | `lib/normalize.ts` |
| B. Embed | Gemini embeddings | embed `ringkasan_baku` (not the raw text) → pgvector | `lib/embed.ts` (`embedForSimilarity`) |
| C. Group | Code | bucket by unit + aspek, then merge by cosine ≥ 0.80 inside a bucket | `lib/grouping.ts` (`group`) |
| C. Name | **AI** | theme name + 3 original quotes (checked by code) | `lib/name-theme.ts` |
| D. Score | Code | total, 4-week counts, "naik N minggu", channels, 🔴 rule | `lib/grouping.ts` (`score`, `rank`) |
| F. Ask | pgvector + **AI** | question → nearest complaints + theme numbers → short answer with quotes | `lib/ask.ts` |

`lib/theme-board.ts` runs A→D in order: `addComplaints()` then `rebuildThemes()`.

### Rules worth saying out loud to judges

- **Safety rule:** one `keselamatan` complaint turns the whole theme 🔴 and puts it on top. Safety complaints also get their own bucket, so they can't hide inside a big normal theme.
- **AI decides meaning, code does the math.** Counts, trends and ranking are plain code, so the numbers are always right. AI only reads language and writes names.
- **No guessing the unit.** "pelayanannya lambat banget" → `tidak_jelas`.
- **Loud ≠ frequent.** Ranking is red first, then number of complaints. A viral review with 312 likes is still 1 complaint.

### Why bucket first, vectors second?

Grouping by `unit + aspek` is easy to explain ("farmasi, waktu tunggu") and already gets most of it right. Vectors then split problems that share labels, like "AC mati" and "kursi rusak" (both radiologi + fasilitas). If themes come out too split, lower `THRESHOLD` in `lib/grouping.ts`; if different problems merge, raise it.

## Golden set and eval

`eval/golden.json`: 58 complaints labelled by hand (expected unit, theme, safety), spread over 4 weeks and 4 channels. They cover the 7 traps:

1. One problem, many phrasings (4 pharmacy phrases → one theme)
2. Similar words, different urgency ("obat lama keluarnya" vs "obat salah dikasih")
3. Viral but rare (angry parking review, 312 likes)
4. Scattered across channels (toilet in survey, WA, Google, internal)
5. Rising trend (pharmacy 2 → 3 → 4 → 6)
6. No unit ("pelayanannya lambat banget")
7. Slang and mixed language ("susternya jutek bgt", "ga ada yang bales WA")

`eval/themes.ts` reports grouping accuracy, safety caught (must be 100%), false alarms, unit accuracy, and a ✅/❌ per trap. That gives the line for the pitch: *"akurasi pengelompokan X%, keluhan keselamatan tertangkap 100%"*.

## Run it (local Postgres + pgvector from ~/Code/local-stack)

```bash
npm install                                                    # adds pg
npx tsx --env-file=.env.local scripts/db-setup.ts              # creates DB "suara" + tables (safe to re-run)
npx tsx --env-file=.env.local eval/themes.ts                   # eval on the golden set (wipes complaints/themes)
npx tsx --env-file=.env.local scripts/themes.ts                # demo: load golden set, print the board
npx tsx --env-file=.env.local scripts/ask.ts "Kenapa keluhan farmasi naik minggu ini?"
```

Needs `ANTHROPIC_API_KEY` and `GOOGLE_GENERATIVE_AI_API_KEY` in `.env.local`. `DATABASE_URL` is optional; the default is `postgres://postgres:postgres@localhost:5432/suara`.
