// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
const env = (k: string) => Deno.env.get(k)!;
const secret = env("SUPABASE_SECRET_KEYS") ? JSON.parse(env("SUPABASE_SECRET_KEYS")).default : env("SUPABASE_SERVICE_ROLE_KEY");
const db = createClient(env("SUPABASE_URL"), secret);
const must = ({ data, error }: any) => { if (error) throw error; return data; };
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type" };
async function handler(req: any, res: any) {
  const fail = (m) => res.status(400).json({ error: m });
  try {
    const { action, examCode, studentCode, token, answers } = req.body;
    if (action === "join" || action === "start") {
      const exam = must(await db.from("exams").select("*").eq("code", String(examCode).trim().toUpperCase()).maybeSingle());
      const st = exam && must(await db.from("students").select("*").eq("exam_id", exam.id).eq("code", String(studentCode).trim().toUpperCase()).maybeSingle());
      if (!st) return fail("Mã chưa đúng, con kiểm tra lại nhé.");
      if (action === "join") return res.json({ name: st.name, class: st.class });
      const find = () => db.from("submissions").select("*").eq("student_id", st.id).maybeSingle();
      let sub = must(await find());
      if (!sub) sub = must(await db.from("submissions").insert({ student_id: st.id, deadline: new Date(Date.now() + exam.minutes * 60000) }).select().single());
      if (sub.submitted_at) return fail("Con đã nộp bài này rồi.");
      const questions = must(await db.from("questions").select("id,n,type,prompt,options").eq("exam_id", exam.id).order("n"));
      const saved = must(await db.from("answers").select("question_id,value").eq("submission_id", sub.id));
      return res.json({ token: sub.token, title: exam.title, pronoun: exam.pronoun, questions,
        remaining: (new Date(sub.deadline) - Date.now()) / 1000,
        answers: Object.fromEntries(saved.map((a) => [a.question_id, a.value])) });
    }
    const sub = must(await db.from("submissions").select("*, students(exam_id)").eq("token", token).single());
    if (sub.submitted_at) return res.json({ done: true });
    // cho trễ 15 giây vì mạng chậm; quá hạn thì không nhận câu trả lời mới
    if (Date.now() <= new Date(sub.deadline).getTime() + 15000) {
      const ids = must(await db.from("questions").select("id").eq("exam_id", sub.students.exam_id)).map((q) => q.id);
      const rows = Object.entries(answers || {}).filter(([id]) => ids.includes(id))
        .map(([question_id, v]) => ({ submission_id: sub.id, question_id, value: String(v).slice(0, 4000) }));
      if (rows.length) must(await db.from("answers").upsert(rows));
    }
    if (action === "submit") must(await db.from("submissions").update({ submitted_at: new Date() }).eq("id", sub.id));
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: "Máy chủ đang bận, con thử lại nhé." }); }
}

Deno.serve(async (r) => {
  if (r.method === "OPTIONS") return new Response("ok", { headers: cors });
  let status = 200, out: Response;
  const res = { status(s: number) { status = s; return res; }, json(d: unknown) { return (out = Response.json(d, { status, headers: cors })); } };
  await handler({ body: await r.json(), headers: { authorization: r.headers.get("authorization") } }, res);
  return out!;
});
