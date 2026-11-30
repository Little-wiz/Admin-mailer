// Neutral, honest starter templates. They identify the real sender and make no
// claim to be a company the manager doesn't own.

export const STARTER_TEMPLATES = [
  {
    name: 'Announcement',
    subject: 'A quick update from {{company}}',
    bodyHtml: `<h2 style="margin:0 0 12px;">We've got news</h2>
<p>Hi there,</p>
<p>We wanted to share a quick update with you. Replace this text with what you'd like your contacts to know.</p>
<p style="text-align:center;margin:24px 0;">
  <a href="https://example.com" style="background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;display:inline-block;font-weight:600;">Learn more</a>
</p>
<p>Thanks for reading,<br/>The team</p>`,
  },
  {
    name: 'Newsletter',
    subject: '{{company}} — this month',
    bodyHtml: `<h2 style="margin:0 0 12px;">This month at {{company}}</h2>
<p>Hello,</p>
<p>Here's what's new. Edit these sections with your own stories, links and images.</p>
<h3 style="margin:20px 0 6px;">Highlight one</h3>
<p>Short paragraph describing the first item.</p>
<h3 style="margin:20px 0 6px;">Highlight two</h3>
<p>Short paragraph describing the second item.</p>
<p>See you next month,<br/>The team</p>`,
  },
  {
    name: 'Order / receipt',
    subject: 'Your order is confirmed',
    bodyHtml: `<h2 style="margin:0 0 12px;">Thanks for your order</h2>
<p>Hi there,</p>
<p>We've received your order and it's being processed. Below is a summary — edit it to match your details.</p>
<table style="width:100%;border-collapse:collapse;margin:16px 0;">
  <tr><td style="padding:8px 0;border-bottom:1px solid #e5e7eb;">Item</td><td style="padding:8px 0;border-bottom:1px solid #e5e7eb;text-align:right;">$0.00</td></tr>
  <tr><td style="padding:8px 0;font-weight:600;">Total</td><td style="padding:8px 0;text-align:right;font-weight:600;">$0.00</td></tr>
</table>
<p>Questions? Just reply to this email.</p>`,
  },
];
