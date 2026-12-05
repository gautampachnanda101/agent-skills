## Answer
- OIDC Core says the ID Token's `iss` value identifies the issuer [S1].
- The application compares the token's issuer with `settings.issuer` [S2].

## Basis and confidence
- Specification: the normative issuer rule is in OpenID Connect Core 2 [S1].
- Implementation: `verify.js` performs an exact string comparison [S2].
- Inference: this code implements that issuer comparison for configured issuers [S1, S2].
- Confidence: confirmed by the standard and implementation [S1, S2].

## Conflicts and gaps
- The audience check is outside the supplied snippet and remains unresolved [S2].

## Sources
- [S1] OpenID Connect Core 1.0, section 2, <https://openid.net/specs/openid-connect-core-1_0.html#IDToken>, accessed 2026-12-05
- [S2] `owner/app` at `abc123`, `src/auth/verify.js:41-43`, <https://github.com/owner/app/blob/abc123/src/auth/verify.js#L41-L43>, accessed 2026-12-05
