---
'@nerima-games/mc-compose': minor
---

Align runtime dependency pins with the host integration versions: mc-kernel 0.19.0, mc-render 0.15.1, mc-sim 0.13.0, mc-worldgen 0.9.3, mx-gameplay 0.14.0, and mx-ui 0.11.1. Resolve mc-meshing to 0.7.1 and use overrides to keep one version of each shared package.

Add `block-state-rules` to the `simulation:interactions` phase so the gameplay stage runs after interactions and before the HUD.
