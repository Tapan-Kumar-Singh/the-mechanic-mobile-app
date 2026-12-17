# Android APK updates

On every launch of a release build, the app reads `app_versions` from Supabase. If a row has a
`version_code` higher than the installed one, it offers the newest. If any newer row has
`force_update = true`, the update is mandatory.

## One-time setup

1. Run `supabase/migrations/20261217000000_create_app_versions.sql` in the Supabase SQL editor.
2. Add the three variables from `.env.example` to EAS (production environment):

       npx eas-cli@latest env:create --environment production --visibility plaintext \
         --name EXPO_PUBLIC_SUPABASE_URL --value https://your-project.supabase.co

   Repeat for `EXPO_PUBLIC_SUPABASE_KEY` and `EXPO_PUBLIC_WEB_APP_BASE_URL`.
   For local development, put them in `.env.local`.
3. Build and install this version by hand once. Older installs have no updater.

## Each release

1. Raise `version` in `app.json`.
2. `npx eas-cli@latest build -p android --profile production-apk`
3. Note the **version code** shown on the EAS build page.
4. Upload the APK to your website under a new name, e.g. `public/downloads/themechanic-1.2.0.apk`.
5. Get its checksum:
   - Windows: `Get-FileHash themechanic-1.2.0.apk -Algorithm SHA256`
   - macOS/Linux: `shasum -a 256 themechanic-1.2.0.apk`
6. Publish the row **after** the upload is live:

       insert into public.app_versions
         (version, version_code, apk_url, sha256, release_notes, force_update)
       values
         ('1.2.0', 3, 'https://your-website.example/downloads/themechanic-1.2.0.apk',
          '<sha256>', E'Faster booking\nBug fixes', false);

To withdraw a release, delete its row. Android does not allow downgrades, so fix a bad release by
publishing a higher version code.

## Signing and app data

Data is kept when the update has the same package (`com.stkplaylist.themechanic`), the same signing
certificate and a higher version code. EAS reuses the project keystore. Back it up
(`npx eas-cli@latest credentials`): if it is lost, users must uninstall, which erases their data.

Before the first release, check the installed APK and the new one have the same certificate:

    apksigner verify --print-certs installed.apk
    apksigner verify --print-certs new.apk

## Test on a real phone

Updates are skipped in development builds and Expo Go. Install a release APK, log in on the website,
publish a higher build, then check: optional and mandatory popups, cancel, airplane mode during
download, a wrong checksum, "install unknown apps" turned off, and that you stay logged in.

## Limits

- Android always asks the user to confirm an install; it cannot be silent.
- If the version check fails (offline, Supabase down), the app opens normally, even when an update
  would be mandatory. Enforce hard cut-offs on your server too.
- Do not ship this build to Google Play: Play does not allow apps to update themselves.
