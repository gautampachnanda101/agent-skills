export function verifyIssuer(token, settings) {
  return token.iss === settings.issuer;
}
