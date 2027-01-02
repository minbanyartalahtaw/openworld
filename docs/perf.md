# Performance

## 2026-12-28, Phase 2

Packaged Linux build, 1920×1080, on the dev laptop: Intel i9-13950HX, drawn by the **integrated Intel GPU**
(not the NVIDIA one). Run under X11. Frame rate is capped at 60 on purpose.

| Situation | fps | Main thread per frame | CPU (% of one core) | Intel GPU awake | Memory |
|---|---|---|---|---|---|
| Empty town, calm (smoke, clouds) | 20 | 3.4 ms | 32 | 48% | 385 MB |
| 100 agents, close up | 60 | 6.7 ms | 113 | 77% | 515 MB |
| 100 agents, whole town | 60 | 5.4 ms | 104 | 100% | 526 MB |
| 100 agents, you walking | 60 | 6.0 ms | 89 | 100% | 530 MB |
| 100 agents, Midnight, following you | 59 | 5.0 ms | 74 | 100% | 540 MB |
| 100 agents, Midnight, whole town | 60 | 5.3 ms | 90 | 99% | 545 MB |
| Window hidden | 0 | | | | |

- CPU adds up all of the app's processes. Memory is shared memory counted once (PSS).
- "GPU awake" is the time the GPU was not in its sleep state. It is not the same as load, and it includes
  everything else on the screen.
- Above about 46 fps the picture stays sharp; below that the app lowers its resolution, to 75% at the least.

## Where the time goes, and what could help

- With 100 agents someone in view is nearly always walking, so the town rarely drops to the calm 20 fps.
  Drawing distant walkers at 30 fps would save the most.
- Trees, streets, houses and crowds are already instanced or merged, and shadows are only redrawn when the
  map or the light changes, so no more merging was needed.

## 2026-12-28, Phase 4: size

The AppImage grew from 126 MB to 293 MB, because the Claude engine is inside.

## 2026-12-28, Phase 5: 100 agents, 10 conversations at once

Unpackaged build with the free stand-in instead of Claude (`OPENWORLD_REHEARSAL=1`), 1920×1080 on a hidden
Wayland display. This time drawn by the **NVIDIA RTX 4080** laptop GPU, so don't compare these numbers with
the Phase 2 table (Intel). Ten agents each asked another agent something, with 10 work spots.

| Situation | fps | Main thread per frame |
|---|---|---|
| Nobody working | 60 | 3.3 ms |
| 10 conversations, whole town | 60 | 4.2 ms |
| 10 conversations, close up | 60 | 3.9 ms |

- All 10 conversations finished, after 25 to 28 s when they asked different agents. When all ten asked the
  same agent it took about 60 s, because an agent answers one at a time.
- Up to 40 agents walked at once. No two came closer than 0.6 m, and nobody stood still for 4 s on the way.
  An earlier run had one agent stuck behind another; a stuck agent now plans a way around those who stand.

## 2026-12-28, Phase 6: the Library with 100 agents and 50 files each

Unpackaged build, 1920×1080 on a hidden Wayland display, 5,000 real files.

| What | Time |
|---|---|
| Listing all 5,000 files, with a fresh look at the disk | 41 to 57 ms |
| Filtering while you type | 7 to 25 ms |
| Back to all files (200 rows are drawn at once) | 28 to 57 ms |
| Longest gap between two frames in 9 s, while it kept looking for changes | 17 ms |

- A new file showed after 1.4 to 4 s. Other programs had used all 128 file watchers of this computer
  (`fs.inotify.max_user_instances`), so the app looked by itself every 4 s. With a free watcher it looks 0.3 s after
  a change; that was not measured here.

## 2026-12-30, first Linux beta (0.1.0-beta.1)

| File | Download | Installed |
|---|---|---|
| `.deb` | 349 MB | 876 MB |
| `.AppImage` | 397 MB | runs from the one file |

- The Claude engine (326 MB) and the OpenCode engine (275 MB) are most of it.
- From start to an open town: 0.5 to 0.8 s with the AppImage on the developer laptop, on a hidden screen. About 5 s in a
  container that has no graphics card.

## 2026-12-30, second Linux beta (0.1.0-beta.2)

| File | Download |
|---|---|
| `.deb` | 349 MB |
| `.rpm` | 312 MB |
| `.AppImage` | 398 MB |
| macOS `.zip`, Apple silicon | 395 MB |
| macOS `.zip`, Intel | 402 MB |

## 2026-12-31, third Linux beta (0.1.0-beta.3)

| File | Download |
|---|---|
| `.deb` | 349 MB |
| `.rpm` | 312 MB |
| `.AppImage` | 398 MB |
| macOS `.zip`, Apple silicon | 395 MB |
| macOS `.zip`, Intel | 402 MB |

## 2026-12-31, fourth Linux beta (0.1.0-beta.4)

| File | Download |
|---|---|
| `.deb` | 351 MB |
| `.rpm` | 314 MB |
| `.AppImage` | 400 MB |
| macOS `.zip`, Apple silicon | 397 MB |
| macOS `.zip`, Intel | 405 MB |

## 2026-12-31, fifth Linux beta (0.1.0-beta.5)

| File | Download |
|---|---|
| `.deb` | 351 MB |
| `.rpm` | 314 MB |
| `.AppImage` | 400 MB |
| macOS `.zip`, Apple silicon | 397 MB |
| macOS `.zip`, Intel | 405 MB |

## 2027-01-01, decorations in a full town

100 agents, the Forest layout, the whole town in view at 1920 × 1080 on the Intel graphics. Middle value per picture.

| More from the Shop | Time | | Free decorations | Time |
|---|---|---|---|---|
| 0 | 15.4 ms | | 851 (Forest alone) | 15.0 ms |
| 100 | 16.0 ms | | 1,451 | 17.1 ms |
| 300 | 17.1 ms | | 2,051 | 18.2 ms |
| 600 | 20.8 ms | | about 3,940 (full map) | 28 to 31 ms |
| 1,000 | 24.6 ms | | | |

- The heaviest item is the Flower arch: 300 of them take 25.3 ms, 1,000 take 50.2 ms.
- So the town holds 300 decorations from the Shop and 1,500 simple ones (`decorLimits` in `src/shared/shop.ts`).

## 2027-01-01, sixth Linux beta (0.1.0-beta.6)

| File | Download |
|---|---|
| `.deb` | 351 MB |
| `.rpm` | 314 MB |
| `.AppImage` | 400 MB |
| macOS `.zip`, Apple silicon | 397 MB |
| macOS `.zip`, Intel | 405 MB |

## 2027-01-02, seventh Linux beta (0.1.0-beta.7)

| File | Download |
|---|---|
| `.deb` | 351 MB |
| `.rpm` | 314 MB |
| `.AppImage` | 400 MB |
| macOS `.zip`, Apple silicon | 397 MB |
| macOS `.zip`, Intel | 405 MB |
