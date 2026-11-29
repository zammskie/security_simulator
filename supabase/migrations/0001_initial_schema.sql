-- Security Awareness Simulator — Skema Awal PostgreSQL (Supabase)
-- Disiapkan untuk Tahap 4. Belum dijalankan pada Tahap 1.

create type user_role as enum ('student', 'admin');
create type publish_status as enum ('published', 'draft');
create type scenario_channel as enum ('whatsapp', 'sms', 'instagram', 'telegram', 'voice');
create type scenario_difficulty as enum ('dasar', 'menengah', 'lanjut');
create type simulation_outcome as enum ('aman', 'berisiko', 'terkompromi');
create type attempt_status as enum ('selesai', 'berjalan', 'ditinggalkan');

create table class_groups (
  id text primary key,
  name text not null,
  program text not null,
  school text not null,
  academic_year text not null,
  semester text not null,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'student',
  nis text unique,
  full_name text not null,
  nickname text not null,
  class_id text references class_groups(id),
  created_at timestamptz not null default now()
);

create table materials (
  id text primary key,
  slug text not null unique,
  sort_order int not null,
  title text not null,
  summary text not null,
  reading_minutes int not null,
  status publish_status not null default 'draft',
  sections jsonb not null default '[]'::jsonb,
  key_takeaways jsonb not null default '[]'::jsonb,
  related_scenario_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table scenarios (
  id text primary key,
  code text not null unique,
  slug text not null unique,
  title text not null,
  teaser text not null,
  channel scenario_channel not null,
  difficulty scenario_difficulty not null,
  estimated_minutes int not null,
  status publish_status not null default 'draft',
  technique text not null,
  persona jsonb not null,
  briefing jsonb not null,
  learning_goals text[] not null default '{}',
  stages jsonb not null default '[]'::jsonb,
  evidence jsonb not null default '[]'::jsonb,
  endings jsonb not null default '[]'::jsonb,
  related_material_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table simulation_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  scenario_id text not null references scenarios(id) on delete cascade,
  status attempt_status not null default 'berjalan',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  current_stage int not null default 1,
  ending_id text,
  message_count int not null default 0,
  evidence_inspected int not null default 0,
  events jsonb not null default '[]'::jsonb
);

create table material_reads (
  student_id uuid not null references profiles(id) on delete cascade,
  material_id text not null references materials(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (student_id, material_id)
);

create table assignments (
  id text primary key,
  class_id text not null references class_groups(id) on delete cascade,
  title text not null,
  instruction text not null,
  due_at timestamptz not null,
  target_kind text not null check (target_kind in ('scenario', 'material')),
  target_id text not null
);
