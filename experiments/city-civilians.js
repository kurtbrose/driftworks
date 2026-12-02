const threeModule = 'three';
const loaderModule = '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
const assetUrl = /** @type {(value:string,base?:string)=>string} */ (window.Driftworks.assetUrl);
// Same skeleton rebinding used by the crew-deck viewer, sharing materials here.
/** @param {any} source */
function cloneRig(source) {
  const copy = source.clone(true), map = new Map();
  /** @param {any} a @param {any} b */
  function pair(a, b) {
    map.set(a, b);
    a.children.forEach((/** @type {any} */ child, /** @type {number} */ i) => pair(child, b.children[i]));
  }
  pair(source, copy);
  source.traverse((/** @type {any} */ node) => {
    if (!node.isSkinnedMesh) return;
    const mesh = map.get(node);
    mesh.skeleton = node.skeleton.clone();
    mesh.skeleton.bones = node.skeleton.bones.map((/** @type {any} */ bone) => map.get(bone));
    mesh.bindMatrix.copy(node.bindMatrix);
  });
  return copy;
}

/** @param {any} parent @param {number} [capacity] */
export async function createCivilians(parent, capacity = 80) {
  const THREE = await import(threeModule);
  const {GLTFLoader} = await import(loaderModule);
  const loader = new GLTFLoader();
  const sources = await Promise.all(Array.from({length: 4}, (_, i) =>
    loader.loadAsync(assetUrl(`../assets/characters/mpfb-city/resident-${i}.glb`, import.meta.url))));
  for (const source of sources) source.scene.traverse((/** @type {any} */ node) => {
    if (!node.isMesh) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      material.transparent = false;
      material.alphaTest = /^CrowdAtlas/.test(material.name) || /hair|long|braid|ponytail|eyelash|eyebrow/i.test(node.name) ? .4 : 0;
      material.depthWrite = true;
    }
  });
  const group = new THREE.Group();
  parent.add(group);
  const people = Array.from({length: capacity}, (_, i) => {
    const source = sources[i % sources.length];
    const model = cloneRig(source.scene);
    const mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(source.animations[0]).play();
    const wrapper = new THREE.Group();
    wrapper.add(model);
    group.add(wrapper);
    model.updateMatrixWorld(true);
    model.traverse((/** @type {any} */ node) => {
      if (!node.isSkinnedMesh) return;
      node.computeBoundingSphere();
      node.boundingSphere.radius += .7;
      node.frustumCulled = true;
    });
    return {wrapper, mixer};
  });
  let count = 0;
  const u = new THREE.Vector3(), f = new THREE.Vector3();
  const right = new THREE.Vector3(), matrix = new THREE.Matrix4();
  return {
    group, people, limit: capacity, enabled: true,
    begin() { count = 0; },
    /** @param {number[]} position @param {number[]} forward @param {number[]} up @param {boolean} moving @param {number} time */
    place(position, forward, up, moving, time) {
      if (!this.enabled || count >= this.limit) return false;
      const person = people[count++];
      if (person.wrapper.parent !== group) group.add(person.wrapper);
      u.fromArray(up).normalize();
      f.fromArray(forward).normalize();
      right.crossVectors(u, f).normalize();
      matrix.makeBasis(right, u, f);
      person.wrapper.position.fromArray(position);
      person.wrapper.quaternion.setFromRotationMatrix(matrix);
      person.mixer.setTime(moving ? time + count * .173 : 0);
      return true;
    },
    /** @param {boolean} visible */
    end(visible) {
      group.visible = visible && this.enabled;
      people.forEach((person, i) => {
        if (i >= count) person.wrapper.removeFromParent();
      });
    },
  };
}
