/**
 * Delay (ms) for the nth item in a grid, so each row of scroll-in animations
 * arrives left to right. Plain module so server and client pages can use it.
 */
export const stagger = (index: number, perRow: number, step = 140) => (index % perRow) * step;
