-- Security Awareness Simulator — Log Panggilan Suara (`voice_source`) & Telemetri Catatan Pelatih
-- 1. Menyimpan transkrip panggilan lengkap per giliran beserta `voice_source = 'tts' | 'clip' | 'none'`
--    dan alasan cadangan (`fallback_reason`) khusus untuk guru dan penelitian (RLS: siswa 0 akses baca).
-- 2. Menyimpan waktu tampil (`shown_at`) dan apakah/kapan Catatan Pelatih dibuka siswa (`opened_at`)
--    sebagai data penelitian (tidak ditampilkan ke siswa).

create table if not exists simulation_call_logs (
  id uuid primary key default gen_random_uuid(),
  call_id text not null,
  attempt_key text not null,
  attempt_id uuid null references simulation_attempts(id) on delete cascade,
  student_id uuid null references profiles(id) on delete cascade,
  scenario_id text not null,
  mode text not null default 'edu' check (mode in ('edu', 'exam')),
  call_direction text not null default 'scammer_initiated'
    check (call_direction in ('student_initiated', 'scammer_initiated')),
  answered boolean not null default true,
  duration_seconds int not null default 0 check (duration_seconds >= 0),
  started_at timestamptz not null default now(),
  ended_at timestamptz not null default now()
);

create unique index if not exists idx_sim_call_logs_call_id
  on simulation_call_logs (attempt_key, call_id);

create table if not exists simulation_call_turn_logs (
  id uuid primary key default gen_random_uuid(),
  attempt_key text not null,
  call_id text not null,
  attempt_id uuid null references simulation_attempts(id) on delete cascade,
  turn_index int not null check (turn_index >= 0),
  speaker text not null check (speaker in ('scammer', 'student')),
  spoken_text text not null,
  voice_source text null check (voice_source in ('tts', 'clip', 'none')),
  fallback_reason text null,
  voice_provider text null,
  voice_name text null,
  recorded_at timestamptz not null default now()
);

create index if not exists idx_sim_call_turn_logs_attempt
  on simulation_call_turn_logs (attempt_key, call_id, turn_index);

create table if not exists simulation_coach_note_events (
  id uuid primary key default gen_random_uuid(),
  attempt_key text not null,
  attempt_id uuid null references simulation_attempts(id) on delete cascade,
  student_id uuid null references profiles(id) on delete cascade,
  scenario_id text not null,
  note_id text not null,
  turn_number int not null check (turn_number >= 0),
  note_text text not null,
  shown_at timestamptz not null default now(),
  opened_by_student boolean not null default false,
  opened_at timestamptz null,
  unique (attempt_key, note_id)
);

create index if not exists idx_sim_coach_note_events_attempt
  on simulation_coach_note_events (attempt_key, turn_number);

alter table simulation_call_logs enable row level security;
alter table simulation_call_turn_logs enable row level security;
alter table simulation_coach_note_events enable row level security;

-- Kebijakan RLS: Hanya Guru / Admin yang dapat membaca log panggilan dan telemetri catatan pelatih.
drop policy if exists "teacher_admin_select_call_logs" on simulation_call_logs;
create policy "teacher_admin_select_call_logs"
  on simulation_call_logs for select
  using (
    exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'admin')
    )
  );

drop policy if exists "teacher_admin_select_call_turn_logs" on simulation_call_turn_logs;
create policy "teacher_admin_select_call_turn_logs"
  on simulation_call_turn_logs for select
  using (
    exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'admin')
    )
  );

drop policy if exists "teacher_admin_select_coach_note_events" on simulation_coach_note_events;
create policy "teacher_admin_select_coach_note_events"
  on simulation_coach_note_events for select
  using (
    exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'admin')
    )
  );
