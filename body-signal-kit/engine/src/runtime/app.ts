import type { FrameSource } from '../capture/types';
import { toSensorError, SensorError } from '../capture/types';
import { SessionRecorder, SessionRecord } from './recorder';
import { holdWakeLock, WakeLockHandle } from './wakelock';
import { newId } from '../storage/local';

export type Mode = 'live' | 'demo';

export interface PipelineContext<Out, S extends Record<string, unknown>> {
  mode: Mode;
  recorder: SessionRecorder<S>;
  /** Send a result to the UI. */
  emit(out: Out): void;
}

export interface Pipeline<F> {
  push(frame: F): void;
  /** Called once when the session stops, before the record is finalised. */
  finish?(): void | Promise<void>;
}

/**
 * Everything the engine needs to run an app. A new app is this object plus UI.
 * F = frame type of the sensor, Out = what the UI renders, S = saved summary.
 */
export interface AppDefinition<F, Out, S extends Record<string, unknown> = Record<string, unknown>, P = void> {
  id: string;
  name: string;
  sensor: 'camera' | 'mic';
  /** Create the live sensor source. `params` come from the UI (e.g. finger vs face). */
  live(params: P): FrameSource<F>;
  /** Create a synthetic source with the same frame type, for demo mode. */
  demo(params: P): FrameSource<F>;
  pipeline(ctx: PipelineContext<Out, S>, params: P): Pipeline<F>;
  /** Keep the screen on while running (overnight apps). */
  wakeLock?: boolean;
}

/** Identity helper that gives full type inference for an app definition. */
export function defineApp<F, Out, S extends Record<string, unknown> = Record<string, unknown>, P = void>(
  def: AppDefinition<F, Out, S, P>,
): AppDefinition<F, Out, S, P> {
  return def;
}

export interface SessionHandlers<Out> {
  onOutput(out: Out): void;
  onWakeLock?(active: boolean): void;
}

export interface RunningSession<F, S extends Record<string, unknown>> {
  readonly id: string;
  readonly mode: Mode;
  readonly source: FrameSource<F>;
  readonly recorder: SessionRecorder<S>;
  readonly wakeLock: WakeLockHandle | null;
  /** Stop the sensor, finish the pipeline and return the session record. */
  stop(): Promise<SessionRecord<S>>;
}

/**
 * Start a session: open the source (live or demo), wire it through the
 * pipeline, hold a wake lock if asked. Throws SensorError with a friendly
 * message when permissions are refused, so the UI can offer demo mode.
 */
export async function startSession<F, Out, S extends Record<string, unknown>, P>(
  app: AppDefinition<F, Out, S, P>,
  mode: Mode,
  params: P,
  handlers: SessionHandlers<Out>,
): Promise<RunningSession<F, S>> {
  const id = newId(app.id + '-');
  const recorder = new SessionRecorder<S>(id, app.id, mode);
  const pipeline = app.pipeline({ mode, recorder, emit: handlers.onOutput }, params);
  const source = mode === 'live' ? app.live(params) : app.demo(params);
  try {
    await source.start((f) => pipeline.push(f));
  } catch (e) {
    source.stop();
    throw e instanceof SensorError ? e : toSensorError(e, app.sensor === 'camera' ? 'camera' : 'microphone');
  }
  const wakeLock = app.wakeLock ? await holdWakeLock(handlers.onWakeLock) : null;
  let stopped: Promise<SessionRecord<S>> | null = null;
  return {
    id, mode, source, recorder, wakeLock,
    stop() {
      stopped ??= (async () => {
        source.stop();
        await wakeLock?.release();
        await pipeline.finish?.();
        return recorder.finish();
      })();
      return stopped;
    },
  };
}
