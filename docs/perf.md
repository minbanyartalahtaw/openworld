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
