# 04 — Social Media Integration (Phase 9)

## Why this matters
Rating sheet line: "Integrated with social media." Top band (5 pts) = the app **works directly with** at least one social media application. Two or more platforms = 3–4 pts. Aim for the top band **and** two or more platforms.

## What counts as "directly"
- Good: the app launches a specific social app (WhatsApp, Instagram, Messenger, X, Snapchat, Facebook) with prefilled content via a native Android share intent, and can receive shared text back into the app.
- Weak: just opening a website in a browser.

## Features
1. **Invite friends:** from a trip, "Invite" opens a share sheet and a row of quick targets (WhatsApp, Messenger, Messages/SMS, Instagram DMs, X). Payload: *"Join our trip "Colorado Spring Break" on Tagalong! Code: K7M2QX"* + a deep link `tagalong://join/K7M2QX`.
2. **Share Recap:** from a completed trip, share the Recap PNG to Instagram Stories / WhatsApp Status / Facebook / any app that accepts images.
3. **Share an activity or poll:** "Vote on dinner: <link>" to the group chat.
4. **Receive shares:** if a friend shares a map link or text to Tagalong, create a draft activity from it (uses the share-target plugin).
5. **Deep link open:** tapping `tagalong://join/CODE` from a chat opens the app on the Join screen with the code prefilled.

## Implementation tiers (do in order)
### Tier 1 — System share sheet (baseline, low risk)
- Evaluate the community plugin `tauri-plugin-sharesheet` (shares text/files through the Android Sharesheet and iOS share pane). Check its docs, last release, and compatibility with the project's Tauri version *before* adopting; record the decision in `DEV-LOG.md`.
- Wrap it in `src/services/share.ts` with a single interface:
```ts
export interface ShareService {
  shareText(opts: { title: string; text: string }): Promise<Result<void, ShareError>>;
  shareImage(opts: { title: string; filePath: string; mime: 'image/png' }): Promise<Result<void, ShareError>>;
}
```
- Write the Recap PNG to the app cache dir and share it as a file.

### Tier 2 — Direct-to-app intents (this is what earns "works directly with")
Create a small **custom Tauri Android plugin** `tauri-plugin-social-intent` (use Tauri's plugin scaffolding: `npx @tauri-apps/cli plugin new social-intent --android`).
- **Kotlin side:** a command `shareToApp(packageName, text, imagePath?)` that builds an `Intent(ACTION_SEND)`, sets `setPackage(packageName)`, adds `EXTRA_TEXT` and/or `EXTRA_STREAM` (via `FileProvider` URI with `FLAG_GRANT_READ_URI_PERMISSION`), and starts the activity. If the package isn't installed (`ActivityNotFoundException`), return a typed error so the UI falls back to Tier 1.
- **Also:** `isAppInstalled(packageName)` so the UI only shows targets that exist on the phone. Android 11+ requires a `<queries>` block in `AndroidManifest.xml` listing the packages you check.
- **Package names to support:** `com.whatsapp`, `com.instagram.android`, `com.facebook.orca` (Messenger), `com.twitter.android`, `com.snapchat.android`, `com.facebook.katana`. Keep them in one config file and verify each against the Play Store listing before the competition.
- **Rust side:** thin command wrappers + permissions (capabilities) so the JS API can call the plugin.
- **JS side:** `socialIntent.shareToApp()` called only from `services/share.ts`.

### Tier 3 — Deep links and receiving shares
- Add `tauri-plugin-deep-link`; register scheme `tagalong` for mobile in `tauri.conf.json`. Handle `tagalong://join/<CODE>` by routing to Join with the code prefilled (validate with the same Zod invite-code schema).
- Optional: `tauri-plugin-mobile-sharetarget` (receive share intents) to turn a shared text/map link into a draft activity. Review its docs for the required `AndroidManifest.xml` intent filter.
- Never auto-join; always show a confirmation screen with the trip name.

## Privacy and safety
- Shared text contains only the trip name and invite code. No emails, no member lists, no costs unless the user previews and approves.
- Always show a preview before sharing ("This is what will be sent").
- Document in `CREDITS.md`: platform trademarks/logos are used only for target labels, per each company's brand guidelines, or use generic icons plus the app name in text.

## Acceptance checklist
- [ ] Invite opens WhatsApp (or Messenger) directly with prefilled text on a real phone.
- [ ] Share Recap sends the PNG to at least one other app (e.g., Instagram or Messages).
- [ ] App detects which social apps are installed and hides the others.
- [ ] If a target app is missing, the user sees the system share sheet instead, with no crash.
- [ ] `tagalong://join/ABC123` opens the app on Join with the code prefilled.
- [ ] All of the above work with the network off (sharing doesn't need internet from our app).
- [ ] No judge needs to click or scan anything: demo by tapping inside the app only.
- [ ] `docs/explain/phase-9.md` explains Intents, FileProvider, and the fallback logic in plain English.
