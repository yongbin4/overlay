// One shared spring vocabulary so all motion feels like the same physical system.
const reduce =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const s = (stiffness, damping, mass = 1) =>
  reduce
    ? { duration: 0.12 }
    : { type: 'spring', stiffness, damping, mass };

export const SPRING = {
  island: s(420, 32),
  card: s(520, 38),
  bar: s(360, 34),
  tick: s(700, 40),
  expand: s(480, 40),
  soft: s(260, 30),
};

export const EASE = reduce ? [0, 0, 1, 1] : [0.22, 1, 0.36, 1];
export const REDUCE = reduce;
