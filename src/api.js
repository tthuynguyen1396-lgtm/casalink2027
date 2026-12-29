const base = import.meta.env.VITE_SUPABASE_URL, pub = import.meta.env.VITE_SUPABASE_ANON_KEY;
export async function post(name, body, token) {
  const r = await fetch(`${base}/functions/v1/${name}`, { method: "POST", headers: { "content-type": "application/json", apikey: pub, ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || d.message);
  return d;
}
