-- Themes pipeline tables, for LOCAL Postgres + pgvector (no Supabase).
-- Run with: npx tsx --env-file=.env.local scripts/db-setup.ts

create extension if not exists vector;

-- One row per complaint. Raw text for humans, normalized fields for the machine.
create table if not exists complaints (
  id          serial primary key,
  ref         text,                  -- id in the original channel (or golden set id like G01)
  source      text not null,         -- survey | google | whatsapp | internal
  received_at timestamptz not null,
  text        text not null,         -- original words, PII-masked. This is what judges see as quotes.
  -- Step A (AI):
  ringkasan   text not null,         -- ringkasan_baku: standard Indonesian, one sentence
  unit        text not null,
  aspek       text not null,
  urgensi     text not null,         -- keselamatan | layanan | fasilitas | info
  -- Step B (embedding of ringkasan, NOT of text):
  embedding   vector(768) not null,
  theme_id    int                    -- filled by Step C
);

-- One row per theme, rebuilt every time Step C runs.
create table if not exists themes (
  id         serial primary key,
  nama       text not null,          -- AI-written name
  unit       text not null,
  aspek      text not null,
  merah      boolean not null,       -- at least one keselamatan complaint
  total      int not null,
  weekly     int[] not null,         -- counts for the last 4 weeks, oldest first
  rising     int not null,           -- how many weeks in a row it went up
  channels   text[] not null,
  quotes     jsonb not null          -- 3 original complaints picked by AI: [{id, text, source}]
);

-- Nearest-neighbour index for questions (Step F). Small data works without it; it's here for real volume.
create index if not exists complaints_embedding_idx on complaints using hnsw (embedding vector_cosine_ops);
