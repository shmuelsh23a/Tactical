import type { Tunnel } from "../terrain.js";

/** The prototype's network (docs/underground-design.md, step 1), drawn as a spec: two portals, two junctions, three chambers. */
export const PROTOTYPE_TUNNEL: Tunnel = {
  id: "t1",
  side: "RED",
  legs: [
    { points: [{ x: 0, y: 10 }, { x: 30, y: 10 }, { x: 30, y: 35 }, { x: 55, y: 35 }], mobility: "semiRestricted", widthM: 1 },
    { points: [{ x: 55, y: 35 }, { x: 55, y: 15 }, { x: 64, y: 15 }], mobility: "semiRestricted", widthM: 1 },
    { points: [{ x: 55, y: 35 }, { x: 85, y: 35 }, { x: 85, y: 55 }], mobility: "semiRestricted", widthM: 1 },
    { points: [{ x: 85, y: 55 }, { x: 70, y: 55 }, { x: 70, y: 64 }], mobility: "restricted" },
    { points: [{ x: 85, y: 55 }, { x: 110, y: 55 }, { x: 110, y: 29 }, { x: 130, y: 29 }], mobility: "semiRestricted" },
  ],
  chambers: [
    { at: { x: 64, y: 15 }, widthM: 4, depthM: 4 },
    { at: { x: 70, y: 64 }, widthM: 4, depthM: 4 },
    { at: { x: 110, y: 29 }, widthM: 4, depthM: 4 },
  ],
  portals: [{ id: "west", at: { x: 0, y: 10 } }, { id: "east", at: { x: 130, y: 29 }, knownToEnemy: true }],
};
