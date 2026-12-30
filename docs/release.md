# How to release a beta (Linux)

1. Change `version` in `package.json` and run `npm install --package-lock-only`. A beta is called `0.1.0-beta.2`. Change the file names in `README.md` too.
2. Run `npm run typecheck`, `npm run lint` and `npm test`.
3. Run `npm run dist:linux`. The `.deb` and the `.AppImage` land in `release/`.
4. Try both files with an empty data folder, never with your real town:
   - The `.deb` installs on a clean Ubuntu and a clean Debian, and nothing is missing.
   - The town starts empty, and App Settings shows the new version.
   - OpenCode connects, an agent answers, and the agent and its chat are still there after a restart.
   - Started with `--no-sandbox`, the app shows a message and closes.
   - Installed over the version before, it keeps the agents, the chats and the map.
5. Make the checksums inside `release/`: `sha256sum open-world-<version>-* > SHA256SUMS.txt`.
6. Write down the sizes in `docs/perf.md`.
7. The app offers "Claude Code", which Anthropic does not allow in apps for others without its approval. Settle this with the owner before anything is public.
8. Only after the owner says yes: push, make the tag `v<version>`, and make a GitHub release from it. Mark it as a pre-release and add the two files and `SHA256SUMS.txt`.

## Before a release that is not a beta

- Choose a license, or say that all rights are reserved.
- Settle the name. "Open World" is a working title.
- Read Anthropic's rules for the Agent SDK again: https://code.claude.com/docs/en/legal-and-compliance
