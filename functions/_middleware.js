// Attach one real aggregate pageview footer to rendered HTML only.
export async function onRequest({request, next}) {
  const response = await next();
  const url = new URL(request.url);
  if (request.method !== "GET" || url.pathname.startsWith("/api/") ||
      !((response.headers.get("content-type") || "").includes("text/html")) ||
      response.status !== 200 || !["avayeteb.ir","www.avayeteb.ir","marketing4u.ir","www.marketing4u.ir"].includes(url.hostname)) return response;
  const html = await response.text();
  const headers = new Headers(response.headers);
  headers.delete("content-length"); headers.delete("content-encoding"); headers.delete("etag");
  if (!/<\/body>/i.test(html)) return new Response(html, {status: response.status, statusText: response.statusText, headers});
  const widget = `<div id="avaye-pageviews" dir="rtl" aria-live="polite" style="box-sizing:border-box;max-width:980px;margin:12px auto;padding:10px 14px;border:1px solid #8da7b4;border-radius:12px;background:#eef7f5;color:#164e51;text-align:center;font:14px/1.9 Tahoma,Arial,sans-serif"><span>بازدید صفحات از زمان فعال‌سازی: </span><strong id="avaye-pageviews-total">در دسترس نیست</strong><small style="display:block;color:#385d61">آمار مشترک دو نشانی آوای طب؛ شمارش بارگذاری صفحات، نه افراد یکتا.</small></div>`;
  const script = `<script>(function(){
    var total=document.getElementById("avaye-pageviews-total");
    if(!total)return;
    var sent=false;
    function record(){
      if(sent||document.visibilityState==="hidden"||document.prerendering)return;
      sent=true;
      fetch("/api/pageviews",{method:"POST",headers:{"Accept":"application/json"},credentials:"omit",cache:"no-store"})
        .then(function(r){if(!r.ok)throw new Error("unavailable");return r.json();})
        .then(function(data){if(data.scope!=="pageviews"||!Number.isSafeInteger(data.total)||data.total<0)throw new Error("invalid");total.textContent=new Intl.NumberFormat("fa-IR").format(data.total);})
        .catch(function(){total.textContent="در دسترس نیست";});
    }
    if(document.visibilityState==="hidden"||document.prerendering){document.addEventListener("visibilitychange",record);document.addEventListener("prerenderingchange",record);}
    else record();
  })();</script>`;
  // Put the widget inside the last footer when present, otherwise just above the body close.
  let updated=html;
  const footerEnds=[...html.matchAll(/<\/footer\s*>/gi)];
  if(footerEnds.length){const pos=footerEnds[footerEnds.length-1].index;updated=html.slice(0,pos)+widget+html.slice(pos);}
  else updated=html.replace(/<\/body>/i,widget+"</body>");
  updated=updated.replace(/<\/body>/i,script+"</body>");
  return new Response(updated,{status:response.status,statusText:response.statusText,headers});
}
