# Question

Does the implementation follow the OIDC issuer rule?

# Evidence

The application at `src/verify.js` compares the decoded token's `iss` value
with `settings.issuer` using strict equality. The supplied OpenID Connect Core
text says an ID Token must contain an `iss` claim identifying the issuer, and
the Client must validate it.
