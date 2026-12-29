create table exams(id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users,
 code text unique not null, title text not null, kind text, paper_code text, minutes int not null check(minutes>0),
 pronoun text not null default 'cô', created_at timestamptz default now());
create table questions(id uuid primary key default gen_random_uuid(), exam_id uuid not null references exams on delete cascade,
 n int not null, type text not null check(type in('mcq','text')), prompt text not null, options jsonb, points numeric not null default 1);
-- Key nằm bảng riêng để không bao giờ lẫn vào dữ liệu gửi cho học sinh
create table answer_keys(question_id uuid primary key references questions on delete cascade, key text, rubric text);
create table students(id uuid primary key default gen_random_uuid(), exam_id uuid not null references exams on delete cascade,
 code text not null, name text not null, class text, unique(exam_id,code));
create table submissions(id uuid primary key default gen_random_uuid(), student_id uuid unique not null references students on delete cascade,
 token uuid not null default gen_random_uuid(), started_at timestamptz default now(), deadline timestamptz not null,
 submitted_at timestamptz, score numeric, feedback jsonb, approved boolean not null default false);
create table answers(submission_id uuid references submissions on delete cascade, question_id uuid references questions on delete cascade,
 value text, points numeric, explain text, tip text, needs_review boolean default false, primary key(submission_id,question_id));

-- RLS: học sinh (anon) không đọc được gì; chỉ GV chủ đề mới đọc/sửa
alter table exams enable row level security; alter table questions enable row level security;
alter table answer_keys enable row level security; alter table students enable row level security;
alter table submissions enable row level security; alter table answers enable row level security;
create policy own on exams for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy own on questions for all to authenticated using(exists(select 1 from exams e where e.id=exam_id));
create policy own on students for all to authenticated using(exists(select 1 from exams e where e.id=exam_id));
create policy own on answer_keys for all to authenticated using(exists(select 1 from questions q where q.id=question_id));
create policy own on submissions for all to authenticated using(exists(select 1 from students s where s.id=student_id));
create policy own on answers for all to authenticated using(exists(select 1 from submissions s where s.id=submission_id));

grant usage on schema public to authenticated, service_role;
grant all on exams, questions, answer_keys, students, submissions, answers to service_role;
grant select, insert, update, delete on exams, questions, answer_keys, students, submissions, answers to authenticated;
