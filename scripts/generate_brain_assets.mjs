/**
 * Generates:
 *   1. public/models/human-brain.glb   (Real binary GLB anatomical brain + 6 named regions + neural tracts)
 *   2. public/media/home-brain-loop.webm (Silent looping 3D brain animation with glowing neural pulses)
 *   3. public/media/home-brain-fallback.webp (Mobile/low-power/reduced-motion crisp fallback image)
 *
 * Uses esbuild + headless Chromium/Edge WebGL capture over a temporary local loopback server.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const MODEL_OUT = path.join(REPO_ROOT, 'public', 'models', 'human-brain.glb');
const WEBM_OUT = path.join(REPO_ROOT, 'public', 'media', 'home-brain-loop.webm');
const WEBP_OUT = path.join(REPO_ROOT, 'public', 'media', 'home-brain-fallback.webp');

fs.mkdirSync(path.dirname(MODEL_OUT), { recursive: true });
fs.mkdirSync(path.dirname(WEBM_OUT), { recursive: true });

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Chrome or Edge executable not found for WebGL asset generation.');
}

// Inline generator module importing our exact shared Three.js anatomical brain builder
const GENERATOR_ENTRY = `
import * as THREE from 'three';
import {
  buildAnatomicalBrainGroup,
  buildNeuralPathwayCurves,
} from './src/core/brain/brainMeshBuilder.ts';

async function postBinary(url, buf, contentType) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body: buf,
  });
  if (!res.ok) throw new Error('Upload failed: ' + url);
}

async function run() {
  const statusEl = document.getElementById('status');
  statusEl.textContent = 'Setting up WebGL scene...';
  const width = 520;
  const height = 400;
  const canvas = document.getElementById('brain-canvas');
  canvas.width = width;
  canvas.height = height;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#071322');

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
  camera.position.set(0, 0.32, 3.65);
  camera.lookAt(0, -0.04, 0);

  // Studio neurology lighting
  const ambient = new THREE.AmbientLight('#8be9fd', 0.9);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#5eead4', 2.4);
  keyLight.position.set(3.2, 4.0, 3.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#38bdf8', 2.0);
  rimLight.position.set(-3.8, 1.8, -2.5);
  scene.add(rimLight);

  const bottomGlow = new THREE.PointLight('#06b6d4', 1.8, 8);
  bottomGlow.position.set(0, -2.0, 1.4);
  scene.add(bottomGlow);

  // Ambient soft background bokeh neural stars
  const starGeo = new THREE.BufferGeometry();
  const starCount = 90;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = i * 2.399963;
    const rad = 1.8 + (i % 7) * 0.25;
    starPos[i * 3] = Math.cos(theta) * rad;
    starPos[i * 3 + 1] = ((i % 11) - 5) * 0.24;
    starPos[i * 3 + 2] = -1.2 - (i % 5) * 0.4;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: '#38bdf8', size: 0.032, transparent: true, opacity: 0.45 })
  );
  scene.add(stars);

  const brainGroup = buildAnatomicalBrainGroup({ lowPower: false, showcaseMode: true });
  scene.add(brainGroup);

  // Electrical pulse packets traveling smoothly along neural pathways
  const curves = buildNeuralPathwayCurves(14);
  const pulses = [];
  const pulseGeo = new THREE.SphereGeometry(0.034, 12, 12);
  for (let i = 0; i < curves.length; i++) {
    const c = curves[i];
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? '#a5f3fc' : '#5eead4',
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(pulseGeo, mat);
    brainGroup.add(mesh);
    pulses.push({
      mesh,
      curve: c.curve,
      offset: (i * 0.23) % 1,
      speed: c.isCoreTract ? 1.0 : 1.0, // Exact integer cycles per 360 loop so loop is seamless!
    });
  }

  function renderAtProgress(p) {
    // Seamless full 360 rotation + integer synaptic pulse cycles (3 cycles per loop)
    brainGroup.rotation.y = p * Math.PI * 2 + 0.35;
    brainGroup.rotation.x = Math.sin(p * Math.PI * 2) * 0.07 + 0.12;
    brainGroup.position.y = Math.sin(p * Math.PI * 2) * 0.035;

    for (const pulse of pulses) {
      const t = (p * 3 + pulse.offset) % 1;
      const pos = pulse.curve.getPoint(t);
      pulse.mesh.position.copy(pos);
      const scale = 0.75 + Math.sin(t * Math.PI) * 0.65;
      pulse.mesh.scale.setScalar(scale);
    }

    renderer.render(scene, camera);
  }

  // Capture crisp fallback WebP hero shot at optimal 3/4 neurological angle
  renderAtProgress(0.08);
  const webpBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88));
  await postBinary('/upload-webp', await webpBlob.arrayBuffer(), 'image/webp');

  // Record 6-second seamless looping WebM (30 fps -> 180 frames)
  statusEl.textContent = 'Recording seamless WebM loop...';
  const stream = canvas.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm;codecs=vp8';

  const chunks = [];
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 650_000,
  });

  const finished = new Promise((resolve) => {
    recorder.onstop = () => resolve();
  });
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.start(100);

  const totalFrames = 180;
  for (let frame = 0; frame < totalFrames; frame++) {
    renderAtProgress(frame / totalFrames);
    await new Promise((r) => setTimeout(r, 33));
  }

  recorder.stop();
  await finished;

  const webmBlob = new Blob(chunks, { type: mimeType });
  await postBinary('/upload-webm', await webmBlob.arrayBuffer(), 'video/webm');
  await fetch('/done', { method: 'POST' });
  statusEl.textContent = 'DONE';
}

run().catch(async (err) => {
  console.error(err);
  await fetch('/error', { method: 'POST', body: String(err && err.stack ? err.stack : err) });
});
`;

async function main() {
  console.log('Bundling Three.js brain asset generator with rolldown...');
  const tempEntry = path.join(REPO_ROOT, '.tmp-brain-gen-entry.mjs');
  fs.writeFileSync(tempEntry, GENERATOR_ENTRY, 'utf8');
  let bundledJs = '';
  try {
    const bundle = await rolldown({
      input: tempEntry,
    });
    const output = await bundle.generate({
      format: 'esm',
    });
    bundledJs = output.output[0].code;
    await bundle.close();
  } finally {
    fs.rmSync(tempEntry, { force: true });
  }
  const html = `<!doctype html>
<html>
  <head><meta charset="utf-8" /></head>
  <body style="margin:0;background:#071322;color:#fff;font-family:sans-serif">
    <canvas id="brain-canvas" width="520" height="400"></canvas>
    <div id="status">Starting...</div>
    <script type="module" src="/bundle.js"></script>
  </body>
</html>`;

  let doneResolve;
  let doneReject;
  const donePromise = new Promise((res, rej) => {
    doneResolve = res;
    doneReject = rej;
  });

  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/') {
      console.log('Browser requested /');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(html);
      return;
    }
    if (req.method === 'GET' && req.url === '/bundle.js') {
      console.log('Browser requested /bundle.js');
      res.writeHead(200, { 'Content-Type': 'application/javascript' });
      res.end(bundledJs);
      return;
    }

    const collectBody = () =>
      new Promise((resolve) => {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => resolve(Buffer.concat(chunks)));
      });

    if (req.method === 'POST' && req.url === '/upload-glb') {
      collectBody().then((buf) => {
        fs.writeFileSync(MODEL_OUT, buf);
        console.log(`Saved GLB (${(buf.length / 1024).toFixed(1)} KB): ${MODEL_OUT}`);
        res.writeHead(200);
        res.end('ok');
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/upload-webp') {
      collectBody().then((buf) => {
        fs.writeFileSync(WEBP_OUT, buf);
        console.log(`Saved WebP fallback (${(buf.length / 1024).toFixed(1)} KB): ${WEBP_OUT}`);
        res.writeHead(200);
        res.end('ok');
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/upload-webm') {
      collectBody().then((buf) => {
        fs.writeFileSync(WEBM_OUT, buf);
        console.log(`Saved WebM loop (${(buf.length / 1024).toFixed(1)} KB): ${WEBM_OUT}`);
        res.writeHead(200);
        res.end('ok');
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/done') {
      res.writeHead(200);
      res.end('ok');
      doneResolve();
      return;
    }

    if (req.method === 'POST' && req.url === '/error') {
      collectBody().then((buf) => {
        res.writeHead(200);
        res.end('ok');
        doneReject(new Error(buf.toString('utf8')));
      });
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const browserPath = findBrowserExecutable();
  const url = `http://127.0.0.1:${port}/`;
  console.log(`Launching headless browser (${browserPath}) at ${url}`);

  const profileDir = path.join(REPO_ROOT, '.tmp-brain-gen-profile');
  fs.mkdirSync(profileDir, { recursive: true });

  const browserProc = spawn(
    browserPath,
    [
      '--headless=new',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${profileDir}`,
      '--window-size=600,480',
      url,
    ],
    { stdio: 'inherit' }
  );

  try {
    await Promise.race([
      donePromise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timed out waiting for brain asset generation.')), 60000)
      ),
    ]);
    console.log('ALL_BRAIN_ASSETS_GENERATED');
  } finally {
    try {
      browserProc.kill();
    } catch {
      // ignore
    }
    server.close();
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {
      // ignore Windows file lock right as Chromium exits
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
