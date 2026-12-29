export const CONFIG = {
  // Pixels per drafting unit (used to display area in u²)
  unitScale: 60,

  // Drafting table & Fresnel palette
  colors: {
    bg: '#0b1220',
    gridMinor: 'rgba(108, 166, 255, 0.06)',
    gridMajor: 'rgba(108, 166, 255, 0.14)',
    shapeFill: 'rgba(56, 217, 245, 0.08)',
    shapeStroke: 'rgba(56, 217, 245, 0.72)',
    shapeHighlight: 'rgba(240, 185, 91, 0.55)',
    tracePath: '#4be39b',
    traceGlow: 'rgba(75, 227, 155, 0.28)',
    armPole: '#c8d6ee',
    armTracer: '#f0b95b',
    poleFill: '#1a2740',
    poleStroke: '#c8d6ee',
    jointFill: '#0f1a2d',
    jointStroke: '#f0b95b',
    lensRim: '#38d9f5',
    lensGlow: 'rgba(56, 217, 245, 0.35)',
    fresnelRing: 'rgba(56, 217, 245, 0.14)',
  },

  // Planimeter arm lengths (in CSS pixels)
  arm: {
    poleLength: 210,
    tracerLength: 210,
    wheelOffset: 0.42, // Fraction along tracer arm from elbow
    wheelRadius: 16,
  },

  // Interaction hit radii (in CSS pixels)
  hit: {
    tracerRadius: 28,
    poleRadius: 24,
  },

  // Maximum points kept in the rendered trace trail
  maxTrailPoints: 1800,
};
