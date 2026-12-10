-- 1. Processed complaints: what the pipeline (screen + triage + themes) produces, one row per complaint
create table if not exists processed_complaints (
  id          bigint generated always as identity primary key,
  received_at timestamptz not null,
  source      text not null,          -- survey | google | whatsapp | internal
  unit        text not null,
  theme       text not null,
  priority    text not null,          -- P1 | P2 | P3
  safety_flag boolean not null default false,
  text        text not null           -- already PII-masked
);
alter table processed_complaints enable row level security;

-- 2. The counting, done by the database: complaints per week, unit and theme (Jakarta time)
create or replace view weekly_counts as
select
  date_trunc('week', received_at at time zone 'Asia/Jakarta')::date as week,
  unit,
  theme,
  count(*)::int as total,
  count(*) filter (where extract(hour from received_at at time zone 'Asia/Jakarta') >= 10)::int as after_10am,
  count(*) filter (where safety_flag)::int as safety
from processed_complaints
group by 1, 2, 3;

-- 3. Permissions for your server's secret key (lesson from 5b)
grant select, insert, delete on table processed_complaints to service_role;
grant select on weekly_counts to service_role;