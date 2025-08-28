# Two-Factor Authentication

AP Buddy supports optional time-based one-time passwords (TOTP) for additional security. Users can enable 2FA from the `/users/two-factor/setup` and `/users/two-factor/enable` endpoints.

1. **Setup** – `POST /users/two-factor/setup` returns a secret and OTPAUTH URI. Scan the URI with Google Authenticator or another TOTP app.
2. **Enable** – `POST /users/two-factor/enable` with the current code to activate 2FA.
3. **Sign In** – Once enabled, include `twoFactorCode` in the sign‑in payload.

TOTP secrets are stored encrypted in the database and verified using the `otplib` library.
