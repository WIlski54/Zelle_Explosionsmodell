import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ordneSchichten, passeMaterialAn } from './modell.js';
import { baueSchicht } from './platzhalter.js';

// Lädt public/models/zelle.glb; Rückgabe { zelle, ersetzt } (ersetzt: Schichten aus dem Platzhalter).
export async function ladeZelle(url) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const ergebnis = ordneSchichten(gltf.scene, baueSchicht);
  passeMaterialAn(ergebnis.zelle);
  return ergebnis;
}
