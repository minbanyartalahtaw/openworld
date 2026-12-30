# How to release a beta (Linux)

1. Change `version` in `package.json` and run `npm install --package-lock-only`. A beta is called `0.1.0-beta.2`.
2. Run `npm run typecheck`, `npm run lint` and `npm test`.
3. Install `rpm` once with `sudo apt install rpm`: the `.rpm` cannot be made without it. Run `npm run dist:linux`. The `.deb`, the `.rpm` and the `.AppImage` land in `release/`, and with them `latest-linux.yml`. Installed apps read that file to find the update. Nothing is uploaded.
   - For macOS, run `npm run dist:mac-on-linux`. It needs `zip` and the program `rcodesign` from https://github.com/indygreg/apple-platform-rs/releases on your `PATH`. The two `.zip` files land in `release/`. Try them on a real Mac before you offer them. The app has no Apple signature, so the user has to allow it in the settings of the Mac.
4. Try all three Linux files with an empty data folder, never with your real town:
   - The `.deb` installs on a clean Ubuntu and a clean Debian, and nothing is missing.
   - The `.rpm` installs on a clean Fedora and a clean openSUSE, and nothing is missing.
   - The town starts empty, and App Settings shows the new version.
   - OpenCode connects, an agent answers, and the agent and its chat are still there after a restart.
   - Started with `--no-sandbox`, the app shows a message and closes.
   - Installed over the version before, it keeps the agents, the chats and the map.
   - The version before finds the update and restarts as the new one, for each of the three files. The `.deb` and the `.rpm` ask for the password. Cancel it once too: the app must keep working.
5. Make the checksums inside `release/`: `sha256sum open-world-<version>-* > SHA256SUMS.txt`.
6. Write down the sizes in `docs/perf.md`.
7. The app offers "Claude Code", which Anthropic does not allow in apps for others without its approval. Settle this with the owner before anything is public.
8. Only after the owner says yes: push. On GitHub, draft a new release with the new tag `v<version>` and mark it as a pre-release. Add the `.deb`, the `.rpm`, the `.AppImage`, the macOS `.zip` files, `latest-linux.yml` and `SHA256SUMS.txt`, all from the same build. Wait until every file is uploaded, and then publish.
   - Do not push the tag before that. Apps would see it and find no files.
   - Do not rename or replace a file after publishing. `latest-linux.yml` holds the checksums of the files, so the update would be refused. Make a new version instead.
   - Installed apps show the Update button the next time they open.
9. After publishing, change the version in the download links and commands of `README.md`, push it, and click every download link once. Before that the new links would lead nowhere.

## Before a release that is not a beta

- Choose a license, or say that all rights are reserved.
- Settle the name. "Open World" is a working title.
- Read Anthropic's rules for the Agent SDK again: https://code.claude.com/docs/en/legal-and-compliance
