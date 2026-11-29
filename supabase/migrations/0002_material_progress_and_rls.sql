-- Security Awareness Simulator — Skema Progres Materi Interaktif & RLS (Tahap 4 Supabase)
-- Saat pengembangan lokal menggunakan server-side store (`src/lib/services/material-progress-store.ts`).

create table if not exists material_section_progress (
  user_id uuid not null references profiles(id) on delete cascade,
  material_id text not null references materials(id) on delete cascade,
  section_id text not null,
  completed_at timestamptz not null default now(),
  points_awarded int not null default 0 check (points_awarded >= 0),
  quiz_first_try_correct boolean,
  red_flags_found int not null default 0 check (red_flags_found >= 0),
  primary key (user_id, material_id, section_id)
);

create table if not exists material_card_checkpoints (
  user_id uuid not null references profiles(id) on delete cascade,
  material_id text not null references materials(id) on delete cascade,
  last_card_index int not null default 0 check (last_card_index >= 0),
  card_dwell_ms jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, material_id)
);

alter table material_section_progress enable row level security;
alter table material_card_checkpoints enable row level security;
alter table material_reads enable row level security;

-- Siswa hanya dapat membaca dan menulis baris progres miliknya sendiri
create policy "student_select_own_material_section_progress"
  on material_section_progress for select
  using (auth.uid() = user_id);

create policy "student_insert_own_material_section_progress"
  on material_section_progress for insert
  with check (auth.uid() = user_id);

create policy "student_update_own_material_section_progress"
  on material_section_progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Guru (admin) dapat membaca progres materi siswa di kelasnya
create policy "teacher_select_class_material_section_progress"
  on material_section_progress for select
  using (
    exists (
      select 1
      from profiles teacher
      join profiles student on student.id = material_section_progress.user_id
      where teacher.id = auth.uid()
        and teacher.role = 'admin'
        and (teacher.class_id is null or teacher.class_id = student.class_id)
    )
  );

create policy "student_manage_own_card_checkpoints"
  on material_card_checkpoints for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "teacher_select_class_card_checkpoints"
  on material_card_checkpoints for select
  using (
    exists (
      select 1
      from profiles teacher
      join profiles student on student.id = material_card_checkpoints.user_id
      where teacher.id = auth.uid()
        and teacher.role = 'admin'
        and (teacher.class_id is null or teacher.class_id = student.class_id)
    )
  );
