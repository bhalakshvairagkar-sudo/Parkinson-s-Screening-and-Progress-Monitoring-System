/**
 * Exports public/models/human-brain.glb directly in Node using Three.js GLTFExporter
 * (without launching a browser) by shim-providing FileReader for binary buffer extraction.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const MODEL_OUT = path.join(REPO_ROOT, 'public', 'models', 'human-brain.glb');

fs.mkdirSync(path.dirname(MODEL_OUT), { recursive: true });

const NODE_EXPORT_ENTRY = `
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildAnatomicalBrainGroup } from './src/core/brain/brainMeshBuilder.ts';

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReaderShim {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((ab) => {
        this.result = ab;
        if (typeof this.onloadend === 'function') this.onloadend({ target: this });
        if (typeof this.onload === 'function') this.onload({ target: this });
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((ab) => {
        const b64 = Buffer.from(ab).toString('base64');
        this.result = 'data:' + (blob.type || 'application/octet-stream') + ';base64,' + b64;
        if (typeof this.onloadend === 'function') this.onloadend({ target: this });
        if (typeof this.onload === 'function') this.onload({ target: this });
      });
    }
  };
}

export async function exportBrainGlbBytes() {
  const brain = buildAnatomicalBrainGroup(false);
  const exporter = new GLTFExporter();
  const ab = await new Promise((resolve, reject) => {
    exporter.parse(
      brain,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true }
    );
  });
  return Buffer.from(ab);
}
`;

async function main() {
  const tempEntry = path.join(REPO_ROOT, '.tmp-glb-entry.mjs');
  const tempBundled = path.join(REPO_ROOT, '.tmp-glb-bundle.mjs');
  fs.writeFileSync(tempEntry, NODE_EXPORT_ENTRY, 'utf8');
  try {
    const bundle = await rolldown({ input: tempEntry, platform: 'node' });
    await bundle.write({ file: tempBundled, format: 'esm' });
    await bundle.close();

    const mod = await import('file:///' + tempBundled.replace(/\\/g, '/'));
    const bytes = await mod.exportBrainGlbBytes();
    fs.writeFileSync(MODEL_OUT, bytes);
    console.log(`GLB_EXPORT_OK (${(bytes.length / 1024).toFixed(1)} KB): ${MODEL_OUT}`);
  } finally {
    fs.rmSync(tempEntry, { force: true });
    fs.rmSync(tempBundled, { force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
