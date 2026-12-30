// The steel dial: a 24-hour watch face where every marker is a ticket, standing at the hour it is due.
// "Now" is always at the top, so the ring of hours turns slowly under the hand.
// Loaded only where it is shown (dashboard and sign-in), because three.js is large.
import {
  ACESFilmicToneMapping, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Raycaster, Scene, Shape, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const TURN = Math.PI * 2;
const at = (hours) => Math.PI / 2 - (hours / 24) * TURN;
const FONT = '"Instrument Sans Variable", "Segoe UI", sans-serif';
export const SOON = 6; // hours covered by the orange arc
const GAP = 0.36; // hours: the least space between two markers, so none overlap

const physical = (o) => new MeshPhysicalMaterial(o);
const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.draw = (fn) => { const g = c.getContext("2d"); g.clearRect(0, 0, w, h); fn(g); t.needsUpdate = true; };
  if (draw) t.draw(draw);
  return t;
}

/** Softboxes baked into an environment. They are what the steel reflects. */
function studio(renderer) {
  const s = new Scene();
  s.background = new Color("#0d1114");
  const plane = new PlaneGeometry(1, 1);
  for (const [x, y, z, w, h, power, tint] of [
    [-6, 8, 3, 4, 6, 7, "#f3f6f8"], [7, 4, 2, 1.6, 9, 9, "#dfe9ee"], [0, 9, -4, 9, 2, 5, "#ffffff"], [0, -3, 8, 8, 2, 0.8, "#ffffff"],
  ]) {
    const m = new Mesh(plane, new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power), side: 2 }));
    m.position.set(x, y, z); m.scale.set(w, h, 1); m.lookAt(0, 0, 0);
    s.add(m);
  }
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(s, 0.012, 0.1, 100);
  pmrem.dispose();
  return target;
}

/** Push markers apart just enough to be told from each other, keeping their order. */
function spread(list) {
  const out = list.map((m) => ({ ...m, h: Math.max(0.3, Math.min(23.7, m.hours)) })).sort((a, b) => a.h - b.h);
  for (let i = 1; i < out.length; i++) out[i].h = Math.max(out[i].h, out[i - 1].h + GAP);
  for (let i = out.length - 1, max = 23.75; i >= 0; i--, max -= GAP) out[i].h = Math.min(out[i].h, max);
  return out;
}

const clockNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };

/**
 * view: "front" (dashboard) or "low" (sign-in, a low camera close to the steel).
 * faces: three { value, label, hot } for the small dials. markers: [{ id, hours }], hours from now.
 */
export function createDial(canvas, { view = "front", still = false, side = 0, faces, markers = [], onHover, onPick }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const env = studio(renderer);
  scene.environment = env.texture;
  const camera = new PerspectiveCamera(24, 1, 1, 90);

  const steel = physical({ color: "#c3c9ce", metalness: 1, roughness: 0.17 });
  const index = physical({ color: "#e9eef0", metalness: 0.35, roughness: 0.28 });
  const fine = physical({ color: "#b4bcc0", metalness: 0.3, roughness: 0.4 });
  const white = physical({ color: "#f1f4f5", metalness: 0.35, roughness: 0.22 });
  const orange = physical({ color: "#ff9b52", metalness: 0.35, roughness: 0.22, emissive: "#a83c00", emissiveIntensity: 0.5 });
  const signal = physical({ color: "#ff6a3a", metalness: 0.2, roughness: 0.3, emissive: "#7a1d00", emissiveIntensity: 0.5 });
  const well = physical({ color: "#0b1b1e", metalness: 0.6, roughness: 0.42 });

  const watch = new Group(); // leans towards the pointer
  const ring = new Group(); // hours and tickets, turning with the time
  scene.add(watch);
  watch.add(ring);
  const add = (parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = shadow; m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Case and face
  const profile = [[3.05, -0.35], [3.62, -0.35], [3.72, -0.2], [3.72, 0.12], [3.6, 0.3], [3.34, 0.36], [3.24, 0.3], [3.2, 0.1], [3.05, 0.1]];
  add(watch, new LatheGeometry(profile.map((p) => new Vector2(...p)), 180), steel).rotation.x = Math.PI / 2;
  const brushed = canvasTexture(2048, 2048, (g) => {
    g.fillStyle = "#17363b"; g.fillRect(0, 0, 2048, 2048);
    g.translate(1024, 1024);
    for (let i = 0; i < 4200; i++) {
      g.rotate(2.39996);
      g.strokeStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},${0.012 + Math.random() * 0.035})`;
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(1024, 0); g.stroke();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  });
  add(watch, new CircleGeometry(3.21, 160), physical({ map: brushed, metalness: 0.5, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.15 }), 0, 0, 0.02, false);

  // Hours
  const long = box(0.42, 0.07, 0.06, 0.012), short = box(0.2, 0.035, 0.06, 0.012), dot = box(0.07, 0.014, 0.03, 0.005);
  const place = (m, hour, r) => { m.position.x = Math.cos(at(hour)) * r; m.position.y = Math.sin(at(hour)) * r; m.rotation.z = at(hour); };
  const label = new PlaneGeometry(1.6, 0.8);
  const words = (texture) => new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  const numerals = [];
  for (let i = 0; i < 96; i++) {
    const hour = i / 4, whole = i % 4 === 0, major = i % 12 === 0;
    place(add(ring, major ? long : whole ? short : dot, whole ? index : fine, 0, 0, whole ? 0.07 : 0.05, major), hour, major ? 2.86 : whole ? 2.97 : 3.06);
    if (!major) continue;
    const t = canvasTexture(640, 320);
    const m = add(ring, label, words(t), Math.cos(at(hour)) * 2.4, Math.sin(at(hour)) * 2.4, 0.055, false);
    numerals.push({ m, t, text: String(hour).padStart(2, "0") });
  }

  // Three small dials
  const small = [[-0.86, 0.12], [0.86, 0.12], [0, -1.02]].map(([x, y]) => {
    add(watch, new TorusGeometry(0.54, 0.022, 14, 90), steel, x, y, 0.04);
    const disc = add(watch, new CircleGeometry(0.53, 72), well, x, y, 0.035, false);
    const t = canvasTexture(512, 512);
    const m = add(watch, new PlaneGeometry(1.06, 1.06), words(t), x, y, 0.05, false);
    m.receiveShadow = false;
    return { t, disc, shown: null };
  });
  const drawFace = (f, { value, label: text, hot }) => {
    const key = `${value}|${text}|${hot}`;
    if (f.shown === key) return;
    f.shown = key;
    f.t.draw((g) => {
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = hot ? "#ff8f62" : "#eef3f4";
      const n = String(value);
      g.font = `560 ${n.length > 4 ? 128 : n.length > 2 ? 160 : 208}px ${FONT}`; g.fillText(n, 256, 226);
      g.fillStyle = "#b4c4c6"; g.font = `500 64px ${FONT}`; g.fillText(text, 256, 366);
    });
  };

  // The hand, and the arc over the next few hours
  const shape = new Shape();
  shape.absarc(0, 0, 2.6975, at(0), at(SOON), true);
  shape.absarc(0, 0, 2.6625, at(SOON), at(0), false);
  add(watch, new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 70 }),
    physical({ color: "#ff7a45", metalness: 0.3, roughness: 0.4, emissive: "#ff7a45", emissiveIntensity: 0.35 }), 0, 0, 0.04, false);
  const hand = new Group();
  hand.position.z = 0.26;
  watch.add(hand);
  add(hand, box(3.25, 0.045, 0.05, 0.02), signal, 1.12);
  add(hand, new CylinderGeometry(0.13, 0.13, 0.12, 48), index).rotation.x = Math.PI / 2;

  const sun = new DirectionalLight("#fff4e8", 2.4);
  sun.position.set(-5, 6, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 24 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3;
  scene.add(sun);

  // Tickets
  const pin = box(0.44, 0.13, 0.18, 0.045);
  const reach = new Mesh(new PlaneGeometry(0.62, 0.3), new MeshBasicMaterial({ visible: false })); // a larger target than the marker
  const pins = new Map();
  function setMarkers(list) {
    const base = clockNow();
    const next = new Map(spread(list).map((m) => [m.id, m]));
    pins.forEach((p, id) => { if (!next.has(id)) p.want = -0.4; });
    let order = 0;
    next.forEach((m, id) => {
      let p = pins.get(id);
      const hour = base + m.h, tone = m.hours <= SOON ? orange : white;
      if (!p) {
        const mesh = add(ring, pin, tone, 0, 0, -0.4);
        const target = reach.clone();
        target.position.z = 0.12; target.userData.id = id;
        mesh.add(target);
        p = { mesh, target, z: -0.4, hour, wait: still ? 0 : 0.5 + order++ * 0.07 };
        pins.set(id, p);
      }
      p.mesh.material = tone; p.want = 0.16; p.goal = hour; p.hours = m.h;
      if (still) { p.z = p.want; p.hour = hour; }
    });
  }

  // ── Movement ──
  let raf = 0, last = 0, gone = false, seen = true, hover = null;
  let spin = still ? 0 : -9, shake = 0, zoom = null, busy = 2.6;
  let W = 1, H = 1;
  const lean = new Vector2(), leanTo = new Vector2(), eye = new Vector3(), look = new Vector3(), ndc = new Vector2(), ray = new Raycaster();
  const from = new Vector3(), aim = new Vector3();

  function layout() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const free = Math.max(200, W - side);
    const half = Math.tan((camera.fov / 2) * Math.PI / 180);
    if (view === "low") {
      const px = Math.min(free * 1.16, H * 1.42); // wider than the space, so it runs off the left edge
      from.set(-0.09, -0.71, 0.7).normalize().multiplyScalar((7.5 * H) / px / (2 * half));
      camera.setViewOffset(W, H, W / 2 - (free - px / 2 + px * 0.0), 0, W, H);
    } else {
      const px = Math.min(free, H) * 0.97;
      from.set(0, -0.26, 0.966).multiplyScalar((7.65 * H) / px / (2 * half));
      camera.setViewOffset(W, H, side / 2, 0, W, H);
    }
    camera.updateProjectionMatrix();
    wake();
  }

  function draw(dt) {
    const k = (speed) => 1 - Math.exp(-dt * speed);
    if (still) { spin = 0; lean.copy(leanTo); } else { spin += -spin * k(2.6); lean.lerp(leanTo, k(6)); }
    const turn = ((clockNow() + spin) / 24) * TURN;
    ring.rotation.z = turn;
    numerals.forEach((n) => {
      n.m.rotation.z = -turn;
      const a = Math.abs(((((Math.atan2(n.m.position.y, n.m.position.x) + turn - Math.PI / 2) % TURN) + TURN * 1.5) % TURN) - Math.PI);
      n.m.material.opacity = Math.min(1, Math.max(0, (a - 0.05) * 9)); // the numeral under the hand steps aside
    });
    pins.forEach((p, id) => {
      if (p.wait > 0) { p.wait -= dt; return; }
      const want = p.want + (hover === id && p.want > 0 ? 0.24 : 0);
      if (still) { p.z = want; p.hour = p.goal; } else { p.z += (want - p.z) * k(9); p.hour += (p.goal - p.hour) * k(5); }
      if (p.want < 0 && p.z < -0.3) { ring.remove(p.mesh); pins.delete(id); return; }
      place(p.mesh, p.hour, 1.86);
      p.mesh.position.z = p.z;
      p.mesh.visible = p.z > -0.2;
      p.mesh.scale.setScalar(hover === id ? 1.14 : 1);
    });
    shake *= Math.exp(-dt * 5);
    hand.rotation.z = Math.PI / 2 + Math.sin(performance.now() / 34) * shake * 0.09;
    watch.rotation.set(-lean.y * 0.1, lean.x * 0.13, 0);
    scene.environmentRotation.z = spin * 0.09 + lean.x * 0.25;
    eye.copy(from); aim.set(0, 0, 0);
    if (zoom) {
      zoom.t = Math.min(1, zoom.t + dt / zoom.time);
      const e = zoom.t * zoom.t * (3 - 2 * zoom.t);
      eye.lerp(look.set(0, -1.1, 4.2), e);
      spin += dt * 7 * e;
      if (zoom.t === 1) { const { done } = zoom; zoom = null; seen = false; done(); }
    }
    camera.position.copy(eye);
    camera.lookAt(aim);
    renderer.render(scene, camera);
  }

  // Frames are drawn only while something moves, so a dashboard left open costs nothing.
  function loop(now) {
    raf = 0;
    if (gone || !seen) return;
    const dt = Math.min(0.4, (now - last) / 1000 || 0.016); // real time, so a slow computer still settles on the right hour
    last = now;
    busy -= dt;
    draw(dt);
    if (busy > 0 || zoom) raf = requestAnimationFrame(loop);
  }
  function wake(seconds = 0.9) {
    if (gone) return;
    busy = Math.max(busy, seconds);
    if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  const spot = (id) => {
    const p = pins.get(id);
    if (!p) return null;
    p.mesh.getWorldPosition(look).project(camera);
    return { x: ((look.x + 1) / 2) * W, y: ((1 - look.y) / 2) * H };
  };
  const setHover = (id) => {
    if (id === hover) return;
    hover = id;
    canvas.style.cursor = id != null && onPick ? "pointer" : "";
    wake();
  };
  const pointer = (e) => {
    const b = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
  };
  const hit = (e) => {
    pointer(e);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects([...pins.values()].map((p) => p.target), false)[0]?.object.userData.id ?? null;
  };
  const onMove = (e) => {
    const id = hit(e);
    if (e.pointerType === "mouse" && !still) { leanTo.copy(ndc); wake(); }
    if (id !== hover) { setHover(id); onHover?.(id, id == null ? null : spot(id)); }
  };
  const onLeave = () => { leanTo.set(0, 0); setHover(null); onHover?.(null, null); wake(1.4); };
  const onClick = (e) => { const id = hit(e); if (id != null) onPick?.(id); };
  const onShow = () => { if (!document.hidden) wake(); };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);
  document.addEventListener("visibilitychange", onShow);
  const inView = new IntersectionObserver(([e]) => { if (zoom) return; seen = e.isIntersecting; if (seen) wake(); });
  inView.observe(canvas);
  const sized = new ResizeObserver(layout);
  sized.observe(canvas);
  const minute = setInterval(() => wake(0.1), 20000); // the ring creeps forward with the time

  const setFaces = (list) => { list.forEach((f, i) => drawFace(small[i], f)); wake(0.1); };
  const paint = () => {
    numerals.forEach(({ t, text }) => t.draw((g) => {
      g.fillStyle = "#d9e2e3"; g.font = `520 104px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 320, 165);
    }));
    small.forEach((f) => { f.shown = null; });
    setFaces(faces);
  };
  paint();
  // The web font can arrive after the first frame. Draw the figures again when it does.
  document.fonts?.load(`520 40px ${FONT}`).then(() => { if (!gone) paint(); }).catch(() => {});
  setMarkers(markers);
  layout();

  return {
    spot,
    hover: setHover,
    faces(next) { faces = next; setFaces(next); },
    markers(next) { setMarkers(next); wake(3); },
    /** Turn the ring a little, as if winding it. */
    wind(hours = 3) { if (!still) { spin -= hours; wake(2.6); } },
    refuse() { if (!still) { shake = 1; wake(1.2); } },
    /** Move in on the face. Resolves when it fills the view. */
    enter: () => (still ? Promise.resolve() : new Promise((done) => { zoom = { t: 0, time: 0.95, done }; wake(1.2); setTimeout(done, 1400); })),
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      clearInterval(minute);
      inView.disconnect();
      sized.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onShow);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      reach.geometry.dispose(); reach.material.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
