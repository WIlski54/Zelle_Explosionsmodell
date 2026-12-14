// Baut das Modell: Blender ohne Oberfläche (build_zelle.py), danach Komprimierung (optimize.mjs).
// Startet Blender direkt statt über cmd.exe, damit der Pfad mit Leerzeichen sicher ankommt.
// Anderer Blender-Pfad: Umgebungsvariable BLENDER setzen.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe';
const skript = fileURLToPath(new URL('./build_zelle.py', import.meta.url));
const lauf = spawnSync(BLENDER, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', skript], { stdio: 'inherit' });
if (lauf.error) throw lauf.error;
if (lauf.status !== 0) process.exit(lauf.status ?? 1);
await import('./optimize.mjs');
