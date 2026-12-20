create schema if not exists jobster;
revoke all on schema jobster from public;

create table if not exists jobster.spaces (
  id text primary key,
  touched timestamptz not null default now()
);
insert into jobster.spaces (id) values ('members') on conflict do nothing;

create table if not exists jobster.accounts (
  space text references jobster.spaces on delete cascade,
  subject text not null,
  role text not null default 'seeker' check (role in ('seeker', 'recruiter')),
  selected uuid,
  primary key (space, subject)
);
create table if not exists jobster.profiles (
  space text not null,
  subject text not null,
  role text not null check (role in ('seeker', 'recruiter')),
  id uuid primary key,
  profile jsonb not null,
  unique (space, subject, role),
  foreign key (space, subject) references jobster.accounts on delete cascade,
  check (profile->>'id' = id::text and profile->>'role' = role)
);
create table if not exists jobster.openings (
  id uuid primary key,
  recruiter_id uuid not null references jobster.profiles on delete cascade,
  job jsonb not null,
  check (job->>'id' = id::text and job->>'recruiterId' = recruiter_id::text)
);
create index if not exists openings_owner on jobster.openings (recruiter_id);

create sequence if not exists jobster.decisions;
create table if not exists jobster.pairs (
  job_id uuid references jobster.openings on delete cascade,
  candidate_id uuid references jobster.profiles on delete cascade,
  seeker_saved boolean not null default false,
  recruiter_saved boolean not null default false,
  seeker_vote text check (seeker_vote in ('pass', 'interested')),
  recruiter_vote text check (recruiter_vote in ('pass', 'interested')),
  seeker_order bigint,
  recruiter_order bigint,
  match_id uuid unique,
  matched_at text,
  seeker_unread boolean not null default false,
  recruiter_unread boolean not null default false,
  primary key (job_id, candidate_id),
  check (match_id is null or (seeker_vote = 'interested' and recruiter_vote = 'interested') is true)
);
create index if not exists candidate_pairs on jobster.pairs (candidate_id);
create table if not exists jobster.messages (
  sequence bigint generated always as identity primary key,
  match_id uuid not null references jobster.pairs (match_id) on delete cascade,
  message jsonb not null
);
create index if not exists message_thread on jobster.messages (match_id, sequence);

-- Only the server-side, table-owning role has access. No public Data API policies.
alter table jobster.spaces enable row level security;
alter table jobster.accounts enable row level security;
alter table jobster.profiles enable row level security;
alter table jobster.openings enable row level security;
alter table jobster.pairs enable row level security;
alter table jobster.messages enable row level security;
revoke all on all tables in schema jobster from public;
revoke all on all sequences in schema jobster from public;
