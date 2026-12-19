// models.js — builds every 3D object out of shapes made in code (no model files to load).
//   buildRoom()        floor, wall, neon sign, posters, lights
//   buildStand()       the wooden TV stand everything sits on
//   buildTV()          CRT TV with a curved, glassy screen (uses the TVScreen canvas)
//   buildConsole()     the console with the cartridge slot + power LED
//   buildCartridge()   one cartridge with the game's label
//   buildController()  the controller + your hands (attached to the camera)

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------------- Shared helpers ---------------- */

const plastic = (color, opts = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.38, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25, ...opts,
});
const matte = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts });
// a colour bright enough to make the bloom glow (neon, LEDs)
const glow = (color, power = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), toneMapped: false });

function rbox(w, h, d, radius, material, segments = 4) {
    return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, segments, radius), material);
}

function shadows(obj, cast = true, receive = true) {
    obj.traverse((o) => {
        if (o.isMesh) {
            o.castShadow = cast;
            o.receiveShadow = receive;
        }
    });
    return obj;
}

// Small procedural textures drawn on a canvas
function canvasTex(w, h, draw, { repeat = [1, 1], color = false } = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}

const noiseTex = (repeat = 4, contrast = 60) => canvasTex(128, 128, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) {
        const v = 128 + (Math.random() - 0.5) * contrast;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
}, { repeat: [repeat, repeat] });

const woodTex = () => canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#4a3324';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) {
        const y = Math.random() * h;
        ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? '30,18,10' : '110,78,52'},${0.15 + Math.random() * 0.25})`;
        ctx.lineWidth = 1 + Math.random() * 3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= w; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 4 + (Math.random() - 0.5) * 2);
        ctx.stroke();
    }
}, { repeat: [2, 1], color: true });

/* ---------------- Room ---------------- */

export const STAND_TOP = 0.55; // height of the stand's top surface

export function buildRoom(scene, { neonTexture, posterTextures }) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), matte('#1d1326', { roughness: 1, bumpMap: noiseTex(40, 90), bumpScale: 2 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.4, 96), matte('#3b1466', { roughness: 1, bumpMap: noiseTex(30, 120), bumpScale: 3 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.003, 0.4);
    rug.receiveShadow = true;
    scene.add(rug);

    // wall with vertical panels
    const panels = canvasTex(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#170e22';
        ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 64) {
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillRect(x, 0, 3, h);
            ctx.fillStyle = 'rgba(255,255,255,0.03)';
            ctx.fillRect(x + 3, 0, 2, h);
        }
    }, { repeat: [6, 2], color: true });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), matte('#ffffff', { map: panels, roughness: 0.9 }));
    wall.position.set(0, 3, -1.25);
    wall.receiveShadow = true;
    scene.add(wall);

    // neon sign above the TV
    const signMat = new THREE.MeshBasicMaterial({ map: neonTexture, transparent: true, depthWrite: false, toneMapped: false });
    signMat.color.setScalar(1.6);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.31), signMat);
    sign.position.set(0, 1.64, -1.24);
    scene.add(sign);

    // neon tubes on the wall
    for (const x of [-1.45, 1.45]) {
        const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 1.5, 8, 16), glow('#b14be0', 2.5));
        tube.position.set(x, 1.25, -1.22);
        scene.add(tube);
    }
    const goldTube = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 2.9, 8, 16), glow('#e5ca72', 1.8));
    goldTube.rotation.z = Math.PI / 2;
    goldTube.position.set(0, 1.86, -1.22);
    scene.add(goldTube);

    // game posters on the wall
    posterTextures.forEach((tex, i) => {
        const x = [-2.25, -1.85, 1.85, 2.25, -1.45][i] ?? 0;
        const frame = rbox(0.36, 0.5, 0.025, 0.008, plastic('#0c0c0e', { roughness: 0.3 }));
        frame.position.set(x, 1.3 + (i % 2) * 0.12, -1.22);
        const art = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.46), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
        art.position.z = 0.0135;
        frame.add(art);
        scene.add(frame);
    });

    // lights
    scene.add(new THREE.HemisphereLight('#6a4a9a', '#120a18', 0.35));
    const purple = new THREE.PointLight('#9419ec', 7, 6, 1.6);
    purple.position.set(-1.4, 1.9, -0.8);
    scene.add(purple);
    const gold = new THREE.PointLight('#e5ca72', 5, 6, 1.6);
    gold.position.set(1.4, 1.9, -0.8);
    scene.add(gold);

    // warm lamp behind you: lights the stand and your hands, and casts the shadows
    const lamp = new THREE.SpotLight('#ffe2b8', 10, 7, 0.55, 0.7, 1.3);
    lamp.position.set(0.7, 2.6, 1.6);
    lamp.target.position.set(0, STAND_TOP, -0.3);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.bias = -0.0004;
    lamp.shadow.normalBias = 0.02;
    lamp.shadow.radius = 4;
    scene.add(lamp, lamp.target);
}

/* ---------------- Stand ---------------- */

export function buildStand() {
    const g = new THREE.Group();
    const grain = woodTex();
    const wood = new THREE.MeshPhysicalMaterial({ map: grain, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4, bumpMap: grain, bumpScale: 0.6 });
    const body = rbox(2.1, STAND_TOP - 0.03, 0.6, 0.012, wood);
    body.position.y = (STAND_TOP - 0.03) / 2;
    const top = rbox(2.16, 0.035, 0.64, 0.012, wood);
    top.position.y = STAND_TOP - 0.0175;
    // two open shelves on the front
    for (const x of [-0.55, 0.55]) {
        const hole = rbox(0.85, 0.32, 0.04, 0.01, matte('#0d0806'));
        hole.position.set(x, 0.27, 0.29);
        g.add(hole);
    }
    g.add(body, top);
    g.position.set(0, 0, -0.62);
    return shadows(g);
}

/* ---------------- TV ---------------- */

export function buildTV(screenTexture) {
    const g = new THREE.Group();
    const shell = plastic('#2b2a30', { roughness: 0.42, clearcoat: 0.4, bumpMap: noiseTex(6, 30), bumpScale: 0.3 });

    const body = rbox(0.98, 0.74, 0.62, 0.05, shell, 6);
    body.position.set(0, 0.37, 0);
    const back = rbox(0.7, 0.52, 0.34, 0.06, shell, 6);
    back.position.set(0, 0.36, -0.4);
    const feet = rbox(0.8, 0.02, 0.5, 0.008, matte('#111'));
    feet.position.set(0, -0.005, -0.02);

    // recessed bezel
    const bezel = rbox(0.76, 0.59, 0.04, 0.03, matte('#08080a', { roughness: 0.7 }), 6);
    bezel.position.set(-0.08, 0.39, 0.3);

    // curved CRT screen: a plane bulged outward in the middle
    const screenGeo = new THREE.PlaneGeometry(0.68, 0.51, 40, 30);
    const pos = screenGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) / 0.34, y = pos.getY(i) / 0.255;
        pos.setZ(i, 0.022 * (1 - x * x * 0.8) * (1 - y * y * 0.8));
    }
    screenGeo.computeVertexNormals();
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false });
    screenMat.color.setScalar(1.0);
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(-0.08, 0.39, 0.315);
    screen.name = 'tv-screen';

    // side panel: knobs + speaker grille
    const knobMat = new THREE.MeshPhysicalMaterial({ color: '#c9b98a', metalness: 0.9, roughness: 0.3 });
    for (const y of [0.58, 0.46]) {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, 0.03, 48), knobMat);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(0.39, y, 0.325);
        const notch = rbox(0.008, 0.03, 0.006, 0.002, matte('#222'));
        notch.position.set(0.39, y + 0.018, 0.342);
        g.add(knob, notch);
    }
    for (let i = 0; i < 6; i++) {
        const slit = rbox(0.12, 0.008, 0.01, 0.003, matte('#0a0a0a'));
        slit.position.set(0.39, 0.32 - i * 0.025, 0.31);
        g.add(slit);
    }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.004), glow('#e5ca72', 1.4));
    strip.position.set(0.39, 0.1, 0.311);

    // rabbit-ear antenna
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#dddddd', metalness: 1, roughness: 0.15 });
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.05, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), shell);
    base.position.set(0, 0.74, -0.1);
    g.add(base);
    for (const s of [-1, 1]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.5, 12), chrome);
        rod.position.set(s * 0.12, 0.95, -0.1);
        rod.rotation.z = -s * 0.55;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.007, 16, 12), chrome);
        tip.position.set(s * 0.255, 1.16, -0.1);
        g.add(rod, tip);
    }

    // light the TV throws into the room (tinted per game in main.js)
    const tvLight = new THREE.PointLight('#8fa8ff', 1.4, 2.5, 1.5);
    tvLight.position.set(-0.08, 0.4, 0.7);

    g.add(body, back, feet, bezel, screen, strip, tvLight);
    g.position.set(0, STAND_TOP, -0.78);
    shadows(g);
    screen.castShadow = false;
    return { group: g, screen, glow: tvLight };
}

/* ---------------- Console ---------------- */

export function buildConsole() {
    const g = new THREE.Group();
    const shell = plastic('#1f1c25', { roughness: 0.35 });

    const body = rbox(0.42, 0.07, 0.28, 0.018, shell, 5);
    body.position.y = 0.035;
    const lid = rbox(0.36, 0.02, 0.22, 0.008, plastic('#2a2632', { roughness: 0.3 }), 4);
    lid.position.y = 0.072;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.008, 0.004), glow('#e5ca72', 1.3));
    stripe.position.set(0, 0.03, 0.141);

    const slotRim = rbox(0.18, 0.012, 0.06, 0.005, plastic('#121014'), 3);
    slotRim.position.set(0, 0.083, 0);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.004, 0.036), matte('#000'));
    slot.position.set(0, 0.088, 0);

    // power LED (red when empty, green when a cartridge is in)
    const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b30').multiplyScalar(4), toneMapped: false });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.007, 20, 12), ledMat);
    led.position.set(-0.16, 0.05, 0.141);

    for (const [x, c] of [[-0.12, '#9419ec'], [0.12, '#5a5560']]) {
        const b = rbox(0.05, 0.014, 0.032, 0.006, plastic(c, { roughness: 0.25, clearcoat: 1 }), 3);
        b.position.set(x, 0.087, 0.06);
        g.add(b);
    }
    for (const x of [-0.05, 0.05]) {
        const port = rbox(0.045, 0.022, 0.006, 0.004, matte('#050505'), 3);
        port.position.set(x, 0.033, 0.141);
        g.add(port);
    }

    g.add(body, lid, stripe, slotRim, slot, led);
    g.position.set(0, STAND_TOP, -0.38);
    shadows(g);
    const slotTop = new THREE.Vector3(0, STAND_TOP + 0.088, -0.38);
    // set the LED colour through this so it stays bright enough to glow
    led.setColor = (c) => ledMat.color.set(c).multiplyScalar(4);
    return { group: g, led, slotTop };
}

/* ---------------- Cartridge ---------------- */

export const CART = { w: 0.14, h: 0.16, d: 0.03 };

export function buildCartridge(game, labelTexture) {
    const g = new THREE.Group();
    const shellMat = plastic(game.color, {
        roughness: 0.45, clearcoat: 0.3,
        emissive: new THREE.Color(game.accent), emissiveIntensity: 0,
        bumpMap: noiseTex(3, 40), bumpScale: 0.25,
    });

    const body = rbox(CART.w, CART.h, CART.d, 0.008, shellMat, 4);
    // grip grooves near the top
    const grooveMat = plastic(new THREE.Color(game.color).multiplyScalar(0.55), { roughness: 0.6 });
    for (let i = 0; i < 4; i++) {
        const ridge = rbox(CART.w * 0.78, 0.004, CART.d + 0.003, 0.0018, grooveMat, 2);
        ridge.position.y = CART.h / 2 - 0.012 - i * 0.008;
        g.add(ridge);
    }
    // label recess + label
    const recess = rbox(CART.w * 0.9, CART.h * 0.66, 0.004, 0.003, grooveMat, 2);
    recess.position.set(0, -0.012, CART.d / 2 - 0.0005);
    const label = new THREE.Mesh(
        new THREE.PlaneGeometry(CART.w * 0.86, CART.h * 0.62),
        new THREE.MeshPhysicalMaterial({ map: labelTexture, roughness: 0.35, clearcoat: 0.5 })
    );
    label.position.set(0, -0.012, CART.d / 2 + 0.0018);
    // gold contacts on the bottom
    const pins = new THREE.Mesh(
        new THREE.BoxGeometry(CART.w * 0.7, 0.012, CART.d * 0.4),
        new THREE.MeshPhysicalMaterial({ color: '#d4af37', metalness: 1, roughness: 0.25 })
    );
    pins.position.y = -CART.h / 2 - 0.004;

    g.add(body, recess, label, pins);
    g.userData.shellMat = shellMat;
    return shadows(g);
}

/* ======================================================================
   Controller + hands
   Built with the controller's top face pointing +Y and its far edge at -Z,
   then tilted toward the camera in main.js.
   ====================================================================== */

// Outline of the controller seen from above (x = right, y = away from you)
function controllerOutline() {
    const s = new THREE.Shape();
    s.moveTo(0, 0.036);
    // left half
    s.bezierCurveTo(-0.03, 0.038, -0.062, 0.046, -0.084, 0.032);
    s.bezierCurveTo(-0.102, 0.018, -0.11, -0.01, -0.106, -0.036);
    s.bezierCurveTo(-0.102, -0.064, -0.084, -0.08, -0.065, -0.076);
    s.bezierCurveTo(-0.048, -0.072, -0.04, -0.052, -0.032, -0.036);
    s.bezierCurveTo(-0.022, -0.025, 0.022, -0.025, 0.032, -0.036);
    // right half (mirror)
    s.bezierCurveTo(0.04, -0.052, 0.048, -0.072, 0.065, -0.076);
    s.bezierCurveTo(0.084, -0.08, 0.102, -0.064, 0.106, -0.036);
    s.bezierCurveTo(0.11, -0.01, 0.102, 0.018, 0.084, 0.032);
    s.bezierCurveTo(0.062, 0.046, 0.03, 0.038, 0, 0.036);
    return s;
}

// Extrude a 2D shape into a smooth, bevelled slab lying flat (top face +Y), centred on y=0
function slab(shape, depth, bevel, bevelSegments = 8) {
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9,
        bevelSegments, curveSegments: 64,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -depth / 2, 0);
    geo.computeVertexNormals();
    return geo;
}

function crossShape(len, arm) {
    const a = arm / 2, l = len / 2;
    const pts = [[-a, l], [a, l], [a, a], [l, a], [l, -a], [a, -a], [a, -l], [-a, -l], [-a, -a], [-l, -a], [-l, a], [-a, a]];
    const s = new THREE.Shape();
    s.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => s.lineTo(...p));
    return s;
}

// A domed button made by spinning a profile (lathe)
function domeButton(radius, height, material) {
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(radius, 0), new THREE.Vector2(radius, height * 0.55)];
    for (let i = 1; i <= 10; i++) {
        const t = i / 10;
        pts.push(new THREE.Vector2(radius * Math.cos(t * Math.PI / 2) + 0.00001, height * 0.55 + height * 0.45 * Math.sin(t * Math.PI / 2)));
    }
    return new THREE.Mesh(new THREE.LatheGeometry(pts, 48), material);
}

function letterTexture(letter, color) {
    return canvasTex(64, 64, (ctx) => {
        ctx.fillStyle = color;
        ctx.font = 'bold 40px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(letter, 32, 35);
    }, { color: true });
}

/* ---- skin + hands ---- */

function skinMaterial() {
    return new THREE.MeshPhysicalMaterial({
        color: '#4a2c1d', roughness: 0.48, metalness: 0,
        sheen: 0.35, sheenColor: new THREE.Color('#a0624a'), sheenRoughness: 0.5,
        clearcoat: 0.15, clearcoatRoughness: 0.5,
        bumpMap: noiseTex(6, 50), bumpScale: 0.15,
    });
}

// a smooth stretched ball (palms, muscles)
function blob(material, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
    m.scale.set(sx, sy, sz);
    return m;
}

// One finger: a chain of joints. Each segment is a capsule pointing along +Z from its joint,
// and bending a joint is rotation.x (positive curls it downward).
function finger({ lengths, radius, material, nail }) {
    const joints = [];
    lengths.forEach((len, i) => {
        const r = radius * (1 - i * 0.08);
        const joint = new THREE.Group();
        const seg = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 12, 24), material);
        seg.rotation.x = Math.PI / 2;
        seg.position.z = len / 2;
        joint.add(seg);
        if (i > 0) {
            joint.position.z = lengths[i - 1];
            joints[i - 1].add(joint);
        }
        joints.push(joint);
    });
    if (nail) {
        const i = lengths.length - 1;
        const len = lengths[i];
        const r = radius * (1 - i * 0.08);
        const n = blob(nail, r * 0.78, r * 0.28, len * 0.42);
        n.position.set(0, r * 0.82, len * 0.62);
        n.rotation.x = -0.12;
        joints[i].add(n);
    }
    return { root: joints[0], joints };
}

// A smooth, tapered, rounded-end tube that follows a curve (thumbs, wrists).
// Built once; call update(points, radiusAt) to reshape it (used every frame for the thumbs).
function taperedTube(material, tubular = 40, radial = 22, cap = 7) {
    const rings = cap + tubular + 1 + cap;
    const perRing = radial + 1;
    const geo = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(new Float32Array(rings * perRing * 3), 3);
    position.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', position);
    const uv = new Float32Array(rings * perRing * 2);
    for (let r = 0; r < rings; r++) for (let j = 0; j < perRing; j++) {
        uv[(r * perRing + j) * 2] = j / radial;
        uv[(r * perRing + j) * 2 + 1] = r / (rings - 1);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const index = [];
    for (let r = 0; r < rings - 1; r++) for (let j = 0; j < radial; j++) {
        const a = r * perRing + j, b = a + perRing;
        index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;

    const c = new THREE.Vector3(), n = new THREE.Vector3(), bn = new THREE.Vector3(), v = new THREE.Vector3();
    let ri = 0;
    const ring = (center, N, B, radius) => {
        for (let j = 0; j <= radial; j++) {
            const a = (j / radial) * Math.PI * 2;
            v.copy(center).addScaledVector(N, Math.cos(a) * radius).addScaledVector(B, Math.sin(a) * radius);
            position.setXYZ(ri * perRing + j, v.x, v.y, v.z);
        }
        ri++;
    };

    mesh.update = (points, radiusAt) => {
        const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
        const frames = curve.computeFrenetFrames(tubular, false);
        ri = 0;
        // rounded start cap
        const r0 = radiusAt(0), p0 = curve.getPointAt(0), t0 = frames.tangents[0];
        for (let k = cap; k >= 1; k--) {
            const th = (k / cap) * Math.PI / 2;
            ring(c.copy(p0).addScaledVector(t0, -r0 * Math.sin(th)), frames.normals[0], frames.binormals[0], r0 * Math.cos(th) + 1e-5);
        }
        for (let i = 0; i <= tubular; i++) {
            const u = i / tubular;
            ring(curve.getPointAt(u), frames.normals[i], frames.binormals[i], radiusAt(u));
        }
        // rounded end cap
        const r1 = radiusAt(1), p1 = curve.getPointAt(1), t1 = frames.tangents[tubular];
        for (let k = 1; k <= cap; k++) {
            const th = (k / cap) * Math.PI / 2;
            ring(c.copy(p1).addScaledVector(t1, r1 * Math.sin(th)), frames.normals[tubular], frames.binormals[tubular], r1 * Math.cos(th) + 1e-5);
        }
        position.needsUpdate = true;
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
        mesh.curve = curve;
    };
    return mesh;
}

// smoothly interpolate between radius keyframes [[u, r], ...]
const radiusCurve = (keys) => (u) => {
    for (let i = 1; i < keys.length; i++) {
        if (u <= keys[i][0]) {
            const [u0, r0] = keys[i - 1], [u1, r1] = keys[i];
            const t = (u - u0) / (u1 - u0);
            return r0 + (r1 - r0) * (t * t * (3 - 2 * t));
        }
    }
    return keys[keys.length - 1][1];
};

function ribbedCuffTexture() {
    return canvasTex(256, 64, (ctx, w, h) => {
        for (let x = 0; x < w; x += 8) {
            const g = ctx.createLinearGradient(x, 0, x + 8, 0);
            g.addColorStop(0, '#202020');
            g.addColorStop(0.5, '#e0e0e0');
            g.addColorStop(1, '#202020');
            ctx.fillStyle = g;
            ctx.fillRect(x, 0, 8, h);
        }
    }, { repeat: [6, 1] });
}

export function buildController() {
    const root = new THREE.Group(); // tilted by input
    const pad = new THREE.Group();
    root.add(pad);

    /* ---- shell ---- */
    const DEPTH = 0.02, BEVEL = 0.008;
    const TOP = DEPTH / 2 + BEVEL;
    const shellMat = plastic('#24212b', { roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3, bumpMap: noiseTex(10, 26), bumpScale: 0.12 });
    pad.add(new THREE.Mesh(slab(controllerOutline(), DEPTH, BEVEL, 10), shellMat));

    // purple faceplates under the D-pad and the buttons
    const plateMat = plastic('#3b1466', { roughness: 0.3, clearcoat: 0.8 });
    for (const x of [-0.062, 0.062]) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.002, 64), plateMat);
        plate.position.set(x, TOP + 0.0002, 0.002);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0012, 12, 64), plastic('#151318'));
        ring.rotation.x = Math.PI / 2;
        ring.position.copy(plate.position);
        pad.add(plate, ring);
    }

    // centre logo
    const logo = canvasTex(512, 128, (ctx, w, h) => {
        ctx.fillStyle = '#e5ca72';
        ctx.font = 'bold 54px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LEWIS', w / 2, h / 2 + 4);
    }, { color: true });
    const logoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.009), new THREE.MeshStandardMaterial({ map: logo, transparent: true, roughness: 0.4, metalness: 0.6 }));
    logoPlane.rotation.x = -Math.PI / 2;
    logoPlane.position.set(0, TOP + 0.0003, -0.022);
    pad.add(logoPlane);
    const trim = new THREE.Mesh(new THREE.CapsuleGeometry(0.0008, 0.11, 4, 8), glow('#e5ca72', 1.2));
    trim.rotation.z = Math.PI / 2;
    trim.position.set(0, TOP - 0.004, -0.0395);
    pad.add(trim);

    // power LED
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 16, 12), glow('#9419ec', 5));
    led.position.set(0, TOP + 0.0004, 0.012);
    pad.add(led);

    /* ---- D-pad ---- */
    const dpad = new THREE.Group();
    const dMat = plastic('#111014', { roughness: 0.35, clearcoat: 0.7 });
    dpad.add(new THREE.Mesh(slab(crossShape(0.034, 0.0115), 0.003, 0.0016, 5), dMat));
    // arrow dimples
    for (const [x, z, r] of [[0, -0.012, 0], [0, 0.012, Math.PI], [-0.012, 0, Math.PI / 2], [0.012, 0, -Math.PI / 2]]) {
        const tri = new THREE.Mesh(new THREE.CircleGeometry(0.0028, 3), matte('#2c2a31'));
        tri.rotation.set(-Math.PI / 2, 0, r + Math.PI / 2);
        tri.position.set(x, 0.0032, z);
        dpad.add(tri);
    }
    const dimple = new THREE.Mesh(new THREE.CircleGeometry(0.003, 32), matte('#2c2a31'));
    dimple.rotation.x = -Math.PI / 2;
    dimple.position.y = 0.0032;
    dpad.add(dimple);
    dpad.position.set(-0.062, TOP + 0.002, 0.002);
    pad.add(dpad);

    /* ---- face buttons (diamond: X top, A right, B bottom, Y left) ---- */
    const buttons = {};
    const faceBtn = (name, color, x, z, letterColor) => {
        const b = domeButton(0.0072, 0.0055, plastic(color, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }));
        b.position.set(x, TOP + 0.0002, z);
        const letter = new THREE.Mesh(
            new THREE.CircleGeometry(0.0045, 24),
            new THREE.MeshBasicMaterial({ map: letterTexture(name.toUpperCase(), letterColor), transparent: true, depthWrite: false })
        );
        letter.rotation.x = -Math.PI / 2;
        letter.position.y = 0.0057;
        b.add(letter);
        b.userData.rest = b.position.y;
        pad.add(b);
        buttons[name] = b;
    };
    const BX = 0.062, BZ = 0.002, D = 0.014;
    faceBtn('a', '#e5ca72', BX + D, BZ, '#3b2a00');
    faceBtn('b', '#9419ec', BX, BZ + D, '#f3e6ff');
    faceBtn('x', '#b07ce6', BX, BZ - D, '#2a0a4a');
    faceBtn('y', '#c9a94c', BX - D, BZ, '#3b2a00');

    /* ---- start / select pills ---- */
    const pillMat = plastic('#55505e', { roughness: 0.55, clearcoat: 0.2 });
    const pill = (x) => {
        const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.0028, 0.009, 8, 16), pillMat);
        p.rotation.set(0, 0.55, Math.PI / 2);
        p.position.set(x, TOP + 0.001, -0.004);
        p.userData.rest = p.position.y;
        pad.add(p);
        return p;
    };
    pill(-0.014);
    buttons.start = pill(0.014);
    const words = canvasTex(512, 64, (ctx, w, h) => {
        ctx.fillStyle = '#8d8696';
        ctx.font = 'bold 30px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('SELECT', w * 0.25, h / 2);
        ctx.fillText('START', w * 0.75, h / 2);
    }, { color: true });
    const wordPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.006), new THREE.MeshBasicMaterial({ map: words, transparent: true, depthWrite: false }));
    wordPlane.rotation.x = -Math.PI / 2;
    wordPlane.position.set(0, TOP + 0.0003, 0.006);
    pad.add(wordPlane);

    /* ---- shoulder buttons ---- */
    for (const s of [-1, 1]) {
        const bumper = rbox(0.042, 0.012, 0.014, 0.005, plastic('#4a1a7a', { roughness: 0.3, clearcoat: 0.8 }), 4);
        bumper.position.set(s * 0.062, 0.003, -0.039);
        bumper.rotation.y = s * 0.2;
        pad.add(bumper);
    }

    /* ---- hands ---- */
    const skin = skinMaterial();
    const nailMat = new THREE.MeshPhysicalMaterial({ color: '#a8796a', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 });
    const sleeveMat = new THREE.MeshPhysicalMaterial({
        color: '#2f1050', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#9a5ad8'), sheenRoughness: 0.8,
        bumpMap: ribbedCuffTexture(), bumpScale: 1.2, side: THREE.DoubleSide,
    });
    const thumbs = {};

    const THUMB_RADIUS = radiusCurve([[0, 0.0165], [0.35, 0.0125], [0.78, 0.0097], [1, 0.0091]]);
    const up = new THREE.Vector3(0, 1, 0);

    for (const s of [-1, 1]) {
        const hand = new THREE.Group();
        pad.add(hand);

        // one smooth palm wrapped round the outside of the grip
        const palm = blob(skin, 0.038, 0.024, 0.058);
        palm.position.set(s * 0.09, -0.007, 0.07);
        palm.rotation.set(0.12, s * 0.32, -s * 0.38);
        hand.add(palm);

        // thumb: a tapered, curved tube rebuilt every frame as it reaches for a button
        const thumbMesh = taperedTube(skin);
        hand.add(thumbMesh);
        const nail = blob(nailMat, 0.0068, 0.0022, 0.0085);
        hand.add(nail);
        thumbs[s < 0 ? 'left' : 'right'] = { mesh: thumbMesh, nail, side: s };

        // index finger resting on the shoulder button
        const index = finger({ lengths: [0.03, 0.022, 0.017], radius: 0.0084, material: skin, nail: nailMat });
        index.root.position.set(s * 0.104, -0.002, 0.03);
        index.root.rotation.set(-0.12, Math.PI + s * 0.38, 0);
        index.joints[1].rotation.x = 0.5;
        index.joints[2].rotation.x = 0.4;
        hand.add(index.root);

        // other fingers curled under the grip
        [0.042, 0.06, 0.077].forEach((z, i) => {
            const f = finger({ lengths: [0.026 - i * 0.002, 0.019, 0.015], radius: 0.0084 - i * 0.0006, material: skin, nail: nailMat });
            f.root.position.set(s * 0.112, -0.016, z);
            f.root.rotation.set(0, -s * Math.PI / 2, s * 0.15);
            f.joints[0].rotation.x = 0.55;
            f.joints[1].rotation.x = 0.85;
            f.joints[2].rotation.x = 0.6;
            hand.add(f.root);
        });

        // wrist: a tapered tube from the palm back toward you
        const wristPts = [
            new THREE.Vector3(s * 0.092, -0.008, 0.09),
            new THREE.Vector3(s * 0.104, -0.026, 0.14),
            new THREE.Vector3(s * 0.116, -0.048, 0.19),
        ];
        const wrist = taperedTube(skin, 16, 28, 4);
        wrist.update(wristPts, radiusCurve([[0, 0.03], [0.5, 0.025], [1, 0.024]]));
        hand.add(wrist);

        // ribbed hoodie cuff + sleeve, lined up with the wrist
        const dir = wristPts[2].clone().sub(wristPts[1]).normalize();
        const cuff = new THREE.Group();
        cuff.position.copy(wristPts[2]).addScaledVector(dir, 0.012);
        cuff.quaternion.setFromUnitVectors(up, dir);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 48, 1, true), sleeveMat);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0065, 16, 48), sleeveMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = -0.025; // wrist end
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.042, 0.26, 40, 1, true), new THREE.MeshPhysicalMaterial({
            color: '#2f1050', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#9a5ad8'), sheenRoughness: 0.8, side: THREE.DoubleSide,
        }));
        sleeve.position.y = 0.15; // runs back toward you
        cuff.add(band, rim, sleeve);
        hand.add(cuff);
    }

    shadows(root);
    // the thumbs change shape every frame, so they skip shadow casting (avoids flickery streaks)
    for (const t of Object.values(thumbs)) {
        t.mesh.castShadow = t.nail.castShadow = false;
        t.mesh.receiveShadow = false;
    }

    /* ---- posing: called every frame from main.js ---- */
    // Bend a thumb from its base in the palm, over the knuckle, down onto `local` (a button)
    const K = new THREE.Vector3(), M = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3();
    const tan = new THREE.Vector3(), nUp = new THREE.Vector3(), side = new THREE.Vector3(), basis = new THREE.Matrix4();
    function aim(thumb, local, press) {
        const s = thumb.side;
        B.set(s * 0.082, -0.002, 0.092);
        K.set(s * 0.07, 0.02 - press * 0.002, 0.06);
        T.copy(local).add(new THREE.Vector3(0, 0.0065 - press * 0.0032, 0.003));
        M.lerpVectors(K, T, 0.55).add(new THREE.Vector3(0, 0.007 - press * 0.003, 0));
        thumb.mesh.update([B.clone(), K.clone(), M.clone(), T.clone()], THUMB_RADIUS);

        // nail sits on top of the tip, lined up with the thumb
        const curve = thumb.mesh.curve;
        curve.getTangentAt(0.9, tan);
        nUp.set(0, 1, 0).addScaledVector(tan, -tan.y).normalize();
        side.crossVectors(nUp, tan).normalize();
        basis.makeBasis(side, nUp, tan);
        thumb.nail.quaternion.setFromRotationMatrix(basis);
        curve.getPointAt(0.9, thumb.nail.position).addScaledVector(nUp, THUMB_RADIUS(0.9) * 0.86);
    }

    const target = new THREE.Vector3();
    function update(h) {
        dpad.rotation.z = -h.dir.x * 0.22 * h.dpadPress;
        dpad.rotation.x = h.dir.y * 0.22 * h.dpadPress;
        aim(thumbs.left, target.set(dpad.position.x + h.dir.x * 0.011 * h.dpadPress, TOP, dpad.position.z), h.dpadPress);

        const btn = buttons[h.rightTarget] || buttons.a;
        for (const b of Object.values(buttons)) {
            b.position.y = b.userData.rest - (b === btn ? 0.0025 * h.rightPress : 0);
        }
        aim(thumbs.right, target.set(btn.position.x, TOP, btn.position.z), h.rightPress);
    }

    return { root, pad, dpad, buttons, thumbs, TOP, update };
}
