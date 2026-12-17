create table if not exists requests (
id uuid primary key, title text not null, description text not null,
status text not null check(status in ('Draft','Submitted','Approved','Rejected','Cancelled')),
"createdBy" text not null, "createdAt" timestamptz not null default now()
);
alter table requests enable row level security;

alter table requests add column if not exists history jsonb not null default '[]'::jsonb;
