/**
 * Target shape definitions and area utilities for the Fresnel Planimeter.
 * Coordinates are defined relative to the canvas center in CSS pixels.
 */

export function polygonArea(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

export function createCirclePoints(cx, cy, radius, segments = 96) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(t) * radius, y: cy + Math.sin(t) * radius });
  }
  return pts;
}

export function createFresnelLensShape(cx, cy, baseRadius, lobes = 5, amp = 0.16, segments = 128) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const r = baseRadius * (1 + amp * Math.cos(lobes * t));
    pts.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r });
  }
  return pts;
}

export function buildShapes(width, height) {
  const cx = width * 0.54;
  const cy = height * 0.51;
  const base = Math.min(width, height) * 0.2;

  return [
    {
      name: 'L1 · Lighthouse Clear',
      description: 'Introductory coastal survey — no active fog bands.',
      fog: false,
      points: createCirclePoints(cx, cy, base),
    },
    {
      name: 'L2 · Drafting Square',
      description: 'Coastal boundary survey with light drift.',
      fog: true,
      points: [
        { x: cx - base * 0.9, y: cy - base * 0.9 },
        { x: cx + base * 0.9, y: cy - base * 0.9 },
        { x: cx + base * 0.9, y: cy + base * 0.9 },
        { x: cx - base * 0.9, y: cy + base * 0.9 },
      ],
    },
    {
      name: 'L3 · Prism Triangle',
      description: 'Triangular headland marker under coastal haze.',
      fog: true,
      points: [
        { x: cx, y: cy - base * 1.15 },
        { x: cx + base * 1.12, y: cy + base * 0.85 },
        { x: cx - base * 1.12, y: cy + base * 0.85 },
      ],
    },
    {
      name: 'L4 · Fresnel Rosette',
      description: 'Optical lens contour survey in moderate sea fog.',
      fog: true,
      fogIntensity: 1.25,
      points: createFresnelLensShape(cx, cy, base * 0.96, 5, 0.18),
    },
    {
      name: 'L5 · Storm Beacon',
      description: 'Advanced 7-lobe headland contour under heavy drifting fog and refraction bands.',
      fog: true,
      fogIntensity: 1.6,
      points: createFresnelLensShape(cx, cy, base * 1.02, 7, 0.22, 160),
    },
  ].map((shape) => ({
    fogIntensity: 1,
    ...shape,
    areaPx: polygonArea(shape.points),
  }));
}
