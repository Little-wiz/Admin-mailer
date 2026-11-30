// Never send password hashes or raw SMTP passwords to the client.
export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, smtp, ...rest } = user;
  return {
    ...rest,
    smtp: smtp
      ? {
          host: smtp.host,
          port: smtp.port,
          secure: smtp.secure,
          username: smtp.username,
          // password intentionally omitted
          configured: Boolean(smtp.host && smtp.username && smtp.password),
        }
      : { configured: false },
  };
}
