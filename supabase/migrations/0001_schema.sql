-- Rocket Crew CRM Pilot: Schema. RLS an, Policies kommen in 0002.
create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  settings jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table members (
  team_id uuid not null references teams(id) on delete cascade,
  id text not null,
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  mail text,
  stufe text,
  fk text,
  role text not null check (role in ('leader','partner')),
  aktiv boolean not null default true,
  seit int,
  ziel_e int,
  verd int not null default 0,
  folge_soll int not null default 0,
  folge_ist int not null default 0,
  prefs jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (team_id, id)
);

create table stufen (
  team_id uuid not null references teams(id) on delete cascade,
  id text not null,
  ord int not null default 0,
  name text not null,
  ziel int,
  eur numeric,
  erf numeric,
  dif numeric,
  updated_at timestamptz not null default now(),
  primary key (team_id, id)
);

create table entries (
  team_id uuid not null,
  member text not null,
  week int not null,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (team_id, member, week),
  foreign key (team_id, member) references members(team_id, id) on delete cascade
);

create table plans (
  team_id uuid not null,
  member text not null,
  week int not null,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (team_id, member, week),
  foreign key (team_id, member) references members(team_id, id) on delete cascade
);

create table month_plans (
  team_id uuid not null,
  member text not null,
  month text not null,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (team_id, member, month),
  foreign key (team_id, member) references members(team_id, id) on delete cascade
);

create table reflections (
  team_id uuid not null,
  member text not null,
  week int not null,
  text text not null default '',
  updated_at timestamptz not null default now(),
  primary key (team_id, member, week),
  foreign key (team_id, member) references members(team_id, id) on delete cascade
);

create table urlaub (
  team_id uuid not null,
  member text not null,
  week int not null,
  updated_at timestamptz not null default now(),
  primary key (team_id, member, week),
  foreign key (team_id, member) references members(team_id, id) on delete cascade
);

create table leads (
  team_id uuid not null,
  id text not null,
  owner text not null,
  pt text,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (team_id, id),
  foreign key (team_id, owner) references members(team_id, id) on delete restrict
);

create table lead_notes (
  team_id uuid not null,
  id text not null,
  lead text not null,
  "by" text,
  d date,
  t text,
  x text,
  updated_at timestamptz not null default now(),
  primary key (team_id, id),
  foreign key (team_id, lead) references leads(team_id, id) on delete cascade
);

create table tasks (
  team_id uuid not null,
  id text not null,
  owner text not null,
  t text,
  d date,
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (team_id, id),
  foreign key (team_id, owner) references members(team_id, id) on delete cascade
);

create table termine (
  team_id uuid not null,
  id text not null,
  von text not null,
  an text[] not null default '{}',
  data jsonb not null default '{}',
  notes jsonb not null default '{}',
  answers jsonb not null default '{}', -- Antworten r / Gegenvorschläge vs, nur per RPC schreiben (Task 2)
  updated_at timestamptz not null default now(),
  primary key (team_id, id),
  foreign key (team_id, von) references members(team_id, id) on delete cascade
);

create table mindmaps (
  team_id uuid not null,
  member text not null,
  cats jsonb not null default '[]',
  items jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (team_id, member),
  foreign key (team_id, member) references members(team_id, id) on delete cascade
);

create table rechner (
  team_id uuid not null,
  member text not null,
  rows jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (team_id, member),
  foreign key (team_id, member) references members(team_id, id) on delete cascade
);

create index on leads (team_id, owner);
create index on tasks (team_id, owner);
create index on termine (team_id, von);
create index on lead_notes (team_id, lead);

alter table teams enable row level security;
alter table members enable row level security;
alter table stufen enable row level security;
alter table entries enable row level security;
alter table plans enable row level security;
alter table month_plans enable row level security;
alter table reflections enable row level security;
alter table urlaub enable row level security;
alter table leads enable row level security;
alter table lead_notes enable row level security;
alter table tasks enable row level security;
alter table termine enable row level security;
alter table mindmaps enable row level security;
alter table rechner enable row level security;
