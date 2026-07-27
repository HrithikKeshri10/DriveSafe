import { Accelerometer, DeviceMotion, Gyroscope, Magnetometer } from 'expo-sensors';
import { useSyncExternalStore } from 'react';

import { ChartPoint, DriveDetector, Sample } from '@/engine/detector';
import { DriveEvent, EVENT_TYPES, EventType, Sensitivity } from '@/engine/events';
import { fmtClock, now } from '@/engine/format';
import { Session } from '@/engine/scoring';
import {
  clearSessions,
  DEFAULT_SETTINGS,
  loadSessions,
  loadSettings,
  saveSessions,
  saveSettings,
  Settings,
} from './storage';

/** 20 Hz — fast enough to resolve a 250 ms brake, cheap enough to leave the battery alone. */
const SENSOR_INTERVAL_MS = 50;
/** If no sample arrives in this window the device probably has no usable sensors. */
const NO_DATA_TIMEOUT_MS = 2500;
/** Live feed keeps only the most recent events; the full list lives on the session. */
export const FEED_LENGTH = 6;

export type SensorCaps = {
  accelerometer: boolean;
  gyroscope: boolean;
  deviceMotion: boolean;
  magnetometer: boolean;
};

/** Screen-level state. Changes on user action, not on sensor input. */
export type DriveMeta = {
  ready: boolean;
  simMode: boolean;
  driving: boolean;
  autoDemo: boolean;
  noData: boolean;
  /** Motion & Fitness was refused. Recorded for messaging only — it never blocks a drive. */
  motionDenied: boolean;
  sessions: Session[];
  lastSession: Session | null;
  caps: SensorCaps;
  settings: Settings;
};

export type Vec3 = { x: number; y: number; z: number };

/**
 * Latest reading from each individual sensor, in that sensor's own native units.
 * Shown raw on the drive screen; the detector works off the fused DeviceMotion stream.
 */
export type RawSensors = {
  /** Accelerometer, in g (includes gravity). */
  accelerometer: Vec3;
  /** Gyroscope, in rad/s. */
  gyroscope: Vec3;
  /** Magnetometer, in µT. Null until a reading arrives, or if unsupported. */
  magnetometer: Vec3 | null;
};

/** High-frequency slice, republished on the UI clock rather than per sample. */
export type LiveTelemetry = {
  elapsed: string;
  score: number;
  events: DriveEvent[];
  sample: Sample;
  raw: RawSensors;
  /** Puck offset in px for the g-force pad. */
  gx: number;
  gy: number;
  gMag: string;
  chart: ChartPoint[];
};

const EMPTY_SAMPLE: Sample = { t: 0, ax: 0, ay: 0, az: 0, rx: 0, ry: 0, rz: 0 };
const ZERO_VEC: Vec3 = { x: 0, y: 0, z: 0 };

const EMPTY_RAW: RawSensors = {
  accelerometer: ZERO_VEC,
  gyroscope: ZERO_VEC,
  magnetometer: null,
};

/** Earth gravity, for converting accelerometer g into m/s². */
const G = 9.80665;
const RAD_TO_DEG = 180 / Math.PI;

const INITIAL_META: DriveMeta = {
  ready: false,
  simMode: false,
  driving: false,
  autoDemo: false,
  noData: false,
  motionDenied: false,
  sessions: [],
  lastSession: null,
  caps: { accelerometer: false, gyroscope: false, deviceMotion: false, magnetometer: false },
  settings: DEFAULT_SETTINGS,
};

const INITIAL_LIVE: LiveTelemetry = {
  elapsed: '00:00',
  score: 100,
  events: [],
  sample: EMPTY_SAMPLE,
  raw: EMPTY_RAW,
  gx: 0,
  gy: 0,
  gMag: '0.00 g',
  chart: [],
};

/** Pad is 140px with a 14px puck, so the centre can travel ±58px. */
const PUCK_LIMIT = 58;
const PUCK_SCALE = 11;

type Listener = () => void;

/**
 * Single owner of drive state.
 *
 * Split into two independently-subscribable slices so the 20 Hz sensor stream never
 * re-renders anything that doesn't display telemetry: samples land in the detector,
 * and only the UI timer publishes to `live`.
 */
class DriveStore {
  private meta: DriveMeta = INITIAL_META;
  private live: LiveTelemetry = INITIAL_LIVE;
  private metaListeners = new Set<Listener>();
  private liveListeners = new Set<Listener>();

  private detector = new DriveDetector(DEFAULT_SETTINGS.sensitivity);
  private simulator: import('@/engine/simulator').Simulator | null = null;
  /** Every active sensor subscription, so teardown can't miss one. */
  private subscriptions: { remove: () => void }[] = [];
  private uiTimer: ReturnType<typeof setInterval> | null = null;
  private noDataTimer: ReturnType<typeof setTimeout> | null = null;
  private startedAt = 0;
  /** Written by sensor callbacks, read by the UI clock. Never triggers a render. */
  private raw: RawSensors = EMPTY_RAW;

  subscribeMeta = (fn: Listener) => {
    this.metaListeners.add(fn);
    return () => this.metaListeners.delete(fn);
  };
  subscribeLive = (fn: Listener) => {
    this.liveListeners.add(fn);
    return () => this.liveListeners.delete(fn);
  };
  getMeta = () => this.meta;
  getLive = () => this.live;

  private setMeta(patch: Partial<DriveMeta>) {
    this.meta = { ...this.meta, ...patch };
    this.metaListeners.forEach((l) => l());
  }
  private setLive(next: LiveTelemetry) {
    this.live = next;
    this.liveListeners.forEach((l) => l());
  }

  // ---- lifecycle ----

  async init() {
    if (this.meta.ready) return;

    const [sessions, settings, deviceMotion, accelerometer, gyroscope, magnetometer] =
      await Promise.all([
        loadSessions(),
        loadSettings(),
        DeviceMotion.isAvailableAsync().catch(() => false),
        Accelerometer.isAvailableAsync().catch(() => false),
        Gyroscope.isAvailableAsync().catch(() => false),
        Magnetometer.isAvailableAsync().catch(() => false),
      ]);

    this.detector.sensitivity = settings.sensitivity;
    this.setMeta({
      ready: true,
      sessions,
      settings,
      lastSession: sessions[0] ?? null,
      caps: { deviceMotion, accelerometer, gyroscope, magnetometer },
      // Emulators report no motion hardware — start them in simulation so the app is usable.
      simMode: !deviceMotion,
    });
  }

  async startDrive(): Promise<void> {
    if (this.meta.driving) return;

    // On iOS this asks for Motion & Fitness (CMPedometer), which DeviceMotion does not
    // actually need — CMMotionManager streams without it. The request still matters on
    // mobile web, where it is a genuine gate. So a refusal is recorded but never blocks:
    // the no-data watchdog decides whether samples are really flowing.
    const motionDenied = this.meta.simMode ? false : !(await this.requestMotionPermission());

    this.startedAt = now();
    this.detector.sensitivity = this.meta.settings.sensitivity;
    this.detector.reset(this.startedAt);
    this.raw = EMPTY_RAW;
    this.setLive({ ...INITIAL_LIVE });
    this.setMeta({ driving: true, noData: false, motionDenied, autoDemo: false });

    this.startUiClock();
    if (this.meta.simMode) this.startSimulation();
    else this.attachSensors();
  }

  endDrive() {
    if (!this.meta.driving) return;
    const durMs = now() - this.startedAt;
    this.teardown();

    const session: Session = {
      id: Date.now(),
      date: new Date().toISOString(),
      durMs,
      score: this.detector.score,
      events: this.detector.events.slice(),
      sim: this.meta.simMode,
    };
    const sessions = [session, ...this.meta.sessions];
    void saveSessions(sessions);

    this.setMeta({
      driving: false,
      autoDemo: false,
      sessions,
      lastSession: session,
    });
  }

  /** Called when the drive screen unmounts without the user ending the drive. */
  abandonDrive() {
    if (!this.meta.driving) return;
    this.teardown();
    this.setMeta({ driving: false, autoDemo: false, noData: false });
  }

  private teardown() {
    this.subscriptions.forEach((s) => s.remove());
    this.subscriptions = [];
    this.simulator?.stop();
    if (this.uiTimer) clearInterval(this.uiTimer);
    if (this.noDataTimer) clearTimeout(this.noDataTimer);
    this.uiTimer = null;
    this.noDataTimer = null;
  }

  // ---- sensor source ----

  private async requestMotionPermission(): Promise<boolean> {
    try {
      const { granted } = await DeviceMotion.requestPermissionsAsync();
      return granted;
    } catch {
      return false;
    }
  }

  private attachSensors() {
    const { deviceMotion, accelerometer, gyroscope, magnetometer } = this.meta.caps;

    // Each sensor is subscribed independently and guarded on its own, so one
    // unsupported sensor can't take the whole drive down with it.
    this.trySubscribe(deviceMotion, () => this.subscribeToMotion());
    this.trySubscribe(accelerometer, () => this.subscribeToAccelerometer(!deviceMotion));
    this.trySubscribe(gyroscope, () => this.subscribeToGyroscope());
    this.trySubscribe(magnetometer, () => this.subscribeToMagnetometer());

    if (!this.subscriptions.length) {
      // Nothing attached at all — go straight to the escape hatch instead of waiting.
      this.setMeta({ noData: true });
      return;
    }

    this.noDataTimer = setTimeout(() => {
      if (!this.detector.gotSample) this.setMeta({ noData: true });
    }, NO_DATA_TIMEOUT_MS);
  }

  private trySubscribe(available: boolean, subscribe: () => void) {
    if (!available) return;
    try {
      subscribe();
    } catch {
      // Some targets report a sensor as available but expose no usable addListener
      // (the web shims). Skip it; the no-data watchdog covers the total failure case.
    }
  }

  /** Fused stream: gravity-excluded acceleration plus rotation rate. Drives detection. */
  private subscribeToMotion() {
    DeviceMotion.setUpdateInterval(SENSOR_INTERVAL_MS);
    const subscription = DeviceMotion.addListener((m) => {
      // Hot path: reads sensors, writes to the detector, never touches React.
      let ax: number;
      let ay: number;
      let az: number;

      if (m.acceleration) {
        ({ x: ax, y: ay, z: az } = m.acceleration);
      } else if (m.accelerationIncludingGravity) {
        const linear = this.detector.removeGravity(m.accelerationIncludingGravity);
        ax = linear.x;
        ay = linear.y;
        az = linear.z;
      } else {
        return;
      }

      const r = m.rotationRate;
      this.detector.processSample({
        t: now(),
        ax,
        ay,
        az,
        rx: r?.beta ?? 0,
        ry: r?.gamma ?? 0,
        rz: r?.alpha ?? 0,
      });
    });
    this.subscriptions.push(subscription);
  }

  /**
   * Raw accelerometer, in g and including gravity. Displayed live, and promoted to the
   * detection source (fused with the gyroscope) when DeviceMotion isn't available.
   */
  private subscribeToAccelerometer(isDetectionSource: boolean) {
    Accelerometer.setUpdateInterval(SENSOR_INTERVAL_MS);
    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      this.raw = { ...this.raw, accelerometer: { x, y, z } };
      if (!isDetectionSource) return;

      // g → m/s², then strip gravity, since this feed includes it.
      const linear = this.detector.removeGravity({ x: x * G, y: y * G, z: z * G });
      const gyro = this.raw.gyroscope;
      this.detector.processSample({
        t: now(),
        ax: linear.x,
        ay: linear.y,
        az: linear.z,
        // Gyroscope reports rad/s; the pipeline's thresholds are all in °/s.
        rx: gyro.x * RAD_TO_DEG,
        ry: gyro.y * RAD_TO_DEG,
        rz: gyro.z * RAD_TO_DEG,
      });
    });
    this.subscriptions.push(subscription);
  }

  /** Raw gyroscope, in rad/s. */
  private subscribeToGyroscope() {
    Gyroscope.setUpdateInterval(SENSOR_INTERVAL_MS);
    const subscription = Gyroscope.addListener(({ x, y, z }) => {
      this.raw = { ...this.raw, gyroscope: { x, y, z } };
    });
    this.subscriptions.push(subscription);
  }

  /** Raw magnetometer, in µT. Optional — used for the live heading readout only. */
  private subscribeToMagnetometer() {
    Magnetometer.setUpdateInterval(SENSOR_INTERVAL_MS);
    const subscription = Magnetometer.addListener(({ x, y, z }) => {
      this.raw = { ...this.raw, magnetometer: { x, y, z } };
    });
    this.subscriptions.push(subscription);
  }

  private async startSimulation() {
    if (!this.simulator) {
      const { Simulator } = await import('@/engine/simulator');
      this.simulator = new Simulator();
    }
    this.simulator.start((s) => this.detector.processSample(s));
  }

  /** Escape hatch when a real device turns out to have no usable motion sensors. */
  switchToSimulation() {
    this.subscriptions.forEach((s) => s.remove());
    this.subscriptions = [];
    if (this.noDataTimer) clearTimeout(this.noDataTimer);
    this.noDataTimer = null;
    this.setMeta({ simMode: true, noData: false });
    if (this.meta.driving) void this.startSimulation();
  }

  setSimMode(on: boolean) {
    if (this.meta.driving) return;
    this.setMeta({ simMode: on });
  }

  // ---- UI clock ----

  private startUiClock() {
    if (this.uiTimer) clearInterval(this.uiTimer);
    const hz = this.meta.settings.uiUpdateHz;
    this.uiTimer = setInterval(() => this.publish(), 1000 / hz);
  }

  private publish() {
    const { score, events, live, filt, chart } = this.detector.snapshot();
    const clamp = (v: number) => Math.max(-PUCK_LIMIT, Math.min(PUCK_LIMIT, v * PUCK_SCALE));
    this.setLive({
      elapsed: fmtClock(now() - this.startedAt),
      score,
      events: events.slice(),
      sample: live,
      raw: this.raw,
      gx: clamp(filt.ax),
      gy: clamp(filt.ay),
      gMag: `${(Math.hypot(filt.ax, filt.ay) / 9.81).toFixed(2)} g`,
      chart: chart.slice(),
    });
  }

  // ---- simulation controls ----

  injectEvent(type: EventType) {
    if (!this.meta.driving || !this.meta.simMode) return;
    this.simulator?.inject(type);
  }

  toggleAutoDemo() {
    const next = !this.meta.autoDemo;
    this.setMeta({ autoDemo: next });
    if (!this.simulator) return;
    if (next) {
      this.simulator.startAutoDemo(
        () => EVENT_TYPES[Math.floor(Math.random() * EVENT_TYPES.length)]
      );
    } else {
      this.simulator.stopAutoDemo();
    }
  }

  // ---- history & settings ----

  async clearHistory() {
    await clearSessions();
    this.setMeta({ sessions: [], lastSession: null });
  }

  setSensitivity(sensitivity: Sensitivity) {
    const settings = { ...this.meta.settings, sensitivity };
    this.detector.sensitivity = sensitivity;
    this.setMeta({ settings });
    void saveSettings(settings);
  }

  setUiUpdateHz(hz: number) {
    const uiUpdateHz = Math.min(10, Math.max(2, Math.round(hz)));
    const settings = { ...this.meta.settings, uiUpdateHz };
    this.setMeta({ settings });
    void saveSettings(settings);
    if (this.meta.driving) this.startUiClock();
  }
}

export const driveStore = new DriveStore();

export function useDriveMeta(): DriveMeta {
  return useSyncExternalStore(driveStore.subscribeMeta, driveStore.getMeta, driveStore.getMeta);
}

/** Subscribes to the throttled telemetry slice. Only live-data views should call this. */
export function useLiveTelemetry(): LiveTelemetry {
  return useSyncExternalStore(driveStore.subscribeLive, driveStore.getLive, driveStore.getLive);
}
