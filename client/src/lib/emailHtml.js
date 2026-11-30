// Mirror of the backend builder (server/src/lib/emailHtml.js) so the live
// preview renders exactly what will be sent. No imposed header/footer/logo —
// the email is whatever the manager composes, on a neutral centered canvas.

export function buildEmailHtml({ bodyHtml = '' }) {
  const content =
    bodyHtml && bodyHtml.trim()
      ? bodyHtml
      : '<p style="color:#9ca3af;">Your message will appear here…</p>';

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body style="margin:0;padding:0;background:#ffffff;">
    <div style="max-width:640px;margin:0 auto;padding:20px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;word-wrap:break-word;">
      ${content}
    </div>
  </body>
</html>`;
}
