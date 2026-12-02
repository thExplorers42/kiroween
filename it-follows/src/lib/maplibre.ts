import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

// MapLibre looks for its worker next to its own module. After bundling that
// file is not there, so point it at the copy Vite emits.
setWorkerUrl(workerUrl);
