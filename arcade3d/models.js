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
        const x = [-2.25, -1.85, 1.85, 2.25, -1.45, 1.45][i] ?? 0;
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

// "Cosmic being" skin: glossy black with a drifting starfield/nebula seen *through* the hands
// (sampled in screen space, so it looks like a window into space) and a purple/gold rim glow.
function cosmicTexture() {
    return canvasTex(1024, 1024, (ctx, w, h) => {
        ctx.fillStyle = '#020106';
        ctx.fillRect(0, 0, w, h);
        // soft nebula clouds (drawn 3x3 so the texture tiles seamlessly)
        const clouds = [
            ['rgba(148,25,236,0.4)', 0.25, 0.3, 0.35], ['rgba(60,90,255,0.3)', 0.7, 0.65, 0.3],
            ['rgba(229,202,114,0.18)', 0.55, 0.2, 0.22], ['rgba(177,75,224,0.25)', 0.15, 0.8, 0.28],
            ['rgba(40,10,90,0.6)', 0.85, 0.15, 0.32],
        ];
        for (const [color, cx, cy, r] of clouds) {
            for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
                const x = (cx + ox) * w, y = (cy + oy) * h, rr = r * w;
                const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
                g.addColorStop(0, color);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
            }
        }
        // stars: lots of tiny ones, a few bright ones with a glow
        for (let i = 0; i < 1400; i++) {
            const x = Math.random() * w, y = Math.random() * h;
            const b = Math.random();
            ctx.fillStyle = `rgba(255,${235 + Math.random() * 20},${220 + Math.random() * 35},${0.35 + b * 0.65})`;
            ctx.fillRect(x, y, b > 0.92 ? 2 : 1, b > 0.92 ? 2 : 1);
        }
        for (let i = 0; i < 40; i++) {
            const x = Math.random() * w, y = Math.random() * h, r = 4 + Math.random() * 8;
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.25, i % 3 ? 'rgba(200,170,255,0.6)' : 'rgba(255,230,160,0.6)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }, { color: true });
}

function skinMaterial() {
    const mat = new THREE.MeshPhysicalMaterial({
        color: '#030206', roughness: 0.3, metalness: 0,
        clearcoat: 0.8, clearcoatRoughness: 0.2,
        sheen: 0.2, sheenColor: new THREE.Color('#6b2bb3'), sheenRoughness: 0.4,
        emissive: '#ffffff', emissiveIntensity: 1.25, emissiveMap: cosmicTexture(),
    });
    const uniforms = {
        uTime: { value: 0 },
        uResY: { value: 900 },
        uRim: { value: new THREE.Color('#9b4dff') },
        uRim2: { value: new THREE.Color('#e5ca72') },
    };
    mat.userData.cosmic = uniforms;
    mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform float uTime;
                uniform float uResY;
                uniform vec3 uRim;
                uniform vec3 uRim2;`)
            .replace('#include <emissivemap_fragment>', `
                // starfield in screen space, slowly drifting
                vec2 suv = gl_FragCoord.xy / uResY * 0.85 + vec2(uTime * 0.008, uTime * 0.003);
                vec3 space = texture2D(emissiveMap, suv).rgb;
                // a second, larger layer moving the other way for depth
                space += texture2D(emissiveMap, suv * 0.45 + vec2(-uTime * 0.004, 0.37)).rgb * 0.45;
                totalEmissiveRadiance *= space;
                // glowing rim on the edges of the hands (purple fading to gold)
                vec3 nN = normal / max(length(normal), 1e-5);            // safe normalize (no NaN)
                vec3 vV = vViewPosition / max(length(vViewPosition), 1e-5);
                float fres = pow(clamp(1.0 - abs(dot(nN, vV)), 0.0, 1.0), 3.2);
                totalEmissiveRadiance += mix(uRim, uRim2, 0.5 + 0.5 * sin(uTime * 0.6)) * fres * 0.5;
            `);
    };
    return mat;
}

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

export function buildController(handModels) {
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

    /* ---- hands ----
       Real rigged hand models (assets/models/hands, WebXR generic-hand, MIT).
       Joint convention: each joint's -Z runs along the finger, +Y faces out of the back of the hand,
       so curling a finger is a negative rotation about the joint's X axis. */
    const skin = skinMaterial();
    const sleeveMat = new THREE.MeshPhysicalMaterial({
        color: '#2f1050', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#9a5ad8'), sheenRoughness: 0.8,
        bumpMap: ribbedCuffTexture(), bumpScale: 1.2, side: THREE.DoubleSide,
    });
    const sleeveBodyMat = new THREE.MeshPhysicalMaterial({
        color: '#2f1050', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#9a5ad8'), sheenRoughness: 0.8, side: THREE.DoubleSide,
    });

    // Pose settings (right hand; the left hand is the mirror image). Tweakable while testing.
    const HAND = {
        scale: 1.15,                      // the controller is bigger than a real one, so the hands are too
        fingers: [-0.4, -0.4, -0.82],     // direction the fingers point before curling
        back: [0.7, 0.6, 0.3],            // direction the back of the hand faces (up toward you, like a real grip)
        // each hand is positioned so its relaxed thumb tip rests here (left: D-pad, right: button diamond)
        anchor: [0.062, 0, 0.002],
        restFlex: 0.25,                   // how bent the thumb is when resting
        maxFlex: 0.9,
        curl: {                           // radians per joint: [proximal, intermediate, distal]
            index: [-0.6, -0.7, -0.35],
            middle: [-1.2, -1.2, -0.6],
            ring: [-1.2, -1.2, -0.6],
            pinky: [-1.25, -1.15, -0.55],
        },
        spread: { index: 0.05, middle: 0, ring: -0.05, pinky: -0.12 },
        thumbLift: [0, 0.0055, 0.004],    // thumb pad rests this far above the button
    };

    const FINGERS = ['index', 'middle', 'ring', 'pinky'];
    const SEGS = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'];
    const hands = {};

    if (handModels) {
        for (const [side, model] of Object.entries(handModels)) {
            const s = side === 'left' ? -1 : 1;
            const holder = new THREE.Group();
            holder.add(model);
            pad.add(holder);

            const bones = {};
            model.traverse((o) => {
                if (o.isSkinnedMesh) {
                    o.material = skin;
                    o.frustumCulled = false;
                    o.castShadow = true;
                    o.receiveShadow = true;
                }
                if (/finger|thumb|wrist/.test(o.name)) bones[o.name] = o;
            });

            // In these files every joint hangs straight off the root, so bending one knuckle wouldn't
            // carry the rest of the finger with it. Re-link them into proper chains (keeping their
            // positions): wrist -> metacarpal -> proximal -> intermediate -> distal -> tip.
            model.updateMatrixWorld(true);
            const chains = [
                ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
                ...FINGERS.map((f) => ['metacarpal', ...SEGS, 'tip'].map((seg) => `${f}-finger-${seg}`)),
            ];
            for (const chain of chains) {
                let parent = bones.wrist;
                for (const name of chain) {
                    if (!bones[name] || !parent) continue;
                    parent.attach(bones[name]);
                    parent = bones[name];
                }
            }
            for (const b of Object.values(bones)) b.userData.rest = b.quaternion.clone();

            // hoodie cuff + sleeve over the wrist
            const cuff = new THREE.Group();
            const band = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.05, 48, 1, true), sleeveMat);
            const rim = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0062, 16, 48), sleeveMat);
            rim.rotation.x = Math.PI / 2;
            rim.position.y = -0.025;
            const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.16, 40, 1, true), sleeveBodyMat);
            sleeve.position.y = 0.1;
            cuff.add(band, rim, sleeve);
            pad.add(cuff);

            hands[side] = { s, holder, model, bones, cuff };
        }
    }

    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
    const m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
    const xAxis = new THREE.Vector3(1, 0, 0), yAxis = new THREE.Vector3(0, 1, 0), zAxis = new THREE.Vector3(0, 0, 1);

    // Place a hand: build its rotation from the "fingers" and "back" directions, then move it so the
    // palm lands on HAND.palm. Mirrored across X for the left hand.
    function placeHand(h) {
        const { s, holder, bones, cuff } = h;
        const F = v1.set(HAND.fingers[0] * s, HAND.fingers[1], HAND.fingers[2]).normalize();
        const Bk = v2.set(HAND.back[0] * s, HAND.back[1], HAND.back[2]);
        Bk.addScaledVector(F, -Bk.dot(F)).normalize();
        const T = v3.crossVectors(Bk, F);
        // model axes -> controller axes. Right hand: X = back, Y = -fingers, Z = -(thumb side).
        // Left hand model faces the other way along X.
        if (s > 0) m4.makeBasis(Bk, F.clone().negate(), T.clone().negate());
        else m4.makeBasis(Bk.clone().negate(), F.clone().negate(), T.clone());
        holder.quaternion.setFromRotationMatrix(m4);
        holder.scale.setScalar(HAND.scale);
        holder.position.set(0, 0, 0);
        holder.updateMatrixWorld(true);

        // shift the hand so its relaxed thumb tip rests on the anchor (D-pad / button diamond)
        for (const b of Object.values(bones)) b.quaternion.copy(b.userData.rest);
        setThumbFlex(h, HAND.restFlex);
        holder.updateMatrixWorld(true);
        const tipNow = pad.worldToLocal(bones['thumb-tip'].getWorldPosition(new THREE.Vector3()));
        holder.position.set(HAND.anchor[0] * s, TOP + HAND.anchor[1], HAND.anchor[2])
            .add(new THREE.Vector3().fromArray(HAND.thumbLift)).sub(tipNow);
        holder.updateMatrixWorld(true);

        // cuff follows the wrist, pointing back up the arm
        const wrist = bones.wrist;
        const wp = pad.worldToLocal(wrist.getWorldPosition(new THREE.Vector3()));
        const armDir = F.clone().negate();
        cuff.position.copy(wp).addScaledVector(armDir, 0.012);
        cuff.quaternion.setFromUnitVectors(yAxis, armDir);
    }

    // Reset every joint to its rest pose, then curl the fingers round the grip
    function curlFingers(h) {
        for (const b of Object.values(h.bones)) b.quaternion.copy(b.userData.rest);
        for (const f of FINGERS) {
            const c = HAND.curl[f];
            SEGS.forEach((seg, i) => {
                const bone = h.bones[`${f}-finger-${seg}`];
                if (!bone) return;
                bone.quaternion.multiply(q1.setFromAxisAngle(xAxis, c[i]));
                if (i === 0 && HAND.spread[f]) bone.quaternion.multiply(q1.setFromAxisAngle(yAxis, HAND.spread[f] * h.s));
            });
        }
    }

    // Thumb reaching: swing the whole thumb from its base so it points at the button, then bend the
    // two knuckles just enough that the tip lands on it (no twisting, so the skin never crumples)
    const jp = new THREE.Vector3(), tp = new THREE.Vector3(), goal = new THREE.Vector3();
    const dA = new THREE.Vector3(), dB = new THREE.Vector3(), qa = new THREE.Quaternion(), qp = new THREE.Quaternion();
    function setThumbFlex(h, f) {
        const prox = h.bones['thumb-phalanx-proximal'], dist = h.bones['thumb-phalanx-distal'];
        prox.quaternion.copy(prox.userData.rest).multiply(q1.setFromAxisAngle(xAxis, -f * 0.9));
        dist.quaternion.copy(dist.userData.rest).multiply(q1.setFromAxisAngle(xAxis, -f * 1.1));
    }
    function aimThumbBase(h) {
        const meta = h.bones['thumb-metacarpal'], tip = h.bones['thumb-tip'];
        meta.updateMatrixWorld(true);
        meta.getWorldPosition(jp);
        tip.getWorldPosition(tp);
        dA.subVectors(tp, jp).normalize();
        dB.subVectors(goal, jp).normalize();
        qa.setFromUnitVectors(dA, dB);
        meta.getWorldQuaternion(q2).premultiply(qa);
        meta.parent.getWorldQuaternion(qp).invert();
        meta.quaternion.copy(qp.multiply(q2));
        meta.updateMatrixWorld(true);
    }
    function reachThumb(h, targetLocal) {
        const meta = h.bones['thumb-metacarpal'], tip = h.bones['thumb-tip'];
        if (!meta || !tip) return;
        pad.localToWorld(goal.copy(targetLocal));
        meta.getWorldPosition(jp);
        const want = jp.distanceTo(goal);
        // bisection on how much to bend: more bend = shorter reach
        let lo = 0, hi = HAND.maxFlex;
        for (let i = 0; i < 10; i++) {
            const f = (lo + hi) / 2;
            setThumbFlex(h, f);
            meta.updateMatrixWorld(true);
            tip.getWorldPosition(tp);
            if (tp.distanceTo(jp) > want) lo = f; else hi = f;
        }
        setThumbFlex(h, (lo + hi) / 2);
        aimThumbBase(h);
        aimThumbBase(h);
    }

    function poseHands() {
        for (const h of Object.values(hands)) {
            placeHand(h);
            curlFingers(h);
            h.holder.updateMatrixWorld(true);
        }
    }
    shadows(root);
    poseHands();

    /* ---- posing: called every frame from main.js ---- */
    const target = new THREE.Vector3();
    const lift = new THREE.Vector3();
    function update(h) {
        if (skin.userData.cosmic) {
            skin.userData.cosmic.uTime.value = h.time || 0;
            skin.userData.cosmic.uResY.value = h.resY || 900;
        }
        dpad.rotation.z = -h.dir.x * 0.22 * h.dpadPress;
        dpad.rotation.x = h.dir.y * 0.22 * h.dpadPress;

        const btn = buttons[h.rightTarget] || buttons.a;
        for (const b of Object.values(buttons)) {
            b.position.y = b.userData.rest - (b === btn ? 0.0025 * h.rightPress : 0);
        }

        for (const hand of Object.values(hands)) curlFingers(hand);
        pad.updateMatrixWorld(true);
        if (HAND.noIK) return; // testing switch: skip thumb reaching
        if (hands.left) {
            lift.fromArray(HAND.thumbLift).y -= 0.004 * h.dpadPress;
            target.set(dpad.position.x + h.dir.x * 0.011 * h.dpadPress, TOP, dpad.position.z).add(lift);
            reachThumb(hands.left, target);
        }
        if (hands.right) {
            lift.fromArray(HAND.thumbLift).y -= 0.004 * h.rightPress;
            target.set(btn.position.x, TOP, btn.position.z).add(lift);
            reachThumb(hands.right, target);
        }
    }

    const thumbs = hands; // kept for main.js compatibility
    return { root, pad, dpad, buttons, thumbs, TOP, update, hands, HAND, poseHands };
}
