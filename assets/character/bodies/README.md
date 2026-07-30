# YomYom body assets

The renderer currently uses its code-native fallback so the prototype works without final art. The 15 replaceable body slots are already modeled independently in `src/config/characterBodies.ts`.

Final transparent PNG exports can be dropped into this folder with these names:

`body--7.png` through `body--1.png`, `body-0.png`, and `body-1.png` through `body-7.png`.

Use the same canvas size and anchor points for every file. Clothing variants use matching `bodyStage` values, so a future PNG, Rive, or Spine renderer can replace the fallback without changing progression or wardrobe state.
