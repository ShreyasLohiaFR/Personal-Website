import * as THREE from './vendor/three/three.module.min.js';

const canvas = document.querySelector('#atlas-canvas');
const stage = document.querySelector('.board-stage');
const fallback = document.querySelector('.board-fallback');
const toggle = document.querySelector('#motion-toggle');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function roundedBlock(width, height, depth, radius = .08) {
  const r = Math.min(radius, width / 4, depth / 4, height / 3);
  const x = width / 2 - r, y = depth / 2 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  shape.lineTo(-x, y);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r,
    bevelSegments: 3, curveSegments: 4, steps: 1
  });
  geometry.translate(0, 0, -(height - 2 * r) / 2);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function makeEnvironment(renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x929996);
  const panels = [
    { pos: [-5, 6, 3], size: [6, 6], color: 0xffffff, intensity: 3 },
    { pos: [5, 4, -2], size: [3, 7], color: 0xc5d9ff, intensity: 1.9 },
    { pos: [0, 5, -5], size: [7, 3], color: 0xfff8e8, intensity: 2.5 },
    { pos: [0, -4, 0], size: [8, 8], color: 0x626b68, intensity: .7 }
  ];
  for (const {pos, size, color, intensity} of panels) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        side: THREE.DoubleSide, toneMapped: false
      }));
    panel.position.set(...pos);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(studio, .04, .1, 40);
  generator.dispose();
  studio.traverse(object => {
    if (object.isMesh) {
      object.geometry.dispose();
      object.material.dispose();
    }
  });
  return target;
}

function buildModel() {
  const model = new THREE.Group();
  const materials = {
    ceramic: new THREE.MeshStandardMaterial({color: 0xd9dcd3, metalness: .12, roughness: .64}),
    nickel: new THREE.MeshStandardMaterial({color: 0xabb5b6, metalness: .75, roughness: .29}),
    graphite: new THREE.MeshStandardMaterial({color: 0x303a3e, metalness: .35, roughness: .46}),
    dark: new THREE.MeshStandardMaterial({color: 0x161e22, metalness: .36, roughness: .5}),
    cobalt: new THREE.MeshStandardMaterial({color: 0x2f55ef, metalness: .34, roughness: .28}),
    trace: new THREE.MeshStandardMaterial({color: 0x4b6ce9, metalness: .35, roughness: .45}),
    signal: new THREE.MeshBasicMaterial({color: 0x3056ff})
  };

  function block(x, y, z, w, h, d, material, radius) {
    const mesh = new THREE.Mesh(roundedBlock(w, h, d, radius), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    model.add(mesh);
    return mesh;
  }

  // A ceramic substrate carries four connected modules. All geometry is procedural.
  block(0, -.17, 0, 6.8, .34, 5.6, materials.graphite, .12);
  block(0, .055, 0, 6.7, .13, 5.5, materials.ceramic, .065);
  const input = [-2.25, -.9];
  const queue = [0, -.9];
  const workers = [[1.95, -1.65], [1.95, 1.15]];
  const output = [-.65, 1.5];
  const trackY = .145;

  function trace(points) {
    const vectors = points.map(([x, z]) => new THREE.Vector3(x, trackY, z));
    for (let i = 1; i < vectors.length; i++) {
      const a = vectors[i - 1], b = vectors[i];
      const segment = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, a.distanceTo(b), 10), materials.trace);
      segment.position.copy(a).lerp(b, .5);
      segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      model.add(segment);
    }
    for (const point of vectors) {
      const contact = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .025, 16), materials.trace);
      contact.position.copy(point);
      model.add(contact);
    }
    const path = new THREE.CurvePath();
    for (let i = 1; i < vectors.length; i++) path.add(new THREE.LineCurve3(vectors[i - 1], vectors[i]));
    return path;
  }

  // Deliberately orthogonal routing, with all paths aligned to the substrate.
  const paths = [
    trace([input, queue]),
    trace([queue, [.93, -.9], [.93, -1.65], workers[0]]),
    trace([queue, [.93, -.9], [.93, 1.15], workers[1]]),
    trace([workers[0], [2.9, -1.65], [2.9, 2.23], [-.65, 2.23], output]),
    trace([workers[1], [1.95, 2.23], [-.65, 2.23], output])
  ];

  // Intake module.
  block(input[0], .28, input[1], 1.12, .24, 1.23, materials.nickel);
  block(input[0], .47, input[1], 1.00, .19, 1.10, materials.graphite);
  for (let i = 0; i < 3; i++) {
    block(input[0] - .28 + i * .28, .59, input[1], .11, .06, .63, materials.nickel, .02);
  }
  // Central queue: layered metal housing and cobalt inlay.
  block(queue[0], .29, queue[1], 1.64, .29, 1.67, materials.nickel);
  block(queue[0], .50, queue[1], 1.51, .14, 1.54, materials.graphite);
  block(queue[0], .67, queue[1], 1.46, .20, 1.48, materials.nickel);
  block(queue[0], .82, queue[1], 1.36, .10, 1.38, materials.cobalt);
  for (let x = -1; x <= 1; x++) {
    for (let z = -1; z <= 1; z++) {
      block(x * .29, .91, queue[1] + z * .29, .18, .10, .18, materials.nickel, .024);
    }
  }
  // Two workers, each with a heat sink and a small status strip.
  for (const [x, z] of workers) {
    block(x, .27, z, 1.17, .23, 1.04, materials.nickel);
    block(x, .45, z, 1.07, .14, .94, materials.dark);
    block(x, .63, z, 1.05, .22, .92, materials.graphite);
    for (let i = 0; i < 6; i++) {
      block(x - .40 + i * .16, .83, z, .075, .19, .85, materials.nickel, .016);
    }
    block(x, .49, z + .49, .60, .045, .035, materials.cobalt, .01);
  }
  // Result store and visible contacts.
  block(output[0], .27, output[1], 1.52, .23, 1.15, materials.nickel);
  block(output[0], .45, output[1], 1.41, .14, 1.04, materials.dark);
  for (let i = 0; i < 5; i++) {
    block(output[0] - .48 + i * .24, .59, output[1], .18, .15, .72, materials.nickel, .025);
  }
  for (const x of [-3.05, 3.05]) {
    for (const z of [-2.42, 2.42]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .045, 20), materials.nickel);
      screw.position.set(x, .15, z);
      model.add(screw);
      block(x, .18, z, .12, .015, .017, materials.dark, .005);
    }
  }
  const packets = paths.map((path, index) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(.065, 14, 10), materials.signal);
    model.add(mesh);
    return {mesh, path, phase: index * .23};
  });

  return {model, packets};
}

function mount() {
  const renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: true, powerPreference: 'low-power'});
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // The geometry and lighting are static; moving packets do not cast shadows.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  const environment = makeEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = .85;
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 60);
  const {model, packets} = buildModel();
  scene.add(model);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x788486, 1.7));
  const key = new THREE.DirectionalLight(0xfff9e8, 2.9);
  key.position.set(-6, 11, 7);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 30});
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = .025;
  key.shadow.bias = -.0002;
  scene.add(key);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(35, 35),
    new THREE.ShadowMaterial({color: 0x303747, opacity: .22}));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.36;
  floor.receiveShadow = true;
  scene.add(floor);

  let paused = motion.matches, visible = true, lost = false;
  let frame = 0, last = 0, elapsed = 0;
  let pointerX = 0, pointerY = 0, orbitX = 0, orbitY = 0;

  function draw() {
    camera.position.set(8.8 + orbitX, 8.9 + orbitY, 9.6 - orbitX);
    camera.lookAt(0, .05, 0);
    for (const {mesh, path, phase} of packets) {
      const point = path.getPointAt((elapsed * .22 + phase) % 1);
      mesh.position.copy(point);
      mesh.position.y += .055;
    }
    renderer.render(scene, camera);
  }

  function resize() {
    const {width, height} = stage.getBoundingClientRect();
    if (!width || !height || lost) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width < 600 ? 1.3 : 1.6));
    renderer.setSize(width, height, false);
    const aspect = width / height;
    const half = Math.max(3.8, 4.85 / aspect);
    Object.assign(camera, {left: -half * aspect, right: half * aspect, top: half, bottom: -half});
    camera.updateProjectionMatrix();
    draw();
  }

  function requestFrame() {
    if (!frame && !paused && visible && !document.hidden && !lost) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    if (paused || !visible || document.hidden || lost) { last = 0; return; }
    elapsed += last ? Math.min((now - last) / 1000, .05) : 0;
    last = now;
    orbitX += (pointerX * 1.2 - orbitX) * .09;
    orbitY += (pointerY * .65 - orbitY) * .09;
    draw();
    requestFrame();
  }

  function updateMotion() {
    toggle.textContent = paused ? 'Play motion' : 'Pause motion';
    toggle.setAttribute('aria-pressed', String(paused));
    if (paused) {
      cancelAnimationFrame(frame);
      frame = last = 0;
      orbitX = orbitY = 0;
      if (!lost) draw();
    } else requestFrame();
  }

  canvas.hidden = false;
  resize();
  fallback.setAttribute('hidden', '');
  toggle.hidden = false;
  stage.dataset.renderer = 'webgl';
  updateMotion();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) last = 0;
      requestFrame();
    }).observe(stage);
  }
  stage.addEventListener('pointermove', event => {
    if (paused || event.pointerType === 'touch') return;
    const bounds = stage.getBoundingClientRect();
    pointerX = (event.clientX - bounds.left) / bounds.width - .5;
    pointerY = (event.clientY - bounds.top) / bounds.height - .5;
  });
  stage.addEventListener('pointerleave', () => { pointerX = pointerY = 0; });
  toggle.addEventListener('click', () => { paused = !paused; updateMotion(); });
  motion.addEventListener('change', event => { paused = event.matches; updateMotion(); });
  document.addEventListener('visibilitychange', () => { last = 0; requestFrame(); });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    canvas.hidden = toggle.hidden = true;
    fallback.removeAttribute('hidden');
    stage.dataset.renderer = 'fallback';
  });
}

if (canvas && stage && fallback && toggle) {
  try {
    mount();
  } catch (error) {
    console.warn('3D model unavailable; using the static illustration.', error);
    canvas.hidden = toggle.hidden = true;
    fallback.removeAttribute('hidden');
    stage.dataset.renderer = 'fallback';
  }
}
