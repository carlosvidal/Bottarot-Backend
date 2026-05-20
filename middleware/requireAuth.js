import { auth } from '../auth.js';
import { fromNodeHeaders } from 'better-auth/node';

export async function getSession(req) {
  return await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
}

export function requireAuth(req, res, next) {
  getSession(req)
    .then((session) => {
      if (!session?.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      req.user = session.user;
      req.session = session.session;
      next();
    })
    .catch((err) => {
      console.error('[requireAuth] session error:', err);
      res.status(401).json({ error: 'Unauthorized' });
    });
}

export function attachUser(req, res, next) {
  getSession(req)
    .then((session) => {
      if (session?.user) {
        req.user = session.user;
        req.session = session.session;
      }
      next();
    })
    .catch(() => next());
}
