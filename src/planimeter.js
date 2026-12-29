import { CONFIG } from './config.js';
import { polygonArea } from './geometry.js';

/**
 * Polar Planimeter kinematics + signed area integration (Green's theorem)
 * with Fresnel optical wheel state.
 */
export class FresnelPlanimeter {
  constructor(poleX, poleY, tracerX, tracerY) {
    this.pole = { x: poleX, y: poleY };
    this.tracer = { x: tracerX, y: tracerY };
    this.elbow = { x: 0, y: 0 };
    this.wheelPos = { x: 0, y: 0 };

    this.poleLength = CONFIG.arm.poleLength;
    this.tracerLength = CONFIG.arm.tracerLength;
    this.wheelOffset = CONFIG.arm.wheelOffset;
    this.wheelRadius = CONFIG.arm.wheelRadius;

    this.wheelAngle = 0; // radians
    this.boundaryWheelAngle = 0; // radians for side boundary wheels
    this.signedAreaPx = 0; // accumulated signed area in px²
    this.trail = [];
    this.startPoint = { x: tracerX, y: tracerY };
    this.isClosed = false;
    this.boundaryWheels = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];

    this.solveInverseKinematics();
  }

  get measuredAreaPx() {
    if (this.isClosed && this.trail.length >= 3) {
      return polygonArea(this.trail);
    }
    return Math.abs(this.signedAreaPx);
  }

  setPole(x, y) {
    this.pole.x = x;
    this.pole.y = y;
    this.solveInverseKinematics();
  }

  rescale(oldW, oldH, newW, newH, armLength) {
    if (oldW > 0 && oldH > 0) {
      const sx = newW / oldW;
      const sy = newH / oldH;
      this.pole.x *= sx;
      this.pole.y *= sy;
      this.tracer.x *= sx;
      this.tracer.y *= sy;
      this.startPoint.x *= sx;
      this.startPoint.y *= sy;
      for (const pt of this.trail) {
        pt.x *= sx;
        pt.y *= sy;
      }
      this.signedAreaPx *= sx * sy;
    }

    if (armLength) {
      this.poleLength = armLength;
      this.tracerLength = armLength;
    }

    this.solveInverseKinematics();
  }

  resetTrace() {
    this.wheelAngle = 0;
    this.boundaryWheelAngle = 0;
    this.signedAreaPx = 0;
    this.isClosed = false;
    this.trail = [{ x: this.tracer.x, y: this.tracer.y }];
    this.startPoint = { x: this.tracer.x, y: this.tracer.y };
    this.solveInverseKinematics();
  }

  closeBoundary() {
    if (this.trail.length < 3 || this.isClosed) return false;
    this.moveTracer(this.startPoint.x, this.startPoint.y);
    this.isClosed = true;
    return true;
  }

  nudgeTracer(dx, dy) {
    this.moveTracer(this.tracer.x + dx, this.tracer.y + dy);
  }

  nudgePole(dx, dy) {
    this.setPole(this.pole.x + dx, this.pole.y + dy);
  }

  moveTracer(targetX, targetY) {
    const prevX = this.tracer.x;
    const prevY = this.tracer.y;

    // Clamp tracer within reach of the two-bar linkage
    const dx = targetX - this.pole.x;
    const dy = targetY - this.pole.y;
    const dist = Math.hypot(dx, dy);
    const maxReach = this.poleLength + this.tracerLength - 4;
    const minReach = Math.abs(this.poleLength - this.tracerLength) + 18;

    let nx = targetX;
    let ny = targetY;

    if (dist > maxReach && dist > 0) {
      const s = maxReach / dist;
      nx = this.pole.x + dx * s;
      ny = this.pole.y + dy * s;
    } else if (dist < minReach && dist > 0) {
      const s = minReach / dist;
      nx = this.pole.x + dx * s;
      ny = this.pole.y + dy * s;
    }

    this.tracer.x = nx;
    this.tracer.y = ny;

    // Integrate signed area relative to the pole using the shoelace differential:
    // dA = 0.5 * ((prev - pole) × (next - pole))
    const ax = prevX - this.pole.x;
    const ay = prevY - this.pole.y;
    const bx = nx - this.pole.x;
    const by = ny - this.pole.y;
    const dArea = 0.5 * (ax * by - ay * bx);

    this.signedAreaPx += dArea;
    // Wheel rotation is proportional to signed area swept
    this.wheelAngle += dArea / (this.tracerLength * this.wheelRadius);
    // Boundary wheels spin with tracer linear travel
    this.boundaryWheelAngle += Math.hypot(nx - prevX, ny - prevY) / 14;

    // Record trail point if moved enough
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(nx - last.x, ny - last.y) >= 2.5) {
      this.trail.push({ x: nx, y: ny });
      if (this.trail.length > CONFIG.maxTrailPoints) {
        this.trail.shift();
      }
    }

    // Auto-close the boundary when the player traces back to the start point
    if (!this.isClosed && this.trail.length > 18) {
      const distToStart = Math.hypot(nx - this.startPoint.x, ny - this.startPoint.y);
      if (distToStart <= 18) {
        this.isClosed = true;
        this.tracer.x = this.startPoint.x;
        this.tracer.y = this.startPoint.y;
      }
    }

    this.solveInverseKinematics();
  }

  solveInverseKinematics() {
    const dx = this.tracer.x - this.pole.x;
    const dy = this.tracer.y - this.pole.y;
    const d = Math.max(1, Math.min(this.poleLength + this.tracerLength - 0.01, Math.hypot(dx, dy)));

    const l1 = this.poleLength;
    const l2 = this.tracerLength;

    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));

    const midX = this.pole.x + (a * dx) / d;
    const midY = this.pole.y + (a * dy) / d;

    // Choose consistent elbow-up configuration
    const perpX = -dy / d;
    const perpY = dx / d;

    this.elbow.x = midX + h * perpX;
    this.elbow.y = midY + h * perpY;

    this.wheelPos.x = this.elbow.x + (this.tracer.x - this.elbow.x) * this.wheelOffset;
    this.wheelPos.y = this.elbow.y + (this.tracer.y - this.elbow.y) * this.wheelOffset;

    // Perpendicular unit vector along tracer arm for boundary wheel mounts
    const tdx = this.tracer.x - this.elbow.x;
    const tdy = this.tracer.y - this.elbow.y;
    const tLen = Math.max(1, Math.hypot(tdx, tdy));
    const nx = -tdy / tLen;
    const ny = tdx / tLen;
    const offset = 22;

    this.boundaryWheels[0].x = this.wheelPos.x + nx * offset;
    this.boundaryWheels[0].y = this.wheelPos.y + ny * offset;
    this.boundaryWheels[1].x = this.wheelPos.x - nx * offset;
    this.boundaryWheels[1].y = this.wheelPos.y - ny * offset;
  }
}
