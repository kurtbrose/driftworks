// Protect offline delivery and the animated source-to-browser export contract.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../assets/characters/mpfb-city');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog.json')));
const provenance = JSON.parse(fs.readFileSync(path.join(root, 'provenance.json')));
assert.equal(provenance.recipes.length, catalog.length);
assert(catalog.length >= 24, 'Keep the expanded city wardrobe');
assert.equal(new Set(catalog.map(record => record.file)).size, catalog.length);
assert.equal(new Set(catalog.map(record => record.seed)).size, catalog.length);
assert(new Set(catalog.map(record => record.outfit)).size >= 12, 'Keep the installed outfit variety');
for (const record of catalog) {
  const bytes = fs.readFileSync(path.join(root, record.file));
  const source = provenance.files.find(file => file.path === record.file);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), source.sha256);
  assert(provenance.recipes.some(recipe => recipe.seed === record.seed && recipe.outfit === record.outfit));
  assert.equal(bytes.readUInt32LE(0), 0x46546c67);
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  assert(doc.skins.length > 0);
  assert(doc.animations.some(animation => animation.channels.length > 0));
  assert.equal(doc.meshes.length, 1, 'The crowd model must remain one joined mesh');
  assert.equal(doc.materials.length, 1, 'The atlas must keep each person to one material');
  assert.equal(doc.images.length, 1);
  assert.equal(doc.skins[0].joints.length, 18, 'Keep the compact walking rig');
  const triangles = doc.meshes[0].primitives.reduce((sum, primitive) =>
    sum + doc.accessors[primitive.indices].count / 3, 0);
  assert(triangles <= 6000, 'Protect the measured crowd geometry budget');
  for (const bone of ['root', 'head', 'upperleg01.L', 'upperleg01.R', 'lowerarm01.L', 'lowerarm01.R']) {
    assert(doc.skins[0].joints.some(joint => doc.nodes[joint].name === bone));
  }
  for (const resource of [...doc.buffers, ...doc.images]) {
    assert(!resource.uri, 'City civilians must load without external resources');
  }
  for (const image of doc.images) {
    const view = doc.bufferViews[image.bufferView];
    const binaryStart = 20 + bytes.readUInt32LE(12) + 8;
    const png = bytes.subarray(binaryStart + view.byteOffset, binaryStart + view.byteOffset + view.byteLength);
    assert.equal(image.mimeType, 'image/png');
    assert(png.readUInt32BE(16) <= 512 && png.readUInt32BE(20) <= 512);
  }
}
console.log(`City civilian exports: ${catalog.length} self-contained 18-bone models, one atlas each, under 6000 triangles`);
