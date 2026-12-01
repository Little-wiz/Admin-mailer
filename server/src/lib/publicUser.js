// Never send password hashes, SMTP/IMAP passwords, the Resend API key, or the
// Gmail client secret / refresh token to the client. Expose only "configured"
// flags (and non-secret identifiers) so the UI can show status and prefill.
export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, gmail, smtp, resend, imap, ...rest } = user;
  return {
    ...rest,
    provider: ['gmail', 'smtp', 'resend'].includes(user.provider) ? user.provider : 'gmail',
    gmail: gmail
      ? {
          clientId: gmail.clientId || '', // not secret; prefilled in the form
          // clientSecret and refreshToken intentionally omitted
          configured: Boolean(gmail.clientId && gmail.clientSecret && gmail.refreshToken),
        }
      : { configured: false },
    smtp: smtp
      ? {
          host: smtp.host || '',
          port: smtp.port || 587,
          secure: smtp.secure || false,
          username: smtp.username || '',
          // password intentionally omitted
          configured: Boolean(smtp.host && smtp.username && smtp.password),
        }
      : { configured: false },
    resend: {
      configured: Boolean((resend && resend.apiKey) || process.env.RESEND_API_KEY),
    },
    imap: imap
      ? {
          host: imap.host || '',
          username: imap.username || '',
          // password intentionally omitted
          configured: Boolean(imap.host && imap.username && imap.password),
        }
      : { configured: false },
  };
}
