# Cloud sync (Firebase)

Optional. Without `js/cloud-config.js` the app works exactly as before (local only) and the Cloud sync row stays hidden.

## What it stores
One Firestore document per person: `gardens/{uid}` with `payload` (the plan as JSON text), `teach` (tree-scan corrections), `updatedAt`, `device`. localStorage stays the working copy; the cloud is a mirror pushed ~2.5 s after every save and checked on sign-in. The newest edit wins automatically in both directions (edits are detected by comparing plan content, not by save events), the app pulls when you return to it, and a device's older plan is kept once under `homestead-backup-before-sync`. The only prompt is a one-time question on a device that already has its own plan the first time it meets a different cloud plan.

## Setup (shared project)
1. Hosting: add a site (e.g. `homestead-licona`). Project settings: register a Web app and copy its `firebaseConfig`.
2. Google Cloud credentials, the Web client: add the site as an Authorized JavaScript origin and `https://SITE.web.app/__/auth/handler` as a redirect URI.
3. Authentication, Settings, Authorized domains: add `SITE.web.app`.
4. Copy `js/cloud-config.example.js` to `js/cloud-config.js` and `.firebaserc.example` to `.firebaserc` (both git-ignored), then fill them in.
5. Add this block to the project's ONE rules file (a deploy replaces the whole file, so merge, never deploy a separate one), inside `match /databases/{database}/documents { ... }`, using the same `isMember()` function as your other apps:

```
match /gardens/{uid}/{document=**} {
  allow read, write: if isMember() && request.auth.uid == uid;
}
```
6. Deploy only the site: `firebase deploy --only hosting`. `firebase.json` deliberately has no Firestore section, so this command can never overwrite your rules.
