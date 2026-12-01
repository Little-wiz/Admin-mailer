// Never send password hashes, the Resend API key, or the IMAP password to the
// client. Expose only "configured" flags so the UI can show status.
export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, smtp, resend, imap, ...rest } = user;
  void smtp; // legacy field from older records; no longer used
  return {
    ...rest,
    resend: {
      // Configured if the user saved a key, or a server-wide env key is present.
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
