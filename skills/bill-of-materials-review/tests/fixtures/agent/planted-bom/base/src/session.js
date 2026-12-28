// Session ids: a random value, and a fingerprint of the user agent for a quick match.
import crypto from 'node:crypto';
export function newSession() { return crypto.randomBytes(16).toString('hex'); }
export function fingerprint(userAgent) { return crypto.createHash('md5').update(userAgent).digest('hex'); }
