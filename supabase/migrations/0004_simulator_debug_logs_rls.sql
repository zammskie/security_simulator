-- Security Awareness Simulator — Penyimpanan Jejak Debug Sisi Server & Kebijakan RLS Khusus Guru/Admin
-- Menjamin siswa tidak dapat membaca data debug (intent mentah, node, validator, teks mentah AI,
-- latensi, model, panic_delta, alasan klasifikasi) baik lewat API maupun kueri langsung.

create table if not exists simulation_attempt_debug_logs (
  id uuid primary key default gen_random_uuid(),
  attempt_key text not null,
  attempt_id uuid null references simulation_attempts(id) on delete cascade,
  student_id uuid null references profiles(id) on delete cascade,
  scenario_id text not null,
  mode text not null default 'edu' check (mode in ('edu', 'exam')),
  turn_number int not null check (turn_number >= 1),
  channel text not null default 'chat' check (channel in ('chat', 'voice_call')),
  student_text text not null,
  reply_source text not null check (reply_source in ('ai', 'fallback')),
  model_name text null,
  raw_ai_text text null,
  pre_validation_text text not null,
  final_displayed_text text not null,
  was_text_modified boolean not null default false,
  applied_modifiers jsonb not null default '[]'::jsonb,
  classified_intent text not null,
  classification_reason jsonb not null default '{}'::jsonb,
  node_before text not null,
  node_after text not null,
  call_action text not null default 'NONE',
  latency_ms int not null default 0 check (latency_ms >= 0),
  panic_delta int not null default 0,
  fallback_reason text not null default 'NONE',
  created_at timestamptz not null default now()
);

create index if not exists idx_sim_debug_logs_attempt_key
  on simulation_attempt_debug_logs (attempt_key, turn_number);

alter table simulation_attempt_debug_logs enable row level security;

-- Hanya Guru / Admin yang dapat membaca log debug; siswa memiliki 0 akses baca/tulis dari sisi klien.
drop policy if exists "teacher_admin_select_debug_logs" on simulation_attempt_debug_logs;
create policy "teacher_admin_select_debug_logs"
  on simulation_attempt_debug_logs for select
  using (
    exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'admin')
    )
  );

drop policy if exists "teacher_admin_insert_debug_logs" on simulation_attempt_debug_logs;
create policy "teacher_admin_insert_debug_logs"
  on simulation_attempt_debug_logs for insert
  with check (
    exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'admin')
    )
  );
