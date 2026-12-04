import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { feature as topoFeature } from 'topojson-client';
import { geoEquirectangular, geoPath, geoGraticule } from 'd3-geo';
import worldTopo from 'world-atlas/countries-110m.json';
import { latLonToXYZ } from './geo.js';

const TEX_W = 4096;
const TEX_H = 2048;

const PALETTE = {
  oceanTop: '#0a1a2e',
  oceanBottom: '#081426',
  land: '#2c4f6b',
  landEdge: 'rgba(148, 214, 255, 0.30)',
  border: 'rgba(160, 205, 240, 0.22)',
  graticule: 'rgba(140, 195, 245, 0.10)',
  equator: 'rgba(150, 205, 250, 0.20)',
};

const PROJECTION = geoEquirectangular()
  .translate([TEX_W / 2, TEX_H / 2])
  .scale(TEX_W / (2 * Math.PI));

function buildEarthTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d');
  const path = geoPath(PROJECTION, ctx);

  // океан
  const g = ctx.createLinearGradient(0, 0, 0, TEX_H);
  g.addColorStop(0, PALETTE.oceanTop);
  g.addColorStop(0.5, '#0c2038');
  g.addColorStop(1, PALETTE.oceanBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  // сетка координат
  ctx.strokeStyle = PALETTE.graticule;
  ctx.lineWidth = 2;
  ctx.beginPath();
  path(geoGraticule().step([30, 30])());
  ctx.stroke();

  // экватор чуть заметнее
  ctx.strokeStyle = PALETTE.equator;
  ctx.beginPath();
  ctx.moveTo(0, TEX_H / 2);
  ctx.lineTo(TEX_W, TEX_H / 2);
  ctx.stroke();

  const countries = topoFeature(worldTopo, worldTopo.objects.countries);
  const features = countries.features;

  // суша и береговая линия
  ctx.fillStyle = PALETTE.land;
  ctx.strokeStyle = PALETTE.landEdge;
  ctx.lineWidth = 2.2;
  for (const f of features) {
    if (!f.geometry) continue;
    ctx.beginPath();
    path(f);
    ctx.fill('evenodd');
    ctx.stroke();
  }

  // границы стран
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.4;
  for (const f of features) {
    if (!f.geometry) continue;
    ctx.beginPath();
    path(f);
    ctx.stroke();
  }

  return canvas;
}

const EARTH_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EARTH_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform vec3 uSunDir;
  uniform vec3 uAtmColor;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  const float D2R = 0.017453292519943295;

  void main() {
    vec3 base = texture2D(uMap, vUv).rgb;
    vec3 n = normalize(vNormalW);
    float s = dot(n, normalize(uSunDir));
    float elev = asin(clamp(s, -1.0, 1.0)) / D2R; // высота солнца, градусы

    float dayF = smoothstep(-6.0, 0.5, elev);
    vec3 dayCol = base * (0.74 + 0.5 * clamp(s, 0.0, 1.0));
    vec3 nightCol = base * 0.20 + vec3(0.010, 0.020, 0.042);
    vec3 col = mix(nightCol, dayCol, dayF);

    // тёплая полоса гражданских сумерек: от 0° до -6°
    float tw = smoothstep(-6.2, -1.0, elev) * (1.0 - smoothstep(0.5, 5.0, elev));
    col += vec3(0.36, 0.15, 0.035) * tw * 0.85;

    // атмосферный лимб
    vec3 vd = normalize(cameraPosition - vPosW);
    float rim = pow(1.0 - max(dot(n, vd), 0.0), 3.2);
    col += uAtmColor * rim * (0.30 + 0.70 * clamp(s * 1.6, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

function makeGlowTexture(inner, outer) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.35, outer);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function createGlobe({ container, onPick, initialFocus }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);
  renderer.domElement.classList.add('globe-canvas');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, container.clientWidth / container.clientHeight, 0.05, 200);
  camera.position.set(0, 0, 4.6);

  // Приподнимаем сцену: низ глобуса не должен прятаться за панелью времени
  function applyViewOffset() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    if (h > 430) {
      camera.setViewOffset(w, h, 0, Math.round(h * 0.057), w, h);
    } else {
      camera.clearViewOffset();
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  applyViewOffset();

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.5;
  controls.zoomSpeed = 0.75;
  controls.minDistance = 1.22;
  controls.maxDistance = 5.2;

  // звёзды
  {
    const count = 1400;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(9 + Math.random() * 8);
      pos[i * 3] = v.x;
      pos[i * 3 + 1] = v.y;
      pos[i * 3 + 2] = v.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xa8c8ee, size: 0.055, transparent: true, opacity: 0.75, depthWrite: false })
    );
    scene.add(stars);
  }



  const sunDir = new THREE.Vector3(1, 0, 0);

  // Земля
  const texture = new THREE.CanvasTexture(buildEarthTexture());
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.wrapS = THREE.RepeatWrapping;

  const earthMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uSunDir: { value: sunDir },
      uAtmColor: { value: new THREE.Color(0x2f80c8) },
    },
    vertexShader: EARTH_VERT,
    fragmentShader: EARTH_FRAG,
  });

  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), earthMat);
  scene.add(earth);

  // Точки (города)
  const markersGroup = new THREE.Group();
  scene.add(markersGroup);
  const pointGlow = makeGlowTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0.35)');
  const markers = new Map(); // id -> { group, sprite, core, label, lat, lon }
  const labelLayer = document.createElement('div');
  labelLayer.className = 'globe-labels';
  container.appendChild(labelLayer);



  function ensureMarker(id, color) {
    let m = markers.get(id);
    if (!m) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.0115, 16, 12),
        new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false })
      );
      core.renderOrder = 3;
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: pointGlow,
          color,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          transparent: true,
          opacity: 0.85,
        })
      );
      halo.scale.setScalar(0.11);
      halo.renderOrder = 4;
      group.add(core, halo);
      markersGroup.add(group);

      const label = document.createElement('div');
      label.className = `globe-label label-${id}`;
      label.style.setProperty('--dot', color);
      labelLayer.appendChild(label);

      m = { group, core, halo, label, lat: 0, lon: 0, color };
      markers.set(id, m);
    }
    m.core.material.color.set(color);
    m.halo.material.color.set(color);
    m.label.style.setProperty('--dot', color);
    return m;
  }

  function removeMarker(id) {
    const m = markers.get(id);
    if (!m) return;
    markersGroup.remove(m.group);
    m.core.geometry.dispose();
    m.core.material.dispose();
    m.halo.material.dispose();
    m.label.remove();
    markers.delete(id);
  }

  function setPoints(points) {
    const ids = new Set(points.map((p) => p.id));
    for (const id of [...markers.keys()]) if (!ids.has(id)) removeMarker(id);

    for (const p of points) {
      const m = ensureMarker(p.id, p.color);
      m.lat = p.lat;
      m.lon = p.lon;
      const v = latLonToXYZ(p.lat, p.lon, 1.004);
      m.group.position.set(v[0], v[1], v[2]);
      m.label.innerHTML = `<span class="dot"></span><span class="txt">${p.label}</span>`;
    }
  }

  // Положение Солнца нужно только шейдеру Земли: само светило не рисуется
  function setSun(lat, lon) {
    const v = latLonToXYZ(lat, lon, 1);
    sunDir.set(v[0], v[1], v[2]).normalize();
    earthMat.uniforms.uSunDir.value.copy(sunDir);
  }

  /* ---------- камера: плавный наезд на точку ---------- */
  let tween = null;
  const _q = new THREE.Quaternion();
  const _qi = new THREE.Quaternion();

  function focus(lat, lon, ms = 700) {
    tween = {
      fromDir: camera.position.clone().normalize(),
      toDir: new THREE.Vector3(...latLonToXYZ(lat, lon, 1)).normalize(),
      dist: camera.position.length(),
      start: performance.now(),
      ms,
    };
  }
  function flyTo(lat, lon) {
    focus(lat, lon, 800);
  }

  /* ---------- клик по глобусу ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downPos = null;

  function toNdc(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!downPos) return;
    const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (moved > 6) return;
    toNdc(e);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(earth, false)[0];
    if (!hit) return;
    const p = hit.point;
    const r = p.length();
    const lat = (Math.asin(p.y / r) * 180) / Math.PI;
    let lon = (Math.atan2(p.z, -p.x) * 180) / Math.PI - 180;
    lon = ((((lon + 180) % 360) + 360) % 360) - 180;
    if (onPick) onPick({ lat, lon });
  });

  /* ---------- рендер ---------- */
  const tmpV = new THREE.Vector3();
  const camDir = new THREE.Vector3();

  function updateLabels() {
    camDir.copy(camera.position).normalize();
    const rect = renderer.domElement.getBoundingClientRect();
    // постоянный размер маркера на экране: масштаб пропорционален расстоянию до поверхности
    const distK = Math.max(0.02, (camera.position.length() - 1) / 3.6);
    for (const m of markers.values()) {
      tmpV.copy(m.group.position).project(camera);
      const x = (tmpV.x * 0.5 + 0.5) * rect.width;
      const y = (-tmpV.y * 0.5 + 0.5) * rect.height;
      const facing = m.group.position.clone().normalize().dot(camDir);
      m.group.visible = facing > 0.02 && tmpV.z < 1;
      m.core.scale.setScalar(distK);
      m.halo.scale.setScalar(0.11 * distK);
      const visible = facing > 0.08 && tmpV.z < 1;
      m.label.style.opacity = visible ? '1' : '0';
      m.label.style.transform = `translate(-50%, -100%) translate(${x}px, ${y - 14}px)`;
      m.label.style.pointerEvents = 'none';
    }
  }

  let raf = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (tween) {
      const t = Math.min(1, (now - tween.start) / tween.ms);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      _q.setFromUnitVectors(tween.fromDir, tween.toDir);
      _qi.identity().slerp(_q, e);
      camera.position.copy(tween.fromDir).applyQuaternion(_qi).multiplyScalar(tween.dist);
      if (t >= 1) tween = null;
    }
    controls.update();
    updateLabels();
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(loop);

  const ro = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    applyViewOffset();
  });
  ro.observe(container);

  if (initialFocus) focus(initialFocus.lat, initialFocus.lon, 1);

  return {
    setPoints,
    setSun,
    flyTo,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
    },
  };
}


