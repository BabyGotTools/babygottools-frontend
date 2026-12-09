/**
 * Keyframes for the hero "merge three PDFs" demo, written as a Theatre.js
 * project state (the same JSON Studio exports). Positions are seconds.
 *
 * Every object's *default* value is its finished state, so the frame reads
 * correctly before Theatre loads, without JavaScript, and under reduced motion.
 */

type Key = [position: number, value: number];
type Tracks = Record<string, Record<string, Key[]>>;

export const LOOP_SECONDS = 7.2;

/** Object name → prop → keyframes. */
export const TRACKS: Tracks = {
  file1: { show: [[0.15, 0], [0.6, 1], [6.5, 1], [6.95, 0]] },
  file2: { show: [[0.35, 0], [0.8, 1], [6.5, 1], [6.95, 0]] },
  file3: { show: [[0.55, 0], [1.0, 1], [6.5, 1], [6.95, 0]] },
  button: { press: [[1.7, 0], [1.82, 1], [2.0, 0]] },
  progress: { p: [[0, 0], [2.0, 0], [3.3, 1]] },
  result: { show: [[3.35, 0], [3.85, 1], [6.5, 1], [6.95, 0]] },
};

/** Finished-state values (what renders without the animation). */
export const FINAL: Record<string, Record<string, number>> = {
  file1: { show: 1 },
  file2: { show: 1 },
  file3: { show: 1 },
  button: { press: 0 },
  progress: { p: 1 },
  result: { show: 1 },
};

/* Bezier handles: [prev-in x, prev-in y, out x, out y] → cubic-bezier(0.22, 1, 0.36, 1) */
const EASE_OUT = [0.36, 1, 0.22, 1];

export function buildTheatreState() {
  const tracksByObject: Record<string, unknown> = {};
  for (const [obj, props] of Object.entries(TRACKS)) {
    const trackData: Record<string, unknown> = {};
    const trackIdByPropPath: Record<string, string> = {};
    for (const [prop, keys] of Object.entries(props)) {
      const id = `${obj}-${prop}`;
      trackIdByPropPath[JSON.stringify([prop])] = id;
      trackData[id] = {
        type: "BasicKeyframedTrack",
        __debugName: `${obj}:["${prop}"]`,
        keyframes: keys.map(([position, value], i) => ({
          id: `${id}-${i}`,
          position,
          value,
          connectedRight: true,
          handles: EASE_OUT,
          type: "bezier",
        })),
      };
    }
    tracksByObject[obj] = { trackData, trackIdByPropPath };
  }

  return {
    sheetsById: {
      Hero: {
        staticOverrides: { byObject: {} },
        sequence: {
          subUnitsPerUnit: 30,
          length: LOOP_SECONDS,
          type: "PositionalSequence",
          tracksByObject,
        },
      },
    },
    definitionVersion: "0.4.0",
    revisionHistory: ["bgt-hero-merge-v1"],
  };
}
