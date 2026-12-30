# Phase 7 — Icons, installers, release checks

**Goal:** installable builds for Linux (AppImage, deb, rpm) and Windows (NSIS `.exe`),
with the final name and icon, tested on real machines. macOS `.dmg` configured and
optionally built unsigned.

Prerequisite: Phases 1–6 done. Final app name decided; icon delivered by Logo Desginer.

## 0. Grill round

1. **Name** — Final product name, app id and executable name? (Changes
   `package.json` and `electron-builder.yml`; userData folder name changes too — migrate
   the old folder on first start.)
   ➡️ Decide with the user; migrate data automatically.
2. **Windows build** — Build the `.exe` with a GitHub Actions workflow on
   `windows-latest` (needs the repo on GitHub), or on a Windows PC by hand?
   ➡️ GitHub Actions, triggered manually, artifacts only — no auto-publish.
3. **Code signing** — Ship unsigned for now (Windows SmartScreen will warn), sign later?
   ➡️ Yes, unsigned for personal/early use.
4. **Updates** — No auto-update in v1; the user installs new versions by hand?
   ➡️ Changed on 2026-12-30: the installed app (`.deb`, `.rpm` and AppImage) updates itself from GitHub Releases, but only after a click.

## 1. Steps

1. Icons (done 2026-12-30): Logo Desginer delivers a 1024×1024 PNG (and SVG). Generate `build/icon.png`
   (512+), `build/icon.ico` (Windows, multi-size), `build/icon.icns` (macOS). Set the
   window icon in `createMainWindow` for Linux.
2. Linux metadata: `.desktop` entry name, comment, category `Game`, `StartupWMClass`
   matching the app so the dock groups windows.
3. `electron-builder.yml`: final names, `artifactName` with version and arch,
   `asarUnpack` for native modules (SQLite is built into Electron, so it needs none) and anything the Agent SDK needs.
4. CI workflow `.github/workflows/build.yml` (manual trigger): Linux job (AppImage, deb,
   rpm) + Windows job (nsis). Upload artifacts.
5. Release checklist in `docs/release.md` (done 2026-12-30).
6. Sign-in (rules checked 2026-12-30; the user keeps "Claude Code" in the installed app; approval from Anthropic is open; decided in Phase 4): before others get the app, make the API key the normal way to sign in and
   check Anthropic's current rules for apps that use the Agent SDK. See `docs/agent-sdk-notes.md`.
7. The Windows build needs the engine package `claude-agent-sdk-win32-x64`. Test it on Windows.

## 2. Done when (on real installs, not dev)

- [ ] AppImage runs on this laptop; `.deb` installs and appears in the app menu with the
      icon; `.rpm` installs on a Fedora VM or container.
- [ ] Windows installer installs, starts, creates an agent, chats, survives restart, and
      uninstalls cleanly (asks whether to keep data).
- [ ] Fresh install: town starts empty with My house + Library.
- [ ] Upgrade install over the previous version keeps all agents, chats and the layout.
- [ ] Not signed in to Claude → clear message, app still usable for town/layout.
- [ ] Installer sizes and cold-start time recorded in `docs/perf.md`.
- [ ] typecheck, lint, test, build pass in CI.

## 3. Don't

- Don't publish anywhere public without the user's yes.
- Don't install an update or restart without the user's click. Don't add telemetry.
