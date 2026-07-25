# Stage 1 — Database and Authentication

## Security decisions

- Passwords are hashed with bcrypt using cost factor 12.
- Credentials sessions use signed Auth.js JWTs.
- The Prisma adapter remains installed for Auth.js user/account compatibility and future OAuth or passkey providers.
- Protected layouts perform server-side role checks.
- `proxy.ts` performs an early route check, but API handlers and server actions must still repeat authorisation checks in later stages.
- Failed and successful credential sign-ins are written to `AuditLog`.
- Disabled and suspended accounts cannot authenticate.
- No default passwords or production users are committed to source control.

## Role hierarchy

- `READER`: storefront account and purchased-book library.
- `WRITER`: reader access plus writer workspace.
- `ADMIN`: all writer and administration areas.

## Local account creation

Use the one-off command-line script:

```powershell
npx tsx scripts/create-user.ts admin@example.test "ChangeThisPassword!123" ADMIN "Platform Administrator"
```

Do not reuse demonstration passwords in a deployed environment.
