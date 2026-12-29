import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { post } from "./api.js";
const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
const b64 = (f) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok({ type: f.type, data: r.result.split(",")[1] }); r.readAsDataURL(f); });
export default function Teacher() {
  const [token, setToken] = useState(), [v, setV] = useState({ minutes: 30, pronoun: "cô", text: "", key: "", roster: "" });
  const [files, setFiles] = useState([]), [qs, setQs] = useState([]), [msg, setMsg] = useState("");
  const input = (k, label, Tag = "input", type) => <label>{label}<Tag type={type} value={v[k] || ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>;
  const run = async (fn) => { setMsg("Đang xử lý..."); try { await fn(); } catch (e) { setMsg(e.message); } };
  const call = (b) => post("teacher", b, token);
  if (!token) return <section>{input("email", "Email")}{input("pw", "Mật khẩu", "input", "password")}
    <button className="main" onClick={() => run(async () => { const { data, error } = await sb.auth.signInWithPassword({ email: v.email, password: v.pw }); if (error) throw error; setToken(data.session.access_token); setMsg(""); })}>Đăng nhập</button><p>{msg}</p></section>;
  const edit = (i, k, val) => setQs(qs.map((q, j) => (j === i ? { ...q, [k]: val } : q)));
  return (<>
    <section><h2>1. Đề thi</h2><label>PDF hoặc ảnh<input type="file" multiple accept="application/pdf,image/jpeg,image/png" onChange={(e) => setFiles([...e.target.files])} /></label>
      {input("text", "Hoặc dán đề", "textarea")}{input("key", "2. Đáp án key (tùy chọn)", "textarea")}
      <button onClick={() => run(async () => { const r = await call({ action: "parse", files: await Promise.all(files.map(b64)), text: v.text, key: v.key }); setQs(r.questions); setV({ ...v, paper: r.paperCode }); setMsg("Hãy rà lại từng câu."); })}>AI tách câu hỏi</button></section>
    {qs.map((q, i) => <section key={i}><b>Câu {i + 1} ({q.type})</b>
      <textarea value={q.prompt} onChange={(e) => edit(i, "prompt", e.target.value)} />
      {q.type === "mcq" && q.options.map((o, k) => <label key={k}>{"ABCD"[k]}<input value={o} onChange={(e) => edit(i, "options", q.options.map((x, m) => (m === k ? e.target.value : x)))} /></label>)}
      <label>Đáp án<input value={q.key} onChange={(e) => edit(i, "key", e.target.value)} /></label></section>)}
    <section><h2>3. Thông tin & chấm bài</h2>{input("code", "Mã bài thi")}{input("title", "Tên bài")}{input("kind", "Loại bài")}{input("paper", "Mã đề")}{input("minutes", "Số phút", "input", "number")}
      <label>Xưng hô<select value={v.pronoun} onChange={(e) => setV({ ...v, pronoun: e.target.value })}><option>cô</option><option>thầy</option></select></label>
      {input("roster", "Danh sách, mỗi dòng: Mã, Họ tên, Lớp", "textarea")}
      <button className="main" disabled={!qs.length} onClick={() => run(async () => {
        const students = v.roster.trim().split("\n").map((l) => { const [code, name, cls] = l.split(",").map((x) => x?.trim()); return { code: code.toUpperCase(), name, class: cls }; });
        await call({ action: "publish", questions: qs, students, exam: { code: v.code.trim().toUpperCase(), title: v.title, kind: v.kind, paper_code: v.paper, minutes: +v.minutes, pronoun: v.pronoun } });
        setMsg("Đã phát hành. Gửi link web và mã cho học sinh."); })}>Phát hành</button>{" "}
      <button onClick={() => run(async () => { let r; do { r = await call({ action: "grade", code: v.code.trim().toUpperCase() }); setMsg(`Còn ${r.left} bài...`); } while (r.left); const d = r.results || (await call({ action: "grade", code: v.code.trim().toUpperCase() })).results; setMsg(d.map((x) => `${x.name}: ${x.score ?? "chưa nộp"}`).join(" · ")); })}>Chấm bài đã nộp</button>
      <p role="status">{msg}</p></section>
  </>);
}
