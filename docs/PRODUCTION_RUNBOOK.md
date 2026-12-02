# Production deployment, migration and recovery

This is a release engineering runbook, not evidence that production has been deployed.

## Before deployment

- Use a staging copy of the target database; never run pytest against production. CI uses isolated SQLite.
- Configure distinct random secrets, HTTPS APP_BASE_URL, specific CORS origins, verified operator/support details, and a persistent production database.
- Configure PRIVATE_MEDIA_DIR as an absolute path outside static directories on a persistent, access-restricted, encrypted volume. Keep its backups private. Do not place real uploads in Git.
- Configure SMTP and optional FCM as described in PLAYSTORE.md. Credentials must be held in hosting secrets, not in source files.
- Run one application instance with the current in-memory Socket.IO room and reminder-worker architecture.

## Migration

1. Put the deployment in maintenance mode and stop workers/writes.
2. Create a provider-managed database snapshot and encrypted backup of PRIVATE_MEDIA_DIR. Record the app revision, timestamp, and backup identifiers in an operations log.
3. Restore both into an isolated staging environment and verify that the restored instance cannot send real emails or pushes.
4. Run `python -m backend.schema` against the restored database. For absent tables only, explicitly run `python -m backend.schema --create-missing-tables`, then rerun the check. Existing-column changes require reviewed, engine-specific migrations; create_all cannot fix them. This check covers required table/column names, not data types, indexes, constraints or data integrity.
5. On staging run account creation/deletion, all role permissions, medication/image uploads, journal, prescription OCR, emergency acknowledgement, calls and notifications. Compare row counts and verify restored data. Do not use real patient records for automated tests.
6. Deploy the verified revision only after the same migration and backup checks pass on the intended environment. Confirm /healthz and monitor server/worker availability. Keep the previous image and snapshot references ready.

## Rollback and recovery

Stop writes and background workers. Restore the prior database and private media from the same consistent recovery point into a separate recovery instance; verify schema, row counts and application behavior before redirecting traffic. A rollback to an old snapshot loses later writes; assess and reconcile these before restoring. Do not delete the failed environment until recovery is verified. Restrict access to snapshots and set a documented retention/deletion policy.

## Upload privacy

New avatar and medicine images are decoded, dimension/size-limited, resized and re-encoded without source metadata. Files are outside the public static tree; API responses return signed links with a 15-minute expiry. These are bearer links: someone who copies a link can view it before expiry. Refresh the relevant screen for a new link. Do not use this mechanism for sensitive medical document storage. Prescription photos are temporary OCR input and are not kept as documents.

Previously tracked uploads were removed from the current release tree and blocked from static serving; historical profile images fall back to the placeholder. Do not copy old uploads into the new directory blindly. The public Git history may still contain those files. The owner must review provenance, revoke any exposed credentials, and coordinate any history rewriting/removal separately. No Git history rewrite was attempted.

## Required human sign-off before public web launch

- Successful final CI plus mobile and desktop browser testing, screen-reader/font scaling/contrast, calls, microphone permission/denial and offline paths.
- Production DB backup/restore drill, persistent storage, SMTP live delivery and any supported browser notification delivery and operational monitoring.
- Clinical/privacy review, accurate data disclosures and operator contact details; no validated fall detection claim.
- Review hosting/provider spending limits and application abuse controls. The web-only release does not require a signed Android AAB or Play Console account. Merge is not a production release.
