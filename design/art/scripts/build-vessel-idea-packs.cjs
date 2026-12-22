#!/usr/bin/env node
// Run with sharp available: node design/art/scripts/build-vessel-idea-packs.cjs <new-output-directory>
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '../../..');
const manifest = require('../manifest.json');
const ids = [
  'mango-ice', 'diabolo', 'blue-magpie',
  'egg-waffle', 'bird-cage', 'junk-boat',
  'almond-cookie', 'sardine-can', 'street-lamp',
  'kopi-bag', 'beaded-slipper', 'bumboat',
  'taiyaki', 'onigiri', 'ramune', 'furin', 'kiriko', 'yatai',
  'gimbap', 'tteokbokki', 'onggi', 'bokjumeoni', 'gat', 'najeon-box',
  'beijing-yogurt', 'copper-hotpot', 'cricket-gourd',
];
const maxBytes = 4 * 1024 * 1024;
const numericIdleFields = ['amount', 'deg', 'base', 'range', 'readyBase', 'readyRange', 'flicker', 'turns'];
const keyframeFields = ['at', 'x', 'y', 'rotate', 'scaleX', 'scaleY', 'scale', 'opacity'];

function between(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function isCanvasPoint(point) {
  return point && between(point.x, 0, 1024) && between(point.y, 0, 1024);
}

function validateIdle(terms = []) {
  assert(Array.isArray(terms) && terms.length <= 24, 'Invalid idle terms');
  for (const term of terms) {
    assert(['sway', 'bob', 'float', 'breathe', 'peek', 'spin', 'tick', 'drift', 'glow'].includes(term.type), 'Invalid idle type');
    for (const field of numericIdleFields) {
      if (field in term) assert(Number.isFinite(term[field]), 'Invalid idle value');
    }
    if (['bob', 'float', 'breathe', 'drift'].includes(term.type)) assert('amount' in term, 'Missing idle amount');
    if (['sway', 'peek', 'tick'].includes(term.type)) assert('deg' in term, 'Missing idle angle');
    if (term.type === 'glow') assert('base' in term && 'range' in term, 'Missing glow parameters');
    if ('pivot' in term || term.type === 'peek') assert(isCanvasPoint(term.pivot), 'Invalid idle pivot');
  }
}

function validateMotion(motion) {
  assert(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K'].includes(motion.opening), 'Invalid opening');
  assert(Number.isInteger(motion.idleMs) && between(motion.idleMs, 1000, 30000), 'Invalid idle duration');
  assert(Number.isInteger(motion.baseY) && between(motion.baseY, 0, 1024), 'Invalid baseline');
  assert(isCanvasPoint(motion.mouth) && Number.isInteger(motion.mouth.x) && Number.isInteger(motion.mouth.y), 'Invalid mouth');
  if (motion.sparkle) assert(isCanvasPoint(motion.sparkle), 'Invalid sparkle');
  validateIdle(motion.idle);
  assert(between(motion.layers.length, 2, 24), 'Invalid number of layers');
  const layerNames = new Set();
  for (const layer of motion.layers) {
    assert(/^[a-z][a-z0-9-]{0,40}$/.test(layer.name) && !layerNames.has(layer.name), 'Invalid or duplicate layer name');
    layerNames.add(layer.name);
    assert(['static', 'hinge', 'lift', 'fade', 'slide', 'twist', 'split', 'door', 'pop'].includes(layer.role), 'Invalid layer role');
    if (layer.pivot) assert(isCanvasPoint(layer.pivot), 'Invalid layer pivot');
    validateIdle(layer.idle);
    if (layer.role !== 'static') assert(Array.isArray(layer.open) && between(layer.open.length, 1, 32), 'Invalid number of opening keyframes');
    for (const keyframe of layer.open ?? []) {
      assert(between(keyframe.at, 0, 1), 'Invalid keyframe time');
      for (const [key, value] of Object.entries(keyframe)) {
        assert(keyframeFields.includes(key) && Number.isFinite(value), 'Invalid keyframe value');
      }
    }
  }
}

function removeNulls(key, value) {
  if (Array.isArray(value)) return value.filter(item => item !== null);
  return value === null ? undefined : value;
}

function approvedExport(master) {
  const entry = manifest.find(item => item.path === 'design/art/vessels/' + master);
  assert(entry?.web_export?.startsWith('public/art/vessels/') && entry.web_export.endsWith('.webp'), 'Missing approved WebP for ' + master);
  return path.join(root, entry.web_export);
}

async function buildCrack(assembled, size) {
  // Same silhouette mask, glass boost and encoding as build-crack-overlays.cjs.
  const crack = await sharp(path.join(root, 'design/art/game/crack-overlay.png'))
    .resize(size, size).ensureAlpha().raw().toBuffer();
  const alpha = await sharp(assembled).ensureAlpha().extractChannel('alpha').raw().toBuffer();
  for (let i = 0; i < alpha.length; i++) {
    crack[i * 4 + 3] = Math.round(crack[i * 4 + 3] * Math.min(1, 3 * alpha[i] / 255));
  }
  return sharp(crack, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 82, alphaQuality: 90 }).toBuffer();
}

async function buildPack(id, output) {
  const entry = manifest.find(item => item.vessel?.id === id);
  assert(entry, 'Missing vessel motion');
  const { id: manifestId, glint, layers, ...rest } = entry.vessel;
  const motion = {
    ...rest,
    layers: layers.map(({ file, ...layer }) => layer),
    ...(glint && { glint: 'glint.webp' }),
  };
  const motionText = JSON.stringify(motion, removeNulls, 2) + '\n';
  assert(motionText.length <= 65536, 'Motion JSON is too large');
  validateMotion(JSON.parse(motionText));

  const approved = [
    ['assembled.webp', approvedExport(path.basename(entry.path))],
    ...layers.map(layer => ['layer-' + layer.name + '.webp', approvedExport(layer.file)]),
    ...(glint ? [['glint.webp', approvedExport(glint)]] : []),
  ];
  const assembled = await fs.readFile(approved[0][1]);
  const { width: size } = await sharp(assembled).metadata();
  assert([512, 1024].includes(size), 'Invalid assembled canvas size');

  const directory = path.join(output, id);
  await fs.mkdir(directory);
  for (const [name, source] of approved) {
    await fs.copyFile(source, path.join(directory, name));
    assert((await fs.readFile(path.join(directory, name))).equals(await fs.readFile(source)), 'Copy differs from ' + source);
  }

  await fs.writeFile(path.join(directory, 'motion.json'), motionText);
  await fs.writeFile(path.join(directory, 'crack.webp'), await buildCrack(assembled, size));
  const previews = [40, 120];
  for (const pixels of previews) {
    await sharp(assembled).resize(pixels, pixels).webp({ quality: 85 })
      .toFile(path.join(directory, 'preview-' + pixels + '.webp'));
  }

  const images = new Map([
    ...approved.map(([name]) => [name, size]),
    ['crack.webp', size],
    ...previews.map(pixels => ['preview-' + pixels + '.webp', pixels]),
  ]);
  assert.deepEqual((await fs.readdir(directory)).sort(), [...images.keys(), 'motion.json'].sort(), 'Unexpected pack contents');
  for (const [name, expectedSize] of images) {
    const data = await fs.readFile(path.join(directory, name));
    assert(between(data.length, 1, maxBytes), name + ' exceeds the upload size limit');
    const image = sharp(data);
    const { format, width, height } = await image.metadata();
    assert(format === 'webp' && width === expectedSize && height === expectedSize, name + ' has an invalid format or canvas');
    const { channels } = await image.stats();
    assert(channels.at(-1).max > 0, name + ' is blank');
  }
  console.log(id + ' · ' + size + ' px · ' + layers.length + ' layers');
}

async function main() {
  assert(process.argv.length === 3, 'Usage: node build-vessel-idea-packs.cjs <new-output-directory>');
  const output = path.resolve(process.argv[2]);
  await fs.mkdir(output);
  for (const id of ids) {
    try {
      await buildPack(id, output);
    } catch (error) {
      throw new Error(id + ': ' + error.message, { cause: error });
    }
  }
  console.log('Validated all ' + ids.length + ' packs.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
