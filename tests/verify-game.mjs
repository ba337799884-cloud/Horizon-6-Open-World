import assert from 'node:assert/strict';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const open = '<script type="module">';
const start = html.indexOf(open);
assert.notEqual(start, -1, 'module script exists');
const end = html.indexOf('</script>', start + open.length);
assert.notEqual(end, -1, 'module script closes');
const source = html.slice(start + open.length, end);
const temp = join(tmpdir(), `horizon-check-${process.pid}.mjs`);
try {
  await writeFile(temp, source);
  const syntax = spawnSync(process.execPath, ['--check', temp], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, `JavaScript syntax check failed:\n${syntax.stderr}`);
} finally {
  await unlink(temp).catch(() => {});
}

const required = [
  ['original vehicle physics', 'function stepPhysics(dt)'],
  ['original car builder', 'function buildCar(colorHex, isPlayer = false)'],
  ['original ten-road network', 'const ROAD_DEFS = ['],
  ['road mesh generation', 'function buildRoadMeshes()'],
  ['bridge guardrails', 'BridgeGuardrailBeams'],
  ['procedural terrain textures', 'function buildTerrainSurfaceMaps()'],
  ['high-resolution terrain', 'const TERRAIN_SEG_X = 300, TERRAIN_SEG_Z = 380;'],
  ['alpine boulder detail', 'AlpineBoulderField'],
  ['meadow shrub detail', 'MeadowShrubPatches'],
  ['grass system', 'function buildGrassSystem()'],
  ['M-key map control', "if (k === 'm') setMapMode(!state.mapMode);"],
  ['rotated building collision', 'const lx = dx * cos(cy) - dz * sin(cy);'],
  ['traffic vehicle collision', 'Traffic vehicles have solid contact'],
  ['traffic on all road routes', 'routeIndex < builtRoads.length'],
  ['vehicle damage system', 'function applyCrashDamage(impactSpeed, hitBuilding = false)'],
  ['automatic wreck recovery', 'state.wreckedTimer = 2.4;'],
  ['visual crash effects', 'function updateCrashEffects(dt)'],
  ['additional roadside settlements', 'function buildRoadsideSettlements()'],
  ['graphics quality profiles', 'function applyGraphicsPreset(name)'],
  ['ultra graphics option', 'data-quality="ultra"'],
  ['balanced graphics option', 'data-quality="balanced"'],
  ['performance graphics option', 'data-quality="performance"'],
  ['graphics keyboard shortcut', "if (k === 'g') document.getElementById('btn-graphics').click();"]
];
for (const [label, marker] of required) assert.ok(source.includes(marker), `Missing ${label}`);
assert.equal((source.match(/vertexShader:/g) || []).length, (source.match(/fragmentShader:/g) || []).length,
  'every ShaderMaterial declaration should have both shader stages');
assert.ok(html.includes('id="damage-status"'), 'vehicle health HUD exists');
assert.ok(!source.includes('yaw: b.ry'), 'city collision yaw must not reference an undefined variable');
assert.ok(!source.includes('headLights') && !source.includes('tailLights'), 'car builder must not reference uninitialized light arrays');
assert.equal((html.match(/<html\b/g) || []).length, 1, 'document has one html root');
assert.equal((html.match(/<\/html>/g) || []).length, 1, 'document has one closing html tag');
console.log(`Horizon verification passed: JavaScript parses, document structure is valid, and ${required.length} gameplay/world checks are present.`);
