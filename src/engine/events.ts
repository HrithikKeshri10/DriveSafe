export type EventType = 'brake' | 'accel' | 'turn' | 'steer' | 'movement' | 'handling';

export type EventConfig = {
  label: string;
  /** Points deducted from the drive score, once per firing. */
  penalty: number;
  color: string;
  /** Minimum gap between two firings of the same type, in ms. */
  cooldown: number;
};

export const EVENTS: Record<EventType, EventConfig> = {
  brake: { label: 'Harsh Braking', penalty: 5, color: '#ff7a66', cooldown: 4000 },
  accel: { label: 'Harsh Acceleration', penalty: 5, color: '#ffaa5c', cooldown: 4000 },
  turn: { label: 'Sharp Turn', penalty: 3, color: '#ffd166', cooldown: 4000 },
  steer: { label: 'Aggressive Steering', penalty: 4, color: '#c9a7ff', cooldown: 5000 },
  movement: { label: 'Excessive Movement', penalty: 2, color: '#9db2bf', cooldown: 10000 },
  handling: { label: 'Phone Handling', penalty: 10, color: '#ff5c8a', cooldown: 8000 },
};

export const EVENT_TYPES = Object.keys(EVENTS) as EventType[];

export type DriveEvent = {
  type: EventType;
  /** Milliseconds since the drive started. */
  at: number;
  label: string;
  penalty: number;
  color: string;
};

export type Sensitivity = 'Lenient' | 'Normal' | 'Strict';

export const SENSITIVITIES: Sensitivity[] = ['Lenient', 'Normal', 'Strict'];

/** Threshold multiplier — lenient needs a bigger jolt, strict trips sooner. */
export function sensitivityMultiplier(s: Sensitivity): number {
  return s === 'Lenient' ? 1.25 : s === 'Strict' ? 0.8 : 1;
}

export type Thresholds = {
  brake: number;
  accel: number;
  turn: number;
  steer: number;
  moveRMS: number;
  handRot: number;
};

export function thresholdsFor(s: Sensitivity): Thresholds {
  const m = sensitivityMultiplier(s);
  return {
    brake: 3.5 * m,
    accel: 3.0 * m,
    turn: 4.0 * m,
    steer: 120 * m,
    moveRMS: 5.0 * m,
    handRot: 80 * m,
  };
}
