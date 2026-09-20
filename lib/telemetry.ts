// Client-side telemetry beacons for the pre-revenue funnel (Phase 4a) and the
// Phase 3 first-60-seconds measurement backbone.
//
// Fire-and-forget: beacons must never break the world if the endpoint is down.
// No PII is ever sent from the client — the server derives actor_id from the
// session / guest cookie. See hidden_files/phase4-prep/telemetry-spec.md.
export type TelemetryEvent =
  | 'guest_entry'
  | 'world_interactive'
  | 'first_movement'
  | 'stay_60s'
  | 'session_error';
export type TelemetryDevice = 'desktop' | 'touch' | 'xr';

let sessionId: string | null = null;
let device: TelemetryDevice = 'desktop';
// Wired at build time; falls back to 'dev' for local/test runs.
const BUILD: string =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_BUILD_SHA) || 'dev';

function detectDevice(): TelemetryDevice {
  if (typeof window === 'undefined') return 'desktop';
  try {
    if (window.matchMedia('(pointer: coarse)').matches) return 'touch';
  } catch {
    /* ignore */
  }
  return 'desktop';
}

/** Start (or return) the per-page-load telemetry session. Safe to call repeatedly. */
export function initTelemetry(): string {
  if (!sessionId) {
    sessionId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    device = detectDevice();
  }
  return sessionId;
}

/** Upgrade the session device label (e.g. when the guest enters immersive XR). */
export function setTelemetryDevice(next: TelemetryDevice): void {
  device = next;
}

/** Fire-and-forget beacon. Never throws. */
export function trackTelemetry(
  event: TelemetryEvent,
  extra: Record<string, unknown> = {},
): void {
  try {
    const id = initTelemetry();
    const payload = {
      event,
      session_id: id,
      ts: new Date().toISOString(),
      build: BUILD,
      device,
      extra,
    };
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function'
    ) {
      navigator.sendBeacon('/api/telemetry', JSON.stringify(payload));
    }
  } catch {
    /* telemetry must never break the world */
  }
}
