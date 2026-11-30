import * as THREE from './vendor/three/three.module.min.js';

const canvas = document.querySelector('#relay-canvas');
const stage = document.querySelector('.relay-stage');
const fallback = document.querySelector('.relay-fallback');
const toggle = document.querySelector('#motion-toggle');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

class RelayPath extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const angle = t * Math.PI * 2;
    const radius = 1.48 + .59 * Math.cos(3 * angle);
    return target.set(radius * Math.cos(2 * angle), radius * Math.sin(2 * angle),
      .59 * Math.sin(3 * angle));
  }
}

// Sweep a chamfered rectangular section around a closed spatial curve.
function ribbonGeometry() {
  const path = new RelayPath();
  const steps = 240;
  const frames = path.computeFrenetFrames(steps, true);
  const profile = [
    [-.30, -.095], [-.23, -.145], [.23, -.145], [.30, -.095],
    [.30, .095], [.23, .145], [-.23, .145], [-.30, .095]
  ];
  const positions = [];
  const indices = [[], []];
  const count = profile.length;
  for (let i = 0; i <= steps; i++) {
    const center = path.getPointAt(i / steps);
    for (const [x, y] of profile) {
      const point = center.clone().addScaledVector(frames.normals[i], x)
        .addScaledVector(frames.binormals[i], y);
      positions.push(point.x, point.y, point.z);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < count; j++) {
      const a = i * count + j;
      const b = i * count + (j + 1) % count;
      const c = b + count;
      const d = a + count;
      indices[j === 3 ? 1 : 0].push(a, b, d, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices.flat());
  geometry.addGroup(0, indices[0].length, 0);
  geometry.addGroup(indices[0].length, indices[1].length, 1);
  geometry.computeVertexNormals();
  // Smooth the duplicated seam on the closed ribbon.
  const normal = geometry.getAttribute('normal');
  for (let j = 0; j < count; j++) {
    const first = new THREE.Vector3().fromBufferAttribute(normal, j);
    const last = new THREE.Vector3().fromBufferAttribute(normal, steps * count + j);
    first.add(last).normalize();
    normal.setXYZ(j, first.x, first.y, first.z);
    normal.setXYZ(steps * count + j, first.x, first.y, first.z);
  }
  return geometry;
}

function studioEnvironment(renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x343831);
  const panels = [
    { position: [-4, 4, 4], size: [3, 8], color: 0xffffff, power: 3.7 },
    { position: [5, 2, 2], size: [2, 6], color: 0xe1efd4, power: 2.4 },
    { position: [0, 5, -3], size: [7, 3], color: 0xf4f0df, power: 3.5 },
    { position: [0, -4, 1], size: [7, 3], color: 0x9cb292, power: .55 },
    { position: [-4, 0, -4], size: [2, 5], color: 0xf2f3e9, power: 1.5 }
  ];
  for (const { position, size, color, power } of panels) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power),
        side: THREE.DoubleSide, toneMapped: false }));
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(studio, .04, .1, 30);
  generator.dispose();
  studio.traverse(object => {
    if (object.isMesh) {
      object.geometry.dispose();
      object.material.dispose();
    }
  });
  return target;
}

function mount() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true,
    powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const environment = studioEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.15;
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 50);
  camera.position.set(0, 0, 9.2);
  const sculpture = new THREE.Group();
  scene.add(sculpture);
  const titanium = new THREE.MeshStandardMaterial({
    color: 0xd6d9d2, metalness: .93, roughness: .22, side: THREE.DoubleSide
  });
  const enamel = new THREE.MeshStandardMaterial({
    color: 0xa4c87e, metalness: .56, roughness: .30, side: THREE.DoubleSide
  });
  sculpture.add(new THREE.Mesh(ribbonGeometry(), [titanium, enamel]));
  const key = new THREE.DirectionalLight(0xfaf6e8, 2.3);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc7edb3, 1.6);
  rim.position.set(4, -2, -4);
  scene.add(rim);

  let visible = true;
  let paused = motion.matches;
  let frame = 0;
  let previous = 0;
  let angle = -.25;
  let pointerX = 0;
  let pointerY = 0;
  let scrollProgress = 0;
  let lost = false;

  function draw() {
    renderer.render(scene, camera);
  }

  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height || lost) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width < 550 ? 1.25 : 1.6));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = camera.aspect < 1 ? 10.3 / camera.aspect : 9.2;
    camera.updateProjectionMatrix();
    draw();
  }

  function requestFrame() {
    if (!frame && !paused && visible && !document.hidden && !lost) {
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    frame = 0;
    if (paused || !visible || document.hidden || lost) {
      previous = 0;
      return;
    }
    const elapsed = previous ? Math.min((now - previous) / 1000, .05) : 0;
    previous = now;
    angle += elapsed * .19;
    sculpture.rotation.y += (angle + pointerX * .20 + scrollProgress * .48 - sculpture.rotation.y) * .09;
    sculpture.rotation.x += (.43 + pointerY * .18 - scrollProgress * .15 - sculpture.rotation.x) * .09;
    sculpture.rotation.z = -.24;
    draw();
    requestFrame();
  }

  function updateMotion() {
    toggle.textContent = paused ? 'Play motion' : 'Pause motion';
    toggle.setAttribute('aria-pressed', String(paused));
    if (paused) {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      draw();
    } else requestFrame();
  }

  sculpture.rotation.set(.43, angle, -.24);
  canvas.hidden = false;
  resize();
  fallback.hidden = true;
  toggle.hidden = false;
  stage.dataset.renderer = 'webgl';
  updateMotion();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) previous = 0;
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
  window.addEventListener('scroll', () => {
    scrollProgress = Math.min(1, Math.max(0, window.scrollY / Math.max(stage.clientHeight, 1)));
  }, { passive: true });
  toggle.addEventListener('click', () => { paused = !paused; updateMotion(); });
  motion.addEventListener('change', event => { paused = event.matches; updateMotion(); });
  document.addEventListener('visibilitychange', () => {
    previous = 0;
    requestFrame();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    canvas.hidden = toggle.hidden = true;
    fallback.hidden = false;
    stage.dataset.renderer = 'fallback';
  });
}

if (canvas && stage && fallback && toggle) {
  try {
    mount();
  } catch {
    canvas.hidden = toggle.hidden = true;
    fallback.hidden = false;
    stage.dataset.renderer = 'fallback';
  }
}
