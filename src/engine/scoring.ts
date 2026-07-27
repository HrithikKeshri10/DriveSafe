import { DriveEvent, EventType } from './events';

export type Rating = 'Excellent' | 'Good' | 'Fair' | 'Risky' | 'Dangerous';

export type Session = {
  id: number;
  date: string;
  durMs: number;
  score: number;
  events: DriveEvent[];
  /** Recorded in simulation mode rather than from real sensors. */
  sim: boolean;
};

export function rating(score: number): Rating {
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Good';
  if (score >= 60) return 'Fair';
  if (score >= 40) return 'Risky';
  return 'Dangerous';
}

export function countsByType(events: DriveEvent[] | undefined): Partial<Record<EventType, number>> {
  const c: Partial<Record<EventType, number>> = {};
  (events ?? []).forEach((e) => {
    c[e.type] = (c[e.type] ?? 0) + 1;
  });
  return c;
}

/** Up to three coaching lines, ordered by how much the behavior cost. */
export function feedbackFor(session: Session | null): string[] {
  if (!session) return [];
  if (!session.events.length) return ['Flawless drive — no risky events detected. Keep it up.'];

  const c = countsByType(session.events);
  const out: string[] = [];

  if (c.handling) {
    out.push(
      `Phone handling was your costliest behavior (−${c.handling * 10} pts). Mount the phone before driving and use voice controls.`
    );
  }
  if ((c.brake ?? 0) >= 2) {
    out.push(
      'Multiple harsh brakes suggest late reactions — leave more following distance and scan further ahead.'
    );
  } else if (c.brake) {
    out.push('One harsh brake detected. Anticipating traffic earlier lets you slow smoothly.');
  }
  if (c.accel) out.push('Ease onto the accelerator — smooth starts save fuel and points.');
  if (c.turn || c.steer) {
    out.push('Corners were taken sharply. Slow down before the turn, not during it.');
  }
  if (c.movement && !c.handling) {
    out.push('The phone moved around a lot — secure it in a cradle for cleaner data.');
  }
  if (session.score >= 90) out.push('Overall an excellent drive with only minor events.');

  return out.slice(0, 3);
}

/** "3 pts above your 82-pt average" — compares a drive to every other stored drive. */
export function deltaLine(session: Session | null, all: Session[]): string {
  if (!session) return '';
  const prior = all.filter((s) => s.id !== session.id);
  if (!prior.length) return 'First recorded drive';
  const avg = prior.reduce((p, c) => p + c.score, 0) / prior.length;
  const d = Math.round(session.score - avg);
  if (d === 0) return 'Right at your average';
  const dir = d > 0 ? `${d} pts above` : `${Math.abs(d)} pts below`;
  return `${dir} your ${Math.round(avg)}-pt average`;
}
