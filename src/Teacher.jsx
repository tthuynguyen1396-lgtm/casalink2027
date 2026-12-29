import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { post } from "./api.js";
const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
const b64 = (f) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok({ type: f.type, data: r.result.split(",")[1] }); r.readAsDataURL(f); });
// Word -> chữ, giữ từ gạch chân bằng [ ]
async function docText(f) {
  if (/\.txt$/i.test(f.name)) return f.text();
  const mammoth = (await import("mammoth")).default;
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() }, { styleMap: ["u => u"] });
  const html = value.replace(/<u>(.*?)<\/u>/g, "[$1]").replace(/<\/(p|h\d|li|tr)>/g, "\n").replace(/<\/t[dh]>/g, " | ");
  return new DOMParser().parseFromString(html, "text/html").body.textContent;
}
// Thu nhỏ ảnh chụp để gửi nhanh, vẫn đủ nét
async function prep(f) {
  if (!f.type.startsWith("image/")) return b64(f);
  const img = await createImageBitmap(f), k = Math.min(1, 2200 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement("canvas"), { width: img.width * k, height: img.height * k });
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return { type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.9).split(",")[1] };
}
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
    <section><h2>1. Đề thi</h2><label>PDF, ảnh, Word (.docx) hoặc TXT<input type="file" multiple accept="application/pdf,image/jpeg,image/png,.docx,.txt" onChange={(e) => setFiles([...e.target.files])} /></label>
      {input("text", "Hoặc dán đề", "textarea")}{input("key", "2. Đáp án key (tùy chọn)", "textarea")}
      <button onClick={() => run(async () => { const isDoc = (f) => /\.(docx|txt)$/i.test(f.name);
        const text = [v.text, ...(await Promise.all(files.filter(isDoc).map(docText)))].join("\n");
        const media = await Promise.all(files.filter((f) => !isDoc(f)).map(prep));
        if (media.reduce((n, m) => n + m.data.length, 0) > 12e6) throw new Error("File quá nặng. Hãy chia đề thành nhiều phần nhỏ.");
        const r = await call({ action: "parse", files: media, text, key: v.key }); setQs(r.questions.map((q) => ({ ...q, ok: !q.byAI })));
        const rand = Math.random().toString(36).slice(2, 5);
        setV({ ...v, title: r.title || v.title, kind: r.kind || v.kind, paper: r.paperCode || v.paper, minutes: r.minutes || v.minutes, code: [r.paperCode, rand].filter(Boolean).join("-").toUpperCase() }); const n = r.questions.length;
        setMsg(`Đã tách ${n} câu${r.expected && r.expected !== n ? `, nhưng đề có vẻ có ${r.expected} câu. Hãy đối chiếu lại!` : ". Hãy rà lại từng câu."} Thiếu đáp án: ${r.questions.filter((q) => !q.key).length} câu.`); })}>AI tách câu hỏi</button><p role="status">{msg}</p></section>
    {qs.map((q, i) => <section key={i}><b>Câu {i + 1} ({q.type})</b> <button onClick={() => setQs(qs.filter((_, j) => j !== i))}>Xóa câu</button>
      {q.warn && <p style={{ color: "#d92027" }}>⚠ {q.warn}</p>}
      <textarea value={q.prompt} onChange={(e) => edit(i, "prompt", e.target.value)} />
      {q.type === "mcq" && q.options.map((o, k) => <label key={k}>{"ABCD"[k]}<input value={o} onChange={(e) => edit(i, "options", q.options.map((x, m) => (m === k ? e.target.value : x)))} /></label>)}
      <label>{q.type === "mcq" ? "Đáp án" : "Đáp án mẫu"}<input value={q.key} onChange={(e) => edit(i, "key", e.target.value)} /></label>
      {q.type === "text" && <label>Barem chấm<textarea value={q.rubric} onChange={(e) => edit(i, "rubric", e.target.value)} /></label>}
      {q.byAI && <label style={{ color: "#d92027" }}><input type="checkbox" style={{ display: "inline", width: "auto" }} checked={q.ok} onChange={(e) => edit(i, "ok", e.target.checked)} /> AI gợi ý, GV đã kiểm tra và duyệt</label>}</section>)}
    <section><h2>3. Thông tin & chấm bài</h2>{input("code", "Mã đề cho học sinh nhập (tự tạo)")}{input("title", "Tên bài")}{input("kind", "Loại bài")}{input("paper", "Mã đề gốc")}{input("minutes", "Số phút", "input", "number")}
      <label>Xưng hô<select value={v.pronoun} onChange={(e) => setV({ ...v, pronoun: e.target.value })}><option>cô</option><option>thầy</option></select></label>
      {input("roster", "Mã học sinh, mỗi dòng 1 mã", "textarea")}
      <button onClick={() => setV({ ...v, roster: Array.from({ length: 15 }, () => Math.random().toString(36).slice(2, 7).toUpperCase()).join("\n") })}>Tạo sẵn 15 mã</button>{" "}
      <button className="main" disabled={!qs.length} onClick={() => run(async () => {
        const wait = qs.filter((q) => !q.ok).length;
        if (wait) throw new Error(`Còn ${wait} câu AI gợi ý chưa duyệt.`);
        if (!v.code || !v.title) throw new Error("Cần có mã đề và tên bài.");
        const codes = [...new Set((v.roster || "").split(/[\n,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean))];
        if (!codes.length) throw new Error("Cần ít nhất 1 mã học sinh.");
        const students = codes.map((code) => ({ code, name: code, class: "—" }));
        await call({ action: "publish", questions: qs, students, exam: { code: v.code.trim().toUpperCase(), title: v.title, kind: v.kind, paper_code: v.paper, minutes: +v.minutes, pronoun: v.pronoun } });
        setMsg("Đã phát hành. Gửi link web và mã cho học sinh."); })}>Phát hành</button>{" "}
      <button onClick={() => run(async () => { if (!v.code?.trim()) throw new Error("Hãy nhập mã bài thi (mã học sinh dùng để vào làm) vào ô đầu tiên của mục 3."); let r; do { r = await call({ action: "grade", code: v.code.trim().toUpperCase() }); setMsg(`Còn ${r.left} bài...`); } while (r.left); const d = r.results || (await call({ action: "grade", code: v.code.trim().toUpperCase() })).results; setMsg(d.map((x) => `${x.name}: ${x.score ?? "chưa nộp"}`).join(" · ")); })}>Chấm bài đã nộp</button>
      <p role="status">{msg}</p></section>
  </>);
}
