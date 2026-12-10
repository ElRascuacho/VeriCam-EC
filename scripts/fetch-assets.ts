import { copyFile, mkdir, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const PUBLIC_DIR = join(ROOT, 'public');
const MODELS_DIR = join(PUBLIC_DIR, 'models');
const WASM_DIR = join(PUBLIC_DIR, 'wasm');

const MODEL_TARGET = join(MODELS_DIR, 'efficientdet_lite0.tflite');
const MODEL_ROOT_SOURCE = join(ROOT, 'efficientdet_lite0.tflite');
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite';

const VIDEO_TARGET = join(PUBLIC_DIR, 'cctv_demo.mp4');
const VIDEO_CANDIDATES = [
  // Intel IoT DevKit sample surveillance-angle people detection clip (Apache-2.0, H.264)
  'https://raw.githubusercontent.com/intel-iot-devkit/sample-videos/master/people-detection.mp4',
  'https://raw.githubusercontent.com/intel-iot-devkit/sample-videos/master/person-bicycle-car-detection.mp4',
];

async function fileExistsWithMinSize(path: string, minBytes: number): Promise<boolean> {
  try {
    const info = await stat(path);
    return info.isFile() && info.size >= minBytes;
  } catch {
    return false;
  }
}

async function setupModel() {
  await mkdir(MODELS_DIR, { recursive: true });
  if (await fileExistsWithMinSize(MODEL_TARGET, 1_000_000)) {
    console.log('[assets] Modelo TFLite ya presente en public/models/efficientdet_lite0.tflite');
    return;
  }

  if (await fileExistsWithMinSize(MODEL_ROOT_SOURCE, 1_000_000)) {
    await copyFile(MODEL_ROOT_SOURCE, MODEL_TARGET);
    console.log('[assets] Copiado efficientdet_lite0.tflite desde la raíz -> public/models/');
    return;
  }

  console.log('[assets] Descargando efficientdet_lite0.tflite desde Google Storage...');
  const res = await fetch(MODEL_URL);
  if (!res.ok) {
    throw new Error(`Error descargando modelo TFLite: HTTP ${res.status}`);
  }
  await Bun.write(MODEL_TARGET, await res.arrayBuffer());
  console.log('[assets] Modelo TFLite guardado en public/models/efficientdet_lite0.tflite');
}

async function setupWasm() {
  const sourceWasmDir = join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
  await mkdir(WASM_DIR, { recursive: true });

  const files = await readdir(sourceWasmDir);
  let copied = 0;
  for (const file of files) {
    await copyFile(join(sourceWasmDir, file), join(WASM_DIR, file));
    copied++;
  }
  console.log(`[assets] Copiados ${copied} archivos WASM locales a public/wasm/`);
}

async function optimizeVideoIfFfmpegAvailable(rawPath: string, finalPath: string) {
  const ffmpegPath = Bun.which('ffmpeg');
  if (!ffmpegPath) {
    console.log('[assets] ffmpeg no detectado; usando clip MP4 descargado directamente.');
    if (rawPath !== finalPath) {
      await copyFile(rawPath, finalPath);
    }
    return;
  }

  console.log('[assets] Optimizando cctv_demo.mp4 con ffmpeg (7.5s, H.264, sin audio, < 2MB)...');
  const proc = Bun.spawn(
    [
      ffmpegPath,
      '-y',
      '-ss',
      '0',
      '-t',
      '7.5',
      '-i',
      rawPath,
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '26',
      '-pix_fmt',
      'yuv420p',
      '-vf',
      'scale=854:-2',
      '-movflags',
      '+faststart',
      finalPath,
    ],
    { stdout: 'pipe', stderr: 'pipe' },
  );
  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    console.warn('[assets] ffmpeg devolvió error; usando archivo original sin recodificar.');
    if (rawPath !== finalPath) {
      await copyFile(rawPath, finalPath);
    }
  }
}

async function setupVideo() {
  await mkdir(PUBLIC_DIR, { recursive: true });
  if (await fileExistsWithMinSize(VIDEO_TARGET, 80_000)) {
    const info = await stat(VIDEO_TARGET);
    console.log(
      `[assets] Video CCTV ya presente en public/cctv_demo.mp4 (${(info.size / 1024 / 1024).toFixed(2)} MB)`,
    );
    return;
  }

  for (const url of VIDEO_CANDIDATES) {
    try {
      console.log(`[assets] Descargando video CCTV de prueba desde ${url}...`);
      const res = await fetch(url);
      if (!res.ok) continue;
      const tmpPath = join(PUBLIC_DIR, '.cctv_raw_tmp.mp4');
      await Bun.write(tmpPath, await res.arrayBuffer());
      await optimizeVideoIfFfmpegAvailable(tmpPath, VIDEO_TARGET);
      try {
        await Bun.file(tmpPath).delete();
      } catch {
        // ignore cleanup errors
      }
      const info = await stat(VIDEO_TARGET);
      console.log(
        `[assets] Video CCTV listo en public/cctv_demo.mp4 (${(info.size / 1024 / 1024).toFixed(2)} MB)`,
      );
      return;
    } catch (err) {
      console.warn(`[assets] Falló descarga desde ${url}:`, err);
    }
  }

  throw new Error(
    'No se pudo descargar ningún video CCTV de prueba. Coloca manualmente public/cctv_demo.mp4.',
  );
}

async function main() {
  console.log('=== VeriCam-EC: Preparando assets locales ===');
  await setupModel();
  await setupWasm();
  await setupVideo();
  console.log('=== Assets locales listos ===');
}

main().catch((err) => {
  console.error('[assets] ERROR:', err);
  process.exit(1);
});
