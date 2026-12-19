// Shared interactive 3D viewer for physics.html and materials.html.
// It loads the same concept GLB as the main stand, but keeps the controls
// deliberately small: rotate, x-ray and focus on the parts named in the text.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const host = document.querySelector('[data-model-viewer]');

if (host) {
  const stage = host.querySelector('[data-model-stage]');
  const canvas = host.querySelector('[data-model-canvas]');
  const status = host.querySelector('[data-model-status]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    spin: !reducedMotion,
    xray: false,
    focus: host.dataset.modelMode === 'physics' ? 'all' : 'all',
  };

  const text = (message, error = false) => {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('error', error);
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    host.classList.add('mv--failed');
    text('3D недоступно: WebGL не запустился. Текст ниже работает без него.', true);
    console.warn(error);
  }

  if (renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.86;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
    const home = new THREE.Vector3(3.70, 0.85, 4.98);
    const homeTarget = new THREE.Vector3(0, -0.16, 0);
    camera.position.copy(home);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(homeTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.autoRotate = state.spin;
    controls.autoRotateSpeed = 0.35;
    controls.minDistance = 2.15;
    controls.maxDistance = 10.5;
    controls.update();

    scene.add(new THREE.HemisphereLight(0xa2d4e5, 0x071017, 0.28));
    const keyLight = new THREE.DirectionalLight(0xe2f0ff, 1.08);
    keyLight.position.set(-4, 3.2, 3.2);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x4fb4c7, 0.62);
    rimLight.position.set(4, 1.2, -3.5);
    scene.add(rimLight);
    const hotLight = new THREE.PointLight(0xff7a36, 0.62, 3.2, 2);
    hotLight.position.set(0, -1.14, 0.1);
    scene.add(hotLight);
    const coreLight = new THREE.PointLight(0x2ac6dd, 0.42, 1.6, 2);
    coreLight.position.set(0, 0.25, 0.15);
    scene.add(coreLight);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.45;
    pmrem.dispose();

    // Decorative star field: scene dressing, not a measured point cloud.
    const starGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(420 * 3);
    for (let i = 0; i < starPositions.length; i += 3) {
      const radius = 22 + Math.random() * 31;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(1 - Math.random() * 2);
      starPositions[i] = radius * Math.sin(phi) * Math.cos(theta);
      starPositions[i + 1] = radius * Math.cos(phi);
      starPositions[i + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
      color: 0x6eaec0, size: 0.05, sizeAttenuation: true, transparent: true,
      opacity: 0.58, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    scene.add(stars);

    const grid = new THREE.PolarGridHelper(1.58, 12, 4, 112, 0x267a90, 0x123b49);
    grid.position.y = -1.317;
    const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMaterials.forEach((m) => { m.transparent = true; m.opacity = 0.36; m.depthWrite = false; });
    scene.add(grid);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.42, 0.84);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const resize = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio, 2);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
      bloom.resolution.set(width, height);
    };
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
    else window.addEventListener('resize', resize);

    const anchors = {
      core: new THREE.Vector3(0.10, 0.24, 0.17),
      drums: new THREE.Vector3(-0.29, 0.66, 0.11),
      pump: new THREE.Vector3(-0.585, 0.35, 0.265),
      nozzle: new THREE.Vector3(0.37, -1.04, 0.14),
    };
    const labels = Array.from(host.querySelectorAll('[data-model-anchor]')).map((el) => ({
      el,
      point: anchors[el.dataset.modelAnchor],
    }));

    const entries = [];
    let model = null;

    const FOCUS = {
      fuel: (obj, mat) => /^(fuel_|core_)/.test(obj.name) || mat.name === 'rd0410_fuel' || mat.name === 'rd0410_fuel_tip',
      reflector: (obj, mat) => mat.name === 'rd0410_beryllium' || obj.name.startsWith('control_drum'),
      drums: (obj) => obj.name.startsWith('control_drum'),
      nozzle: (obj) => obj.name.startsWith('nozzle_') || obj.name.startsWith('chamber_'),
      pump: (obj) => /^(turbopump_|pump_|feed_|return_loop|coolant_coil|top_feed_pipe)/.test(obj.name),
      vessel: (obj) => /^(reactor_vessel|vessel_|upper_shield|top_collar|top_instrument|flange_)/.test(obj.name),
    };

    const isFocused = (entry) => {
      if (state.focus === 'all') return true;
      const test = FOCUS[state.focus];
      return test ? test(entry.obj, entry.mat) : true;
    };

    const applyLook = () => {
      for (const entry of entries) {
        const { mat, base } = entry;
        const focused = isFocused(entry);
        const xrayDimmed = state.xray
          && mat.name !== 'rd0410_fuel'
          && mat.name !== 'rd0410_fuel_tip'
          && mat.name !== 'rd0410_accent';
        const focusedOut = state.focus !== 'all' && !focused;
        const dim = xrayDimmed || focusedOut;
        mat.transparent = dim ? true : base.transparent;
        mat.opacity = dim ? (focusedOut ? 0.07 : 0.14) : base.opacity;
        mat.depthWrite = dim ? false : base.depthWrite;
        if (state.focus !== 'all' && focused) {
          mat.emissive.copy(base.emissive).lerp(new THREE.Color(0x2cb6d0), 0.62);
          mat.emissiveIntensity = Math.max(base.emissiveIntensity, 0.62);
        } else {
          mat.emissive.copy(base.emissive);
          mat.emissiveIntensity = base.emissiveIntensity;
        }
        mat.needsUpdate = true;
      }
    };

    const setupMaterials = (root) => {
      root.traverse((object) => {
        if (!object.isMesh) return;
        const source = Array.isArray(object.material) ? object.material : [object.material];
        const clones = source.map((material) => {
          const clone = material.clone();
          if (clone.name === 'rd0410_fuel') {
            clone.emissive.setHex(0x07596a);
            clone.emissiveIntensity = 0.46;
            clone.metalness = 0.34;
            clone.roughness = 0.33;
          } else if (clone.name === 'rd0410_fuel_tip') {
            clone.emissive.setHex(0xff5b18);
            clone.emissiveIntensity = 1.45;
            clone.metalness = 0.18;
            clone.roughness = 0.3;
          } else if (clone.name === 'rd0410_accent') {
            clone.emissive.setHex(0x17c6e0);
            clone.emissiveIntensity = 1.25;
          } else if (clone.name === 'rd0410_copper') {
            clone.emissive.setHex(0x4f1a00);
            clone.emissiveIntensity = 0.18;
          }
          return clone;
        });
        object.material = Array.isArray(object.material) ? clones : clones[0];
        clones.forEach((mat) => {
          entries.push({
            obj: object,
            mat,
            base: {
              transparent: mat.transparent,
              opacity: mat.opacity,
              depthWrite: mat.depthWrite,
              emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0),
              emissiveIntensity: mat.emissiveIntensity ?? 1,
            },
          });
        });
      });
    };

    let spinButton = host.querySelector('[data-model-toggle="spin"]');
    const syncButtons = () => {
      if (spinButton) spinButton.setAttribute('aria-pressed', String(state.spin));
      host.querySelectorAll('[data-model-toggle="xray"]').forEach((button) =>
        button.setAttribute('aria-pressed', String(state.xray)));
      host.querySelectorAll('[data-model-focus]').forEach((button) =>
        button.setAttribute('aria-pressed', String(button.dataset.modelFocus === state.focus)));
    };

    host.querySelectorAll('[data-model-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        const which = button.dataset.modelToggle;
        if (which === 'spin') {
          state.spin = !state.spin;
          controls.autoRotate = state.spin;
        } else if (which === 'xray') {
          state.xray = !state.xray;
        }
        if (which === 'xray' && entries.length) applyLook();
        syncButtons();
      });
    });

    host.querySelectorAll('[data-model-focus]').forEach((button) => {
      button.addEventListener('click', () => {
        const wanted = button.dataset.modelFocus;
        state.focus = state.focus === wanted ? 'all' : wanted;
        if (entries.length) applyLook();
        syncButtons();
      });
    });

    const resetButton = host.querySelector('[data-model-action="reset"]');
    if (resetButton) {
      resetButton.addEventListener('click', () => {
        camera.position.copy(home);
        controls.target.copy(homeTarget);
        controls.update();
        state.focus = 'all';
        state.xray = false;
        state.spin = !reducedMotion;
        controls.autoRotate = state.spin;
        if (entries.length) applyLook();
        syncButtons();
      });
    }
    syncButtons();

    new GLTFLoader().load(
      './rd0410-video-concept.glb',
      (gltf) => {
        model = gltf.scene;
        scene.add(model);
        setupMaterials(model);
        applyLook();
        text('макет загружен · 146 узлов · 109 400 граней');
        document.documentElement.dataset.modelReady = '1';
      },
      undefined,
      (error) => {
        host.classList.add('mv--failed');
        text('Не удалось загрузить GLB — текст разбора ниже.', true);
        console.error(error);
      },
    );

    const clock = new THREE.Clock();
    const scratch = new THREE.Vector3();
    const placeLabels = () => {
      if (!labels.length) return;
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      for (const label of labels) {
        if (!label.point) continue;
        scratch.copy(label.point).project(camera);
        const x = (scratch.x * 0.5 + 0.5) * width;
        const y = (-scratch.y * 0.5 + 0.5) * height;
        const on = scratch.z < 1 && x > 24 && x < width - 24 && y > 18 && y < height - 18;
        label.el.classList.toggle('on', on);
        if (on) {
          label.el.style.left = `${x.toFixed(1)}px`;
          label.el.style.top = `${y.toFixed(1)}px`;
        }
      }
    };

    const animate = () => {
      requestAnimationFrame(animate);
      const time = clock.getElapsedTime();
      controls.update();
      stars.rotation.y = time * 0.003;
      placeLabels();
      composer.render();
    };
    animate();
  }
}
