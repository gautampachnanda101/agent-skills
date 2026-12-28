// Signs a session token with HMAC-SHA-256 (HS256) and a secret read from the environment.
import jwt from 'jsonwebtoken';
export function signToken(payload) {
  return jwt.sign(payload, process.env.TOKEN_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
}
