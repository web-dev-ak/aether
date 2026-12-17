# Wheel-by-wheel surface response

**Scope: M3.2, M3.3, M3.7 and M5.6, still in progress.** This pass corrects split
grip at the pavement edge; it is not a new tire or airborne model.

[No Flat Ground](https://split82.itch.io/no-flat-ground) is the handling and
environment reference for this pass: its short downhill bicycle course makes
line choice, grade changes, and braking distance consequential. AETHER should
translate that relationship to continuous motorcycle routes, not reproduce the
Genoa course, its bicycle dynamics, or its assets.

- The gravel apron already existed in the environment, but both tires got the
  amount of loose ground under the middle of the bike. Now each tire uses its
  own projected contact point for gravel blend, local standing water, traction
  limits, the relevant suspension input, and its own dust or spray. A tire still on asphalt does not
  lose its grip just because the other tire has reached gravel.
- Water sampling now uses the road slope and bank at the same station as the
  wheel, including when the bike is angled across the road. Weather still
  governs the auto-ride speed planner; a small local puddle does not change the
  cruise setpoint.
- The tests cover both shoulders, which tire crosses first, contact-site water
  on a wet bend, split dust and spray, and resetting after a recovery. Run
  `npm test -- tests/wheel-surface.test.ts tests/pavement.test.ts tests/offroad.test.ts`.

## Next visual and motion comparison

On Western Ghats, use the ravine sequence from stations 657 to 837 m (including
the origin crossing at 768 m). Make the same manual braking, lean-in and
shoulder-return run in dry and wet conditions, from cockpit and chase. At each
wheel, compare the visible edge and spray against contact surface, slip, load
and suspension motion. Confirm the camera stays readable across the crossing.
Do not sign off physical-device performance, airborne contact, or any of the
eight visual studies based on the deterministic surface tests alone.
