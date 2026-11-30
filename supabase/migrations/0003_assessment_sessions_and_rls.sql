-- Security Awareness Simulator — Sesi Asesmen Guru, Satu Percobaan per Siswa, & Kebijakan RLS Ketat
-- Menjamin siswa tidak dapat memulai asesmen tanpa sesi valid di kelasnya, tidak dapat mengulang,
-- dan tidak dapat membaca skor/analisis sebelum guru merilis hasil (`results_released = true`).

-- 1. Pengamanan Peran pada Tabel Profil (tidak dapat diubah oleh klien)
alter table if exists profiles
  add column if not exists class_name text not null default 'X BC 1';

create or replace function prevent_client_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
as $$
begin
  if current_setting('request.jwt.claim.role', true) = 'authenticated' then
    if new.role is distinct from old.role or new.class_name is distinct from old.class_name then
      raise exception 'Perubahan peran atau kelas dari sisi klien ditolak.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_escalation on profiles;
create trigger trg_prevent_profile_escalation
  before update on profiles
  for each row execute function prevent_client_profile_privilege_escalation();

-- 2. Tabel Sesi Asesmen Milik Guru
create table if not exists assessment_sessions (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references profiles(id) on delete restrict,
  scenario_id text not null,
  class_name text not null default 'X BC 1',
  title text not null,
  label text null check (label is null or label in ('pretest', 'posttest', 'latihan nilai')),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  results_released boolean not null default false,
  status text not null default 'open' check (status in ('scheduled', 'open', 'closed', 'archived')),
  closed_early_at timestamptz null,
  created_at timestamptz not null default now(),
  constraint chk_assessment_window check (closes_at > opens_at)
);

-- 3. Kolom Asesmen pada Tabel Percobaan (`simulation_attempts`) & Batasan Unik 1 Percobaan
create table if not exists simulation_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  scenario_id text not null,
  mode text not null default 'edu' check (mode in ('edu', 'exam')),
  assessment_session_id uuid null references assessment_sessions(id) on delete restrict,
  is_teacher_preview boolean not null default false,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'auto_closed')),
  started_at timestamptz not null default now(),
  ended_at timestamptz null,
  current_node text not null default 'N1',
  turn_count int not null default 0 check (turn_count >= 0),
  initial_wallet int not null default 1000000,
  current_wallet int not null default 1000000,
  inspected_clues jsonb not null default '[]'::jsonb,
  transcript jsonb not null default '[]'::jsonb,
  constraint chk_exam_requires_session check (
    (mode = 'edu' and assessment_session_id is null)
    or (mode = 'exam' and assessment_session_id is not null)
  )
);

alter table simulation_attempts
  add column if not exists mode text not null default 'edu' check (mode in ('edu', 'exam')),
  add column if not exists assessment_session_id uuid null references assessment_sessions(id) on delete restrict,
  add column if not exists is_teacher_preview boolean not null default false;

create unique index if not exists uq_one_attempt_per_student_assessment
  on simulation_attempts (student_id, assessment_session_id)
  where assessment_session_id is not null;

-- Sesi yang sudah punya percobaan TIDAK BOLEH dihapus (hanya boleh ditutup/diarsipkan)
create or replace function prevent_deleting_assessment_with_attempts()
returns trigger
language plpgsql
as $$
begin
  if exists (select 1 from simulation_attempts where assessment_session_id = old.id) then
    raise exception 'Sesi asesmen yang sudah memiliki percobaan tidak dapat dihapus; tutup atau arsipkan sesi.';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_prevent_delete_assessment_with_attempts on assessment_sessions;
create trigger trg_prevent_delete_assessment_with_attempts
  before delete on assessment_sessions
  for each row execute function prevent_deleting_assessment_with_attempts();

-- 4. Tabel Evaluasi/Skor Terpisah (`simulation_attempt_results`) agar RLS Mengunci Skor Rapat Sebelum Dirilis
create table if not exists simulation_attempt_results (
  attempt_id uuid primary key references simulation_attempts(id) on delete cascade,
  score_total int not null check (score_total between 0 and 100),
  score_response int not null check (score_response between 0 and 50),
  score_forensic int not null check (score_forensic between 0 and 30),
  score_efficiency int not null check (score_efficiency between 0 and 20),
  score_penalty int not null default 0 check (score_penalty >= 0),
  has_compromised boolean not null default false,
  final_node text not null,
  initial_wallet int not null default 1000000,
  final_wallet int not null default 1000000,
  turn_intents jsonb not null default '[]'::jsonb,
  coach_summary text not null default '',
  teacher_note text null,
  teacher_note_updated_at timestamptz null
);

-- 5. Row Level Security (RLS)
alter table assessment_sessions enable row level security;
alter table simulation_attempts enable row level security;
alter table simulation_attempt_results enable row level security;

-- Kebijakan `assessment_sessions`
create policy "teacher_manage_own_assessment_sessions"
  on assessment_sessions for all
  using (
    created_by = auth.uid()
    and exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'admin')
    )
  )
  with check (
    created_by = auth.uid()
    and exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('teacher', 'admin')
    )
  );

create policy "student_select_own_class_assessment_sessions"
  on assessment_sessions for select
  using (
    status in ('open', 'closed')
    and exists (
      select 1 from profiles p
      where p.id = auth.uid()
        and p.role = 'student'
        and p.class_name = assessment_sessions.class_name
    )
  );

-- Kebijakan `simulation_attempts`
create policy "student_select_own_attempts"
  on simulation_attempts for select
  using (student_id = auth.uid());

create policy "student_insert_valid_attempt"
  on simulation_attempts for insert
  with check (
    student_id = auth.uid()
    and is_teacher_preview = false
    and (
      (mode = 'edu' and assessment_session_id is null)
      or (
        mode = 'exam'
        and assessment_session_id is not null
        and exists (
          select 1
          from assessment_sessions s
          join profiles p on p.id = auth.uid()
          where s.id = simulation_attempts.assessment_session_id
            and s.status = 'open'
            and now() >= s.opens_at
            and now() <= s.closes_at
            and p.role = 'student'
            and s.class_name = p.class_name
        )
      )
    )
  );

create policy "teacher_select_session_attempts"
  on simulation_attempts for select
  using (
    is_teacher_preview = false
    and exists (
      select 1
      from assessment_sessions s
      where s.id = simulation_attempts.assessment_session_id
        and s.created_by = auth.uid()
    )
  );

-- Kebijakan `simulation_attempt_results` (Skor Asesmen DIKUNCI hingga `results_released = true`)
create policy "student_select_released_or_edu_results"
  on simulation_attempt_results for select
  using (
    exists (
      select 1
      from simulation_attempts a
      left join assessment_sessions s on s.id = a.assessment_session_id
      where a.id = simulation_attempt_results.attempt_id
        and a.student_id = auth.uid()
        and (
          a.mode = 'edu'
          or (a.mode = 'exam' and s.results_released = true)
        )
    )
  );

create policy "teacher_select_and_note_session_results"
  on simulation_attempt_results for all
  using (
    exists (
      select 1
      from simulation_attempts a
      join assessment_sessions s on s.id = a.assessment_session_id
      where a.id = simulation_attempt_results.attempt_id
        and s.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from simulation_attempts a
      join assessment_sessions s on s.id = a.assessment_session_id
      where a.id = simulation_attempt_results.attempt_id
        and s.created_by = auth.uid()
    )
  );
