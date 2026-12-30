// Additive aggregate pageview counter. Legacy statistics remain untouched.
const reply = (data, status=200, extra={}) => new Response(JSON.stringify(data), {
  status, headers: {"content-type":"application/json; charset=utf-8",
  "cache-control":"no-store, max-age=0","x-content-type-options":"nosniff",...extra}
});
const VALID_HOSTS = new Set(["avayeteb.ir", "www.avayeteb.ir", "marketing4u.ir", "www.marketing4u.ir"]);
export async function onRequest({request, env}) {
  if (!env.VISITS_DB) return reply({error:"Counter database unavailable"},503);
  const target = new URL(request.url);
  if (!VALID_HOSTS.has(target.hostname)) return reply({error:"Host not allowed"},403);
  if (!["GET","POST"].includes(request.method)) return reply({error:"Method not allowed"},405,{"allow":"GET, POST"});
  const db = env.VISITS_DB;
  try {
    let row;
    if (request.method === "POST") {
      // Only a same-origin page request may add a view. No request body or visitor identifier is read.
      if (request.headers.get("Origin") !== target.origin ||
          (request.headers.has("Sec-Fetch-Site") && request.headers.get("Sec-Fetch-Site") !== "same-origin"))
        return reply({error:"Origin not allowed"},403);
      await db.prepare(`CREATE TABLE IF NOT EXISTS pageview_stats (
        counter_id TEXT PRIMARY KEY, total_count INTEGER NOT NULL,
        activated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
      row = await db.prepare(`INSERT INTO pageview_stats(counter_id,total_count) VALUES('all',1)
        ON CONFLICT(counter_id) DO UPDATE SET total_count=total_count+1
        RETURNING total_count,activated_at`).first();
    } else {
      row = await db.prepare("SELECT total_count,activated_at FROM pageview_stats WHERE counter_id='all'").first();
    }
    const total = Number(row?.total_count);
    if (!row || !Number.isSafeInteger(total) || total < 0 || !row.activated_at)
      return reply({error:"Counter not activated"},503);
    return reply({total,activatedAt:row.activated_at,scope:"pageviews"});
  } catch {
    return reply({error:"Counter unavailable"},503);
  }
}
