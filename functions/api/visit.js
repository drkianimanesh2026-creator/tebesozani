// Cloudflare Pages Function: unique visitor counts, deduplicated per browser per day.
export async function onRequest({ request, env }) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store, max-age=0",
    "access-control-allow-origin": "https://avayeteb.ir",
    "vary": "Cookie"
  };

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...headers, "allow": "POST" }
    });
  }

  if (!env.VISITS_DB) {
    return new Response(JSON.stringify({ error: "VISITS_DB binding is not configured" }), {
      status: 503, headers
    });
  }

  try {
    await env.VISITS_DB.prepare(`
      CREATE TABLE IF NOT EXISTS site_visits (
        visitor_id TEXT NOT NULL,
        visit_date TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (visitor_id, visit_date)
      )
    `).run();

    const cookie = request.headers.get("Cookie") || "";
    const match = cookie.match(/(?:^|;\\s*)avayeteb_visitor=([a-f0-9-]{36})(?:;|$)/i);
    const visitorId = match ? match[1] : crypto.randomUUID();
    const now = new Date();
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit"
    }).format(now);

    await env.VISITS_DB.prepare(
      "INSERT OR IGNORE INTO site_visits (visitor_id, visit_date) VALUES (?, ?)"
    ).bind(visitorId, date).run();

    const [all, daily] = await Promise.all([
      env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM site_visits").first(),
      env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM site_visits WHERE visit_date = ?").bind(date).first()
    ]);

    const responseHeaders = { ...headers };
    if (!match) {
      responseHeaders["set-cookie"] = `avayeteb_visitor=${visitorId}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Lax`;
    }

    return new Response(JSON.stringify({
      total: Number(all?.count || 0),
      today: Number(daily?.count || 0)
    }), { status: 200, headers: responseHeaders });
  } catch (error) {
    return new Response(JSON.stringify({ error: "Counter service error" }), {
      status: 500, headers
    });
  }
}
