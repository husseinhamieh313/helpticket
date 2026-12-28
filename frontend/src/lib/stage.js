import {
  AmbientLight, Box3, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, OrthographicCamera, PCFShadowMap, Raycaster, Scene, Shape,
  SphereGeometry, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { KIND_COLOR } from "./kinds";

/* The desk: one object per ticket category, each on a block whose height shows how
   many active tickets it has. Plain three.js, so React never re-renders per frame. */

const INK = "#1c1942", WHITE = "#fdfcff", SHADE = "#d9d6ee", RED = "#ff3b30";
const mats = new Map();
const mat = (color, glow) => {
  const key = color + (glow ? "!" : "");
  if (!mats.has(key)) mats.set(key, glow ? new MeshBasicMaterial({ color }) : new MeshStandardMaterial({ color, roughness: 0.62 }));
  return mats.get(key);
};
const add = (parent, geometry, color, [x, y, z] = [0, 0, 0], glow) => {
  const m = new Mesh(geometry, mat(color, glow));
  m.position.set(x, y, z);
  m.castShadow = !glow;
  m.receiveShadow = !glow;
  parent.add(m);
  return m;
};
const box = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const rod = (r, h, seg = 28) => new CylinderGeometry(r, r, h, seg);
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new Group(); g.position.set(x, y, z); parent.add(g); return g; };

/* Each builder returns the object and how it moves: t is seconds, lift is 0 at rest and 1 when pointed at. */
const BUILD = {
  printer(c) {
    const g = new Group();
    add(g, box(1.5, 0.66, 1.2, 0.14), WHITE, [0, 0.42, 0]);
    add(g, box(1.52, 0.14, 1.22, 0.06), INK, [0, 0.1, 0]);
    add(g, box(1.14, 0.2, 0.82, 0.08), SHADE, [0, 0.8, -0.06]);
    add(g, box(1.08, 0.12, 0.06, 0.02), INK, [0, 0.42, 0.6]);
    add(g, box(0.96, 0.62, 0.05, 0.02), WHITE, [0, 1.12, -0.36]).rotation.x = -0.24;
    add(g, rod(0.07, 0.05), c, [0.5, 0.78, 0.43]);
    const sheet = group(g, [0, 0.4, 0.62]);
    add(sheet, box(0.86, 0.03, 0.72, 0.01), WHITE);
    add(sheet, box(0.5, 0.034, 0.07, 0.01), c, [-0.1, 0.003, -0.18]);
    add(sheet, box(0.62, 0.034, 0.05, 0.01), SHADE, [-0.04, 0.003, 0]);
    add(sheet, box(0.62, 0.034, 0.05, 0.01), SHADE, [-0.04, 0.003, 0.14]);
    sheet.rotation.x = 0.16;
    return [g, (t, lift) => {
      const s = (t * (0.28 + lift * 0.5)) % 1;
      const steps = Math.floor(Math.min(1, s * 1.7) * 9) / 9;
      sheet.position.z = 0.28 + steps * 0.56;
      sheet.position.y = 0.42 - steps * 0.07;
      g.rotation.z = s < 0.58 ? Math.sin(t * 46) * 0.004 : 0;
    }];
  },
  laptop(c) {
    const g = new Group();
    add(g, box(1.7, 0.11, 1.14, 0.05), WHITE, [0, 0.07, 0.1]);
    add(g, box(1.42, 0.03, 0.5, 0.02), INK, [0, 0.125, -0.06]);
    add(g, box(0.5, 0.02, 0.26, 0.02), SHADE, [0, 0.128, 0.44]);
    const lid = group(g, [0, 0.13, -0.42]);
    add(lid, box(1.7, 1.12, 0.09, 0.05), WHITE, [0, 0.58, 0]);
    add(lid, box(1.54, 0.96, 0.03, 0.03), INK, [0, 0.58, 0.045]);
    const screen = add(lid, box(1.38, 0.8, 0.02, 0.02), "#eaf3ff", [0, 0.58, 0.058], true);
    screen.name = "screen";
    add(lid, box(0.6, 0.12, 0.02, 0.02), c, [-0.3, 0.83, 0.07], true);
    const rows = [0.62, 0.48, 0.34].map((y, i) => add(lid, box(1.06 - i * 0.2, 0.07, 0.02, 0.01), "#b9c9e4", [-0.07 - i * 0.1, y, 0.07], true));
    lid.rotation.x = -0.24;
    return [g, (t, lift) => {
      lid.rotation.x = -0.24 - lift * 0.12;
      rows.forEach((r, i) => {
        const s = Math.min(1, Math.max(0.05, ((t * 0.6 + 0.2) % 2) * 1.6 - i * 0.4));
        const w = 1.06 - i * 0.2;
        r.scale.x = s;
        r.position.x = -0.6 + (w * s) / 2;
      });
    }];
  },
  router(c) {
    const g = new Group();
    add(g, box(1.6, 0.36, 1.06, 0.15), WHITE, [0, 0.26, 0]);
    add(g, box(1.3, 0.1, 0.8, 0.04), INK, [0, 0.06, 0]);
    const arms = [-0.6, 0.6].map((x) => {
      const a = group(g, [x, 0.38, -0.4]);
      add(a, rod(0.1, 0.12), INK, [0, 0.02, 0]);
      add(a, box(0.14, 0.95, 0.09, 0.04), INK, [0, 0.52, 0]);
      return a;
    });
    const lights = [-0.42, -0.2, 0.02].map((x) => add(g, new SphereGeometry(0.052, 16, 12), c, [x, 0.27, 0.53], true));
    const waves = [0.24, 0.46, 0.68].map((r) => {
      const w = new Mesh(new TorusGeometry(r, 0.055, 12, 36, Math.PI / 2), new MeshStandardMaterial({ color: c, roughness: 0.6, transparent: true }));
      w.position.set(0, 0.6, -0.1);
      w.rotation.z = Math.PI / 4;
      g.add(w);
      return w;
    });
    add(g, new SphereGeometry(0.09, 20, 16), c, [0, 0.62, -0.1]);
    return [g, (t, lift) => {
      const beat = t * (0.9 + lift * 1.2);
      waves.forEach((w, i) => { w.material.opacity = 0.18 + 0.82 * Math.max(0, Math.sin((beat - i * 0.18) * Math.PI * 1.2)); });
      lights.forEach((l, i) => { l.visible = Math.sin(t * (5 + i * 2.3) + i) > -0.35; });
      arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * (0.2 + lift * 0.22 + Math.sin(t * 1.3 + i) * 0.05); });
    }];
  },
  mail(c) {
    const g = new Group();
    const body = group(g, [0, 0.66, 0]);
    const tri = (pts, depth, z) => {
      const s = new Shape();
      pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      s.closePath();
      const e = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
      e.translate(0, 0, z);
      return e;
    };
    add(body, box(1.66, 1.1, 0.1, 0.05), WHITE, [0, 0, -0.1]);
    const letter = group(body, [0, 0.1, 0]);
    add(letter, box(1.36, 0.96, 0.03, 0.01), WHITE);
    add(letter, box(0.7, 0.09, 0.034, 0.01), c, [-0.2, 0.3, 0.003]);
    add(letter, box(1, 0.06, 0.034, 0.01), SHADE, [-0.05, 0.13, 0.003]);
    add(letter, box(1, 0.06, 0.034, 0.01), SHADE, [-0.05, 0, 0.003]);
    add(body, tri([[-0.81, 0.53], [-0.81, -0.53], [0.05, -0.08]], 0.03, 0.06), SHADE);
    add(body, tri([[0.81, 0.53], [0.81, -0.53], [-0.05, -0.08]], 0.03, 0.06), SHADE);
    add(body, tri([[-0.81, -0.53], [0.81, -0.53], [0, 0.12]], 0.03, 0.1), WHITE);
    add(body, new SphereGeometry(0.13, 24, 18), c, [0, 0.02, 0.14]).scale.z = 0.5;
    return [g, (t, lift) => {
      const up = 0.5 + 0.5 * Math.sin(t * 1.4 - 1);
      letter.position.y = 0.2 + up * 0.22 + lift * 0.3;
      body.position.y = 0.72 + Math.sin(t * 1.8) * 0.05;
      body.rotation.z = Math.sin(t * 1.1) * 0.03;
    }];
  },
  lock(c) {
    const g = new Group();
    add(g, box(1.24, 0.98, 0.56, 0.18), WHITE, [0, 0.52, 0]);
    add(g, rod(0.17, 0.06), INK, [0, 0.6, 0.28]).rotation.x = Math.PI / 2;
    add(g, box(0.12, 0.3, 0.06, 0.03), INK, [0, 0.42, 0.28]);
    const bow = group(g, [0, 0.98, 0]);
    add(bow, new TorusGeometry(0.35, 0.095, 18, 40, Math.PI), INK, [0, 0.26, 0]);
    add(bow, rod(0.095, 0.5), INK, [-0.35, 0.02, 0]);
    add(bow, rod(0.095, 0.3), INK, [0.35, 0.12, 0]);
    const key = group(g, [0, 0.62, 0.9]);
    const k = group(key);
    add(k, new TorusGeometry(0.17, 0.06, 14, 30), c, [0, 0, 0.42]).rotation.y = Math.PI / 2;
    add(k, rod(0.055, 0.5), c, [0, 0, 0.02]).rotation.x = Math.PI / 2;
    add(k, box(0.05, 0.16, 0.08, 0.02), c, [0, -0.1, -0.14]);
    add(k, box(0.05, 0.12, 0.07, 0.02), c, [0, -0.08, 0]);
    return [g, (t, lift) => {
      const s = (t * 0.35) % 1;
      const inn = Math.min(1, s * 4) * (s < 0.8 ? 1 : (1 - s) * 5);
      key.position.z = 0.98 - inn * 0.3;
      k.rotation.z = s > 0.25 && s < 0.6 ? Math.min(1, (s - 0.25) * 8) * 1.2 : 0;
      bow.position.y = 0.98 + (s > 0.4 && s < 0.8 ? 0.16 : 0) + lift * 0.1;
    }];
  },
  ring(c) {
    const g = new Group();
    const r = group(g, [0, 0.86, 0]);
    for (let i = 0; i < 8; i++) {
      add(r, new TorusGeometry(0.58, 0.235, 22, 14, Math.PI / 4), i % 2 ? WHITE : c).rotation.z = (i * Math.PI) / 4;
    }
    add(g, box(0.9, 0.12, 0.6, 0.05), INK, [0, 0.06, 0]);
    return [g, (t, lift) => { r.rotation.z = Math.sin(t * 0.7) * 0.5 + lift * 0.6; r.rotation.y = Math.sin(t * 0.9) * 0.14; }];
  },
};

const TILE = 2.05, DEEP = 14; // blocks run past the bottom of the view, so they read as columns
const RIGHT = new Vector3(1, 0, -1).normalize(), NEAR = new Vector3(1, 0, 1).normalize();

function makeRenderer(canvas) {
  const r = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: false });
  r.shadowMap.enabled = true;
  r.shadowMap.type = PCFShadowMap;
  return r;
}
function light(scene, span, mapSize) {
  scene.add(new AmbientLight("#ffffff", 0.9), new HemisphereLight("#ffffff", "#cfc8ff", 1.15));
  const sun = new DirectionalLight("#fff6ea", 2.1);
  sun.position.set(-5, 13, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mapSize, mapSize);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 40 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
}
const aim = (camera) => { camera.position.set(12, 10.4, 12); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); };

/** The object's nicest side faces the camera. */
const face = (g) => { g.rotation.y = Math.PI / 4 - 0.5; };

/**
 * stations: [{ kind, height, late }], in reading order.
 * onLabels(points): called after each frame with every station's label point in CSS pixels.
 */
export function createStage(canvas, { stations, onLabels, onHover, onPick, still = false, top = 0, side = 0 }) {
  const renderer = makeRenderer(canvas);
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  light(scene, 11, 2048);

  const world = new Group();
  scene.add(world);

  const items = stations.map((s, i) => {
    const root = group(world);
    const block = add(root, box(TILE, DEEP, TILE, 0.16), KIND_COLOR[s.kind], [0, -DEEP / 2, 0]);
    const [prop, move] = BUILD[s.kind](KIND_COLOR[s.kind]);
    face(prop);
    prop.scale.setScalar(1.06);
    root.add(prop);
    const lamp = group(root, [0.78, 0, 0.78]);
    add(lamp, rod(0.05, 0.34), INK, [0, 0.17, 0]);
    const bulb = add(lamp, new SphereGeometry(0.15, 24, 18), RED, [0, 0.42, 0], true);
    lamp.visible = !!s.late;
    root.traverse((o) => { o.userData.i = i; });
    return { ...s, root, block, prop, move, lamp, bulb, y: still ? s.height : -9, v: 0, lift: 0, wake: still ? 0 : 0.12 + i * 0.09, kick: 0 };
  });

  let W = 1, H = 1, hover = -1, raf = 0, last = 0, clock = 0, on = true, gone = false, zoom = null, shake = 0;
  const view = { cx: 0, cy: 0, half: 5 }, tilt = new Vector2(), tiltTo = new Vector2();
  const p = new Vector3(), ray = new Raycaster(), ndc = new Vector2();

  function layout() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(W, H, false);
    const n = items.length, ratio = W / Math.max(1, H - top);
    const cols = ratio > 2 ? n : ratio > 0.95 ? Math.ceil(n / 2) : 2;
    items.forEach((it, i) => {
      const c = i % cols, r = Math.floor(i / cols), rows = Math.ceil(n / cols);
      const x = (c - (cols - 1) / 2) * (cols === n ? 2.8 : 3.25) + (rows > 1 ? (r % 2 ? 0.8 : -0.8) * (cols > 2 ? 1 : 0.9) : 0);
      const z = cols === n ? (i % 2 ? 0.3 : -0.3) : (r - (rows - 1) / 2) * 3.1;
      it.root.position.copy(RIGHT).multiplyScalar(x).addScaledVector(NEAR, z);
    });
    // Fit every block, its object and its label into the space that is free.
    aim(camera);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    items.forEach((it) => [[-1.45, 0], [1.45, 0], [0, -1.45], [0, 1.45]].forEach(([a, b]) => [it.height - 1.1, it.height + 2.5].forEach((h) => {
      p.copy(it.root.position).addScaledVector(RIGHT, a).addScaledVector(NEAR, b).setY(h).applyMatrix4(camera.matrixWorldInverse);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    })));
    const free = { w: W - side - 28, h: H - top - 6 };
    const unit = Math.max((x1 - x0) / free.w, (y1 - y0) / free.h); // world units per pixel
    view.half = (unit * H) / 2;
    view.cx = (x0 + x1) / 2 + (side / 2) * unit;
    view.cy = y1 + (top + 3 - H / 2) * unit; // hang from the top: the columns fill whatever is left below
    draw(0);
  }

  function draw(dt) {
    clock += dt;
    items.forEach((it, i) => {
      it.wake -= dt;
      if (it.wake <= 0 && dt) {
        const goal = it.height + (hover === i ? 0.32 : 0) + it.kick;
        it.v += ((goal - it.y) * 130 - it.v * 13) * dt;
        it.y += it.v * dt;
        it.kick *= Math.exp(-dt * 7);
      }
      it.lift += ((hover === i ? 1 : 0) - it.lift) * Math.min(1, dt * 9);
      it.block.position.y = it.y - DEEP / 2;
      it.prop.position.y = it.y;
      it.lamp.position.y = it.y;
      const q = Math.max(-0.16, Math.min(0.2, it.v * 0.03));
      it.prop.scale.set(1.06 * (1 - q * 0.6), 1.06 * (1 + q), 1.06 * (1 - q * 0.6));
      it.move(clock + i * 1.7, it.lift);
      it.bulb.scale.setScalar(1 + 0.22 * Math.sin(clock * 5));
    });
    tilt.lerp(tiltTo, Math.min(1, dt * 4));
    world.rotation.y = tilt.x * 0.1;
    shake *= Math.exp(-dt * 6);
    const nudge = Math.sin(clock * 55) * shake * 0.16;

    let { cx, cy, half } = view;
    if (zoom) {
      zoom.t = Math.min(1, zoom.t + dt / zoom.time);
      const e = zoom.t < 0.5 ? 4 * zoom.t ** 3 : 1 - (-2 * zoom.t + 2) ** 3 / 2;
      const screen = items.find((it) => it.kind === "laptop")?.root.getObjectByName("screen");
      if (screen) {
        screen.getWorldPosition(p).applyMatrix4(camera.matrixWorldInverse);
        cx += (p.x - cx) * e; cy += (p.y - cy) * e;
      }
      half = half * (1 - e) + 0.16 * e;
      if (zoom.t === 1 && zoom.done) { zoom.done(); zoom.done = null; }
    }
    camera.left = cx - (half * W) / H + nudge; camera.right = cx + (half * W) / H + nudge;
    camera.top = cy + half + tilt.y * 0.1; camera.bottom = cy - half + tilt.y * 0.1;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    onLabels?.(items.map((it) => {
      it.root.getWorldPosition(p).setY(it.y + 2.35 + it.lift * 0.15).project(camera);
      return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H, up: it.y > it.height - 0.5 };
    }));
  }

  function loop(now) {
    if (gone || !on) { raf = 0; return; }
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    draw(dt);
    raf = requestAnimationFrame(loop);
  }
  const run = () => { if (!still && !raf && on && !gone && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const pause = () => { cancelAnimationFrame(raf); raf = 0; };

  const setHover = (i) => {
    if (i === hover) return;
    hover = i;
    canvas.style.cursor = i >= 0 && onPick ? "pointer" : "";
    onHover?.(i);
    if (still) draw(0);
  };
  const hit = (e) => {
    const b = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(items.map((it) => it.root), true)[0]?.object.userData.i ?? -1;
  };
  const onMove = (e) => {
    const b = canvas.getBoundingClientRect();
    if (e.pointerType === "mouse") tiltTo.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    setHover(hit(e));
  };
  const onLeave = () => { tiltTo.set(0, 0); setHover(-1); };
  const onClick = (e) => {
    const i = hit(e);
    if (i < 0) return;
    items[i].v += 5;
    onPick?.(i);
  };
  const onHide = () => (document.hidden ? pause() : run());
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);
  document.addEventListener("visibilitychange", onHide);
  const seen = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) run(); else pause(); });
  seen.observe(canvas);
  const sized = new ResizeObserver(layout);
  sized.observe(canvas);
  layout();
  run();

  return {
    hover: setHover,
    /** New numbers: blocks spring to their new height. */
    update(next) {
      next.forEach((s, i) => { if (items[i]) { items[i].height = s.height; items[i].late = s.late; items[i].lamp.visible = !!s.late; if (still) items[i].y = s.height; } });
      layout();
    },
    /** A wave runs through the desk, starting at one block. */
    wave(from = 0) { items.forEach((it, i) => setTimeout(() => { it.v += 4.2; }, Math.abs(i - from) * 70)); },
    refuse() { shake = 1; },
    /** Fly into the laptop's screen. Resolves when it fills the view. */
    enter: () => (still ? Promise.resolve() : new Promise((done) => { zoom = { t: 0, time: 1.05, done }; setTimeout(done, 1500); })),
    dispose() {
      gone = true;
      pause();
      seen.disconnect();
      sized.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onHide);
      scene.traverse((o) => o.geometry?.dispose());
      renderer.dispose();
    },
  };
}

/** One object alone on a clear background. public/desk/*.webp were made with this. */
export function drawStill(canvas, kind, size, t = 1.05) {
  const renderer = makeRenderer(canvas);
  renderer.setSize(size, size, false);
  const scene = new Scene();
  light(scene, 3, 2048);
  const [prop, move] = BUILD[kind](KIND_COLOR[kind]);
  face(prop);
  move(t, 0);
  scene.add(prop);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  aim(camera);
  scene.updateMatrixWorld(true);
  const b = new Box3().setFromObject(prop), p = new Vector3();
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
    p.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  const half = Math.max(x1 - x0, y1 - y0) / 2 * 0.94;
  camera.left = (x0 + x1) / 2 - half; camera.right = (x0 + x1) / 2 + half;
  camera.top = (y0 + y1) / 2 + half; camera.bottom = (y0 + y1) / 2 - half;
  camera.updateProjectionMatrix();
  renderer.setClearColor(new Color("#000"), 0);
  renderer.render(scene, camera);
}
