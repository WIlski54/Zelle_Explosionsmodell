import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ordneSchichten } from '../src/modell.js';
import { baueSchicht } from '../src/platzhalter.js';

// Lädt public/models/zelle.glb mit three.js in Node und ordnet die Schichten wie der Viewer.
export async function ladeZelleInNode() {
  const datei = readFileSync(fileURLToPath(new URL('../public/models/zelle.glb', import.meta.url)));
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(datei.buffer.slice(datei.byteOffset, datei.byteOffset + datei.byteLength), '');
  return ordneSchichten(gltf.scene, baueSchicht).zelle;
}
