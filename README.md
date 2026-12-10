# SuaraPasien

From scattered patient complaints to tracked actions. Next.js + Supabase + Claude + Gemini embeddings + Telegram.

## Where AI does real work

| Step | Who | File |
|---|---|---|
| Mask phone, email, NIK, medical record numbers | Code (regex) | `lib/ingest.ts` |
| Complaint, praise, question, spam or junk? Which unit? Mask names | **AI** | `lib/screen.ts` |
| Priority P1–P3, safety flag | **AI** | `lib/triage.ts` |
| Which theme? (existing or new) | **AI**, checked by code | `lib/themes.ts` |
| Known issue? (vector search, then judgment) | Gemini embeddings + **AI**, checked by code | `lib/vectorstore.ts`, `lib/rag.ts` |
| Impact score, weekly counts, spike detection | Code + SQL | `lib/themes.ts`, `lib/trends.ts`, `supabase/trends.sql` |
| Why did it spike? | **AI**, from the complaints only | `lib/trends.ts` |
| Draft the message to the unit head | **AI** | `lib/cases.ts` |
| Approve and send, deadline, close | A person approves, code sends | `lib/cases.ts`, `app/actions.ts` |

The full journey of one message is in `lib/pipeline.ts`.

**Themes from slang** (normalize → embed → group → name → score, on local Postgres + pgvector, with a 58-item golden set): see [THEMES.md](THEMES.md).

## Security in one breath

- Login with Supabase Auth. `proxy.ts` sends logged-out visitors to `/login`.
- Roles live in `app_metadata` (users can't edit it). Every server action checks the role again (`lib/auth.ts`). Hiding a button isn't the security; the check is.
- The browser never talks to the database: RLS is on, and only the server uses the secret key.
- Telegram messages are plain text (no HTML injection). Input is length-limited.

## Setup (once)

1. Supabase SQL Editor: run `supabase/knowledge.sql`, `supabase/trends.sql`, `supabase/cases.sql` (already done in rehearsal).
2. Supabase → Authentication → Users → **Add user** for each person (tick *Auto Confirm User*).
3. Supabase → Authentication → Sign In / Providers → turn **off** *Allow new users to sign up*.
4. Edit the email in `supabase/auth.sql`, then run it to make the Komite Mutu user an approver.
5. `.env.local` needs: `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.

## Before a demo

```bash
npx tsx --env-file=.env.local scripts/seed-weeks.ts      # 4 weeks of data, ending THIS week (wipes processed_complaints)
npx tsx --env-file=.env.local scripts/seed-knowledge.ts  # past issues for RAG (wipes rows added by closing cases)
npm run dev
```

Eval: `npx tsx --env-file=.env.local eval/screen.ts` (costs API calls: 43 cases × 3 runs).
