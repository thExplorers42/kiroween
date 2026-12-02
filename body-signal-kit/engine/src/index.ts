/**
 * @bsk/engine: the body-signal kit.
 * Sensor capture, streaming signal processing, demo sources, local storage and
 * a tiny app runtime. Everything runs on the device.
 */
export * from './capture/types';
export { cameraSource, fingerCoverage, reduceRgba } from './capture/camera';
export type { CameraOptions, CameraSource } from './capture/camera';
export { micSource } from './capture/mic';
export type { MicOptions, MicSource } from './capture/mic';

export { Biquad, Cascade, bandpass, lowpass4, highpass4, filterArray, detrend, Ema } from './signal/filters';
export type { Filter } from './signal/filters';
export { UniformResampler } from './signal/resample';
export { fft, powerSpectrum, spectralPeak, nextPow2, hann } from './signal/fft';
export type { SpectralPeak } from './signal/fft';
export { PeakDetector, findPeaks, median, percentile } from './signal/peaks';
export type { Peak, PeakOptions } from './signal/peaks';
export { EventDetector, RollingPercentile } from './signal/events';
export type { DetectedEvent, EventDetectorOptions } from './signal/events';
export { PulseEstimator } from './signal/pulse';
export type { PulseFrame, PulseInput, PulseOptions, QualityLabel } from './signal/pulse';
export { mulberry32, gaussian } from './signal/random';

export { FeatureExtractor, periodicity } from './audio/features';
export type { AudioFeatures } from './audio/features';
export { AudioRing, encodeWav, envelope } from './audio/ring';

export { PpgSynth, syntheticPulseSource } from './demo/ppg';
export type { PpgSynthOptions } from './demo/ppg';
export { NightSynth, syntheticNightSource, SAMPLE_NIGHT, scriptDuration } from './demo/night';
export type { NightSegment, NightTruth, NightSourceOptions } from './demo/night';

export { openLocalStore, memoryStore, newId } from './storage/local';
export type { LocalStore, StoredSession } from './storage/local';

export { defineApp, startSession } from './runtime/app';
export type { AppDefinition, Pipeline, PipelineContext, RunningSession, SessionHandlers, Mode } from './runtime/app';
export { SessionRecorder } from './runtime/recorder';
export type { SessionRecord, RecordedEvent } from './runtime/recorder';
export { holdWakeLock } from './runtime/wakelock';
export type { WakeLockHandle } from './runtime/wakelock';
