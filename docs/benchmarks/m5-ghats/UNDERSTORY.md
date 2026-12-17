# AETHER · Western Ghats understory

M5.3 slice in `src/verge.ts`, `src/terrain.ts` and `tests/agumbe.test.ts`.
The Western Ghats now use serrated fern fronds in wetter gullies, paired-leaf
seedlings on sheltered banks, and the existing rosettes on exposed ground.
The furthest stem tips move, while each root inherits the existing sampled
ground point and zero wind weight. These are original botanical forms, not
specific species models. No new textures, draw calls, root placements, or
collision bodies; other regions use the old rules.

## Geometry evidence

Exact pre-change files match Git revision `63be054`. Compared their
`packGrass` to the changed version using the same generated roots at seed
8347291, quality High, density .72. These are packing metrics, not frame timing.

| Region and chunk | Triangles before → after | Packed bytes before → after |
| --- | ---: | ---: |
| Ghats 0 | 123,129 → 109,257 | 4,633,154 → 4,497,122 |
| Ghats 2 | 123,511 → 105,899 | 4,661,966 → 4,484,734 |
| Ghats 3 | 131,126 → 114,442 | 4,947,756 → 4,778,332 |
| Ghats 6 | 138,485 → 121,153 | 5,176,490 → 5,012,538 |
| Alpine 2 | 65,728 → 65,728 | 3,297,168 → 3,297,168, matching buffer hash |

`npm test -- --testTimeout=30000 --maxWorkers=1 tests/agumbe.test.ts tests/verge.test.ts tests/streaming.test.ts`: 18/18 passed.
The first run hit the default 5 s timeout on the existing high-quality
Alpine streaming case; it had no assertion failure. Benchmark bundle built.

Both browser attempts reached the game loader exit with no recorded page
errors, but neither captured a valid ride. Stock 1600×900 waited 20 s for its
first paused fixture. The 720×405 Medium SwiftShader check loaded in 50.1 s and
entered Ride and Pause, but after scripted relocation the live world was
still at origin 0 while the simulated station was 744, with no worker jobs
pending. That is a timeout at the staged scene, not evidence that the normal
riding path regressed. No visual sign-off or hardware performance claim.


## Next verification

Rerun `npm run check:ghats` on hardware graphics. For the No Flat Ground
reference's advantage in grounded downhill control, use the existing Agumbe
ravine fixture (657–837 m, rebase at 768 m); test Atlas from chase and cockpit.
At moderate speed brake and lean on approach, briefly let one wheel cross the
visual shoulder, and steer back onto asphalt. Log per-wheel surface/height,
fork/shock load and slip, camera roll and contact continuity. Repeat wet and
look for matching grip, spray and visible puddle depth. The existing Ghats
harness only does a dry automatic crossing; a wet manual pass is still open.

Regional reference: [Agumbe fern survey, Nataraja et al.](https://researchjournal.co.in/upload/assignments/6_345-347.pdf)
