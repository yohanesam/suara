-- 1. Turn on vector support (once per project)
create extension if not exists vector;

-- 2. The knowledge base: plain text is the source of truth, the vector is a rebuildable index
create table if not exists knowledge (
  id          bigint generated always as identity primary key,
  unit        text not null,
  theme       text not null,
  action      text not null default '',
  status      text not null default 'baru',
  embedding   vector(768),            -- fixed length: a wrong model fails loudly
  embed_model text not null,          -- which model made the vector: never mix
  created_at  timestamptz not null default now()
);

alter table knowledge enable row level security;  -- only your server (secret key) can read/write

-- 3. A fast index for "nearest by meaning" (cosine distance)
create index if not exists knowledge_embedding_idx
  on knowledge using hnsw (embedding vector_cosine_ops);

-- 4. The search, as a database function: top k closest rows for one model
create or replace function match_knowledge(
  query_embedding vector(768),
  filter_model text,
  match_count int default 3
)
returns table (id bigint, unit text, theme text, action text, status text, score float)
language sql stable
as $$
  select k.id, k.unit, k.theme, k.action, k.status,
         1 - (k.embedding <=> query_embedding) as score   -- <=> is cosine distance; 1 - distance = similarity
  from knowledge k
  where k.embed_model = filter_model
  order by k.embedding <=> query_embedding
  limit match_count;
$$;