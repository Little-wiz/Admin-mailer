// Wraps the composed body in a minimal, email-client-safe HTML document.
// There is NO imposed header, logo, accent bar or footer — the email is exactly
// what the manager composes. The only defaults are a readable centered canvas
// (so content isn't edge-to-edge) and a base font; the manager can override
// anything from the composer, including adding their own header/logo/footer.

export function buildEmailHtml({ bodyHtml = '' }) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body style="margin:0;padding:0;background:#ffffff;">
    <div style="max-width:640px;margin:0 auto;padding:20px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;word-wrap:break-word;">
      ${bodyHtml}
    </div>
  </body>
</html>`;
}
