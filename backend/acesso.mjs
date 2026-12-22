import { createRemoteJWKSet, jwtVerify } from 'jose';

export function autenticadorAccess(emissor, audiencia, chaves) {
  const issuer = new URL(emissor);
  if (issuer.protocol !== 'https:' || !issuer.hostname.endsWith('.cloudflareaccess.com') ||
      issuer.origin !== emissor || !audiencia) {
    throw new Error('Configure o domínio da equipe Cloudflare Access e a audiência da aplicação.');
  }
  const selecionarChave = chaves || createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
  return async (req) => {
    const token = req.headers['cf-access-jwt-assertion'];
    if (typeof token !== 'string') return null;
    try {
      const { payload } = await jwtVerify(token, selecionarChave, {
        issuer: emissor, audience: audiencia, algorithms: ['RS256'], requiredClaims: ['exp', 'sub'],
      });
      if (payload.type !== 'app' || typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
      return payload.sub;
    } catch {
      return null;
    }
  };
}
