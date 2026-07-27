import {
  DriveEvent,
  EVENTS,
  EventType,
  Sensitivity,
  Thresholds,
  thresholdsFor,
} from './events';

export type Sample = {
  /** Monotonic timestamp in ms. */
  t: number;
  /** Linear acceleration, gravity excluded, m/s². x = lateral, y = longitudinal. */
  ax: number;
  ay: number;
  az: number;
  /** Rotation rate in °/s. rx = beta (pitch), ry = gamma (roll), rz = alpha (yaw). */
  rx: number;
  ry: number;
  rz: number;
};

export type ChartPoint = { lon: number; lat: number };

const EMPTY_SAMPLE: Sample = { t: 0, ax: 0, ay: 0, az: 0, rx: 0, ry: 0, rz: 0 };

/** Rolling stats window for the "excessive movement" RMS test. */
const RMS_WINDOW_MS = 1200;
/** Samples retained for the live acceleration trace. */
const CHART_POINTS = 190;
/** EMA weight — heavier smoothing would blunt real 250 ms brake events. */
const SMOOTHING = 0.25;
/** Low-pass weight used to estimate gravity when only raw accel is available. */
const GRAVITY_LP = 0.92;

/**
 * The detection pipeline: smooth → sustain → cooldown.
 *
 * Deliberately free of React and of any sensor API — real DeviceMotion samples and
 * simulated bursts both arrive through `processSample`, so the two paths cannot drift.
 * Nothing in here calls setState; the UI polls `snapshot()` on its own clock.
 */
export class DriveDetector {
  sensitivity: Sensitivity;
  onEvent?: (event: DriveEvent) => void;

  score = 100;
  events: DriveEvent[] = [];

  private startedAt = 0;
  private lastT = 0;
  private filt = { ax: 0, ay: 0 };
  private magHist: { t: number; m: number }[] = [];
  private chart: ChartPoint[] = [];
  private sustain: Partial<Record<string, number>> = {};
  private lastFire: Partial<Record<EventType, number>> = {};
  private lastYawSpike: { t: number; sign: number } | null = null;
  private gravity: { x: number; y: number; z: number } | null = null;
  private live: Sample = EMPTY_SAMPLE;

  gotSample = false;

  constructor(sensitivity: Sensitivity) {
    this.sensitivity = sensitivity;
  }

  get thresholds(): Thresholds {
    return thresholdsFor(this.sensitivity);
  }

  reset(startedAt: number) {
    this.startedAt = startedAt;
    this.score = 100;
    this.events = [];
    this.lastT = 0;
    this.filt = { ax: 0, ay: 0 };
    this.magHist = [];
    this.chart = [];
    this.sustain = {};
    this.lastFire = {};
    this.lastYawSpike = null;
    this.gravity = null;
    this.live = EMPTY_SAMPLE;
    this.gotSample = false;
  }

  /**
   * Strips gravity from a raw accelerometer reading with a low-pass estimate.
   * Only needed when the platform can't supply gravity-excluded acceleration.
   */
  removeGravity(g: { x: number; y: number; z: number }) {
    if (!this.gravity) this.gravity = { ...g };
    const k = GRAVITY_LP;
    this.gravity.x = k * this.gravity.x + (1 - k) * g.x;
    this.gravity.y = k * this.gravity.y + (1 - k) * g.y;
    this.gravity.z = k * this.gravity.z + (1 - k) * g.z;
    return { x: g.x - this.gravity.x, y: g.y - this.gravity.y, z: g.z - this.gravity.z };
  }

  processSample(s: Sample) {
    this.gotSample = true;
    // Cap dt so a stalled sensor can't satisfy a sustain window in a single sample.
    const dt = this.lastT ? Math.min(100, s.t - this.lastT) : 20;
    this.lastT = s.t;
    this.live = s;

    this.filt.ax += SMOOTHING * (s.ax - this.filt.ax);
    this.filt.ay += SMOOTHING * (s.ay - this.filt.ay);

    const mag = Math.hypot(s.ax, s.ay, s.az);
    this.magHist.push({ t: s.t, m: mag });
    while (this.magHist.length && s.t - this.magHist[0].t > RMS_WINDOW_MS) this.magHist.shift();

    this.chart.push({ lon: this.filt.ay, lat: this.filt.ax });
    if (this.chart.length > CHART_POINTS) this.chart.shift();

    const T = this.thresholds;
    const sus = (key: string, cond: boolean, needMs: number) => {
      this.sustain[key] = cond ? (this.sustain[key] ?? 0) + dt : 0;
      return (this.sustain[key] ?? 0) >= needMs;
    };

    if (sus('brake', this.filt.ay < -T.brake, 250)) this.fire('brake', s.t);
    if (sus('accel', this.filt.ay > T.accel, 250)) this.fire('accel', s.t);
    if (sus('turn', Math.abs(this.filt.ax) > T.turn, 300)) this.fire('turn', s.t);

    // Aggressive steering: two opposite-direction yaw spikes inside 1.5 s (a swerve).
    const yaw = Math.abs(s.rz) > Math.abs(s.ry) ? s.rz : s.ry;
    if (Math.abs(yaw) > T.steer) {
      const prev = this.lastYawSpike;
      if (prev && s.t - prev.t < 1500 && Math.sign(yaw) !== prev.sign) {
        this.fire('steer', s.t);
        this.lastYawSpike = null;
      } else {
        this.lastYawSpike = { t: s.t, sign: Math.sign(yaw) };
      }
    }

    // Excessive movement: RMS deviation of |a| across the rolling window.
    if (this.magHist.length > 10) {
      const mean = this.magHist.reduce((p, c) => p + c.m, 0) / this.magHist.length;
      const rms = Math.sqrt(
        this.magHist.reduce((p, c) => p + (c.m - mean) ** 2, 0) / this.magHist.length
      );
      if (sus('move', rms > T.moveRMS, 900)) this.fire('movement', s.t);
    }

    // Phone handling: sustained rotation of the handset itself.
    if (sus('hand', Math.hypot(s.rx, s.ry, s.rz) > T.handRot, 700)) this.fire('handling', s.t);
  }

  private fire(type: EventType, t: number) {
    const cfg = EVENTS[type];
    const last = this.lastFire[type];
    if (last != null && t - last < cfg.cooldown) return;
    this.lastFire[type] = t;

    // Picking the phone up looks like every other event at once — suppress the rest.
    if (type === 'handling') {
      (['brake', 'accel', 'turn', 'steer', 'movement'] as EventType[]).forEach((k) => {
        this.lastFire[k] = t;
      });
    }

    const event: DriveEvent = {
      type,
      at: t - this.startedAt,
      label: cfg.label,
      penalty: cfg.penalty,
      color: cfg.color,
    };
    this.events.push(event);
    this.score = Math.max(0, this.score - cfg.penalty);
    this.onEvent?.(event);
  }

  snapshot() {
    return {
      score: this.score,
      events: this.events,
      live: this.live,
      /** Smoothed lateral/longitudinal accel — what the g-force pad and chart show. */
      filt: { ...this.filt },
      chart: this.chart,
    };
  }
}
