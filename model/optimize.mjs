// Komprimiert das Blender-Modell (Meshopt), wie bei der Honigbiene.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { fileURLToPath } from 'node:url';
import { mkdir, stat } from 'node:fs/promises';
import { dirname } from 'node:path';

const input = fileURLToPath(new URL('./zelle.raw.glb', import.meta.url));
const output = fileURLToPath(new URL('../public/models/zelle.glb', import.meta.url));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});
const document = await io.read(input);
await document.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await mkdir(dirname(output), { recursive: true });
await io.write(output, document);
const [vorher, nachher] = await Promise.all([stat(input), stat(output)]);
console.log(`GLB: ${(vorher.size / 1e6).toFixed(2)} MB → ${(nachher.size / 1e6).toFixed(2)} MB`);
