// main.js — Lewis's Vibe Arcade in 3D (first person).
//
// How it plays:
//   ◀ ▶ (D-pad / arrow keys)  flip through games on the TV menu; that cartridge lifts off the shelf
//   A   (Enter / Space / Z)    slide the cartridge into the console
//   START (Enter / S)          once it's in, go to the game's site
//   B   (Esc / Backspace / X)  eject the cartridge
// You can also click a cartridge to load it and click the TV to press start,
// use a real gamepad, or the on-screen buttons on touch screens.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GAMES } from './games.js?v=6';
import { loadImage, makeLabelTexture, makeNeonTexture, TVScreen, PIXEL_FONT } from './textures.js?v=5';
import { buildRoom, buildStand, buildTV, buildConsole, buildCartridge, buildController, CART, STAND_TOP } from './models.js?v=8';

const $ = (id) => document.getElementById(id);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Setup ---------------- */

let renderer;
try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (e) {
    $('loading').classList.add('hidden');
    $('no-webgl').classList.remove('hidden');
    throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
$('stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07050b');
scene.fog = new THREE.Fog('#07050b', 3, 9);

// soft studio reflections on the plastic, chrome and glass
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.14;

const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 30);
const EYE = new THREE.Vector3(0, 1.0, 1.0);
const LOOK = new THREE.Vector3(0, 0.82, -0.6);
camera.position.copy(EYE);
scene.add(camera);

// post-processing: bloom makes the TV, neon and LEDs glow
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// Safety pass before the bloom: some GPUs (notably Apple's) occasionally produce invalid pixels
// (NaN/Infinity). Bloom blurs those into flashing black boxes, so replace them with safe values first.
composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse;
        varying vec2 vUv;
        // NaN fails every comparison, so it falls through to 0; Infinity is capped
        float safe(float x) { return (x >= 0.0 && x < 16.0) ? x : (x >= 16.0 ? 16.0 : 0.0); }
        void main() {
            vec4 c = texture2D(tDiffuse, vUv);
            gl_FragColor = vec4(safe(c.r), safe(c.g), safe(c.b), 1.0);
        }`,
}));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.35, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// wait for the pixel font so canvas text isn't drawn in a fallback font
await Promise.race([
    document.fonts.load(`20px ${PIXEL_FONT}`),
    new Promise((r) => setTimeout(r, 2500)),
]);
const images = await Promise.all(GAMES.map((g) => loadImage(g.thumb)));

// rigged hand models (if they fail to load, you just see the controller)
const gltf = new GLTFLoader();
const [leftHand, rightHand] = await Promise.all(
    ['left', 'right'].map((side) => gltf.loadAsync(`./assets/models/hands/${side}.glb`).catch(() => null))
);
const handModels = leftHand && rightHand ? { left: leftHand.scene, right: rightHand.scene } : null;

/* ---------------- Build the world ---------------- */

const posterTextures = images.map((img) => {
    const t = new THREE.Texture(img || undefined);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = !!img;
    t.repeat.set(0.45, 1);       // crop a tall slice out of the wide thumbnail
    t.offset.set(0.275, 0);
    return t;
});
buildRoom(scene, { neonTexture: makeNeonTexture("LEWIS'S VIBE ARCADE"), posterTextures });
scene.add(buildStand());

const tvScreen = new TVScreen();
const tv = buildTV(tvScreen.texture);
scene.add(tv.group);

const consoleBox = buildConsole();
scene.add(consoleBox.group);

// cartridges stand on the stand, either side of the console (one spot per game)
const PHONE = window.innerWidth / window.innerHeight < 0.9;
// phones see less of the stand, so the right-hand cartridges fan out, overlapping a little
// three cartridges each side of the console (staggered toward you on narrow phone screens)
const SHELF_X = PHONE ? [-0.45, -0.36, -0.27, 0.27, 0.36, 0.45] : [-0.62, -0.46, -0.3, 0.3, 0.46, 0.62];
const SHELF_Z = PHONE ? [0.072, 0.036, 0, 0, 0.036, 0.072] : [];
const carts = GAMES.map((game, i) => {
    const mesh = buildCartridge(game, makeLabelTexture(game, images[i]));
    const rest = new THREE.Vector3(SHELF_X[i] ?? 0, STAND_TOP + CART.h / 2 + 0.006, -0.42 + (SHELF_Z[i] ?? 0));
    const restRotY = Math.atan2(EYE.x - rest.x, EYE.z - rest.z) * 0.8; // turned toward you
    mesh.position.copy(rest);
    mesh.rotation.y = restRotY;
    mesh.userData.index = i;
    mesh.traverse((o) => (o.userData.cartIndex = i));
    scene.add(mesh);
    return { mesh, rest, restRotY, lift: 0 };
});
const slotPos = consoleBox.slotTop.clone().add(new THREE.Vector3(0, CART.h / 2 - 0.045, 0));

const ctrl = buildController(handModels);
camera.add(ctrl.root);
const CTRL_TILT = 0.82; // tilt the controller so you see its top face

/* ---------------- Layout / resize ---------------- */

function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const aspect = w / h;
    renderer.setSize(w, h);
    composer.setSize(w, h);
    composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    camera.aspect = aspect;
    // keep at least ~56° visible side to side on narrow screens
    const minH = THREE.MathUtils.degToRad(56);
    const vNeeded = 2 * Math.atan(Math.tan(minH / 2) / aspect);
    camera.fov = Math.min(80, Math.max(50, THREE.MathUtils.radToDeg(vNeeded)));
    camera.updateProjectionMatrix();

    // put the controller at the bottom of the view and shrink it on narrow screens
    const depth = 0.42;
    const halfH = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfW = halfH * aspect;
    const portrait = aspect < 0.9;
    const s = Math.min(0.74, (halfW * (portrait ? 1.7 : 1.2)) / 0.34);
    ctrl.root.scale.setScalar(s);
    // on tall phone screens, lift the hands up so they sit above the touch buttons
    const y = portrait ? -halfH * 0.36 : -halfH + 0.115 * s;
    ctrl.root.position.set(0, y, -depth);
    ctrl.root.userData.baseY = ctrl.root.position.y;
}
window.addEventListener('resize', resize);
resize();

/* ---------------- Tiny animation helper ---------------- */

const tweens = [];
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function tween(duration, update, done) {
    tweens.push({ t: 0, duration, update, done });
}
function runTweens(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
        const tw = tweens[i];
        tw.t = Math.min(1, tw.t + dt / tw.duration);
        tw.update(ease(tw.t), tw.t);
        if (tw.t >= 1) {
            tweens.splice(i, 1);
            tw.done?.();
        }
    }
}

/* ---------------- Game state ---------------- */

// state: 'menu' | 'inserting' | 'loaded' | 'ejecting' | 'starting'
let state = 'menu';
let sel = 0;
let inserted = -1;
let startT = 0;
let queued = null; // an action to run after an eject finishes

function setSelection(i) {
    sel = (i + GAMES.length) % GAMES.length;
    updateInfo();
}

let denied = 0; // seconds left on the "can't play this one yet" message

function insert(i) {
    if (state !== 'menu') return;
    setSelection(i);
    if (GAMES[i].shelved) {
        denied = 1.4;
        return;
    }
    state = 'inserting';
    inserted = i;
    const c = carts[i];
    const from = c.mesh.position.clone();
    const fromRot = c.mesh.rotation.y;
    const above = slotPos.clone().add(new THREE.Vector3(0, 0.16, 0.06));
    tween(0.9, (e, raw) => {
        if (raw < 0.65) {
            const k = ease(raw / 0.65);
            c.mesh.position.lerpVectors(from, above, k);
            c.mesh.position.y += Math.sin(k * Math.PI) * 0.06;
            c.mesh.rotation.y = THREE.MathUtils.lerp(fromRot, 0, k);
        } else {
            const k = ease((raw - 0.65) / 0.35);
            c.mesh.position.lerpVectors(above, slotPos, k);
            c.mesh.rotation.y = 0;
        }
    }, () => {
        consoleBox.led.setColor('#3bff6b');
        tv.glow.color.set(GAMES[i].accent);
        state = 'loaded';
        updateInfo();
    });
}

function eject(then) {
    if (state !== 'loaded') return;
    state = 'ejecting';
    queued = then || null;
    const c = carts[inserted];
    const from = c.mesh.position.clone();
    const above = slotPos.clone().add(new THREE.Vector3(0, 0.16, 0.06));
    consoleBox.led.setColor('#ff3b30');
    tv.glow.color.set('#8fa8ff');
    tween(0.8, (e, raw) => {
        if (raw < 0.35) {
            c.mesh.position.lerpVectors(from, above, ease(raw / 0.35));
        } else {
            const k = ease((raw - 0.35) / 0.65);
            c.mesh.position.lerpVectors(above, c.rest, k);
            c.mesh.position.y += Math.sin(k * Math.PI) * 0.06;
            c.mesh.rotation.y = THREE.MathUtils.lerp(0, c.restRotY, k);
        }
    }, () => {
        inserted = -1;
        state = 'menu';
        updateInfo();
        const next = queued;
        queued = null;
        next?.();
    });
}

function pressStart() {
    if (state !== 'loaded') return;
    state = 'starting';
    startT = 0;
    $('fade').classList.add('on');
    const game = GAMES[inserted];
    setTimeout(() => (window.location.href = game.url), 1300);
}

// One entry point for every input source
function input(action) {
    animateHands(action);
    if (state === 'menu') {
        if (action === 'left') setSelection(sel - 1);
        if (action === 'right') setSelection(sel + 1);
        if (action === 'a' || action === 'start') insert(sel);
    } else if (state === 'loaded') {
        if (action === 'a' || action === 'start') pressStart();
        if (action === 'b') eject();
        if (action === 'left') eject(() => setSelection(sel - 1));
        if (action === 'right') eject(() => setSelection(sel + 1));
    }
}

/* ---------------- Hands + controller animation ---------------- */

const hand = {
    tiltX: 0, tiltZ: 0,          // controller rocking
    dir: new THREE.Vector2(),    // D-pad direction being pressed
    dpadPress: 0,
    rightTarget: 'a',            // which button the right thumb hovers over
    rightPress: 0,
};

function animateHands(action) {
    if (action === 'left' || action === 'right') {
        const s = action === 'left' ? -1 : 1;
        hand.dir.set(s, 0);
        hand.dpadPress = 1;
        hand.tiltZ = -s * 0.12;
    } else {
        hand.rightTarget = action;
        hand.rightPress = 1;
        hand.tiltX = action === 'start' ? 0.05 : 0.09;
    }
}

const tmpV = new THREE.Vector3();

const drawSize = new THREE.Vector2();

function updateHands(dt, time) {
    const k = 1 - Math.exp(-dt * 10);
    hand.tiltX += (0 - hand.tiltX) * k;
    hand.tiltZ += (0 - hand.tiltZ) * k;
    hand.dpadPress += (0 - hand.dpadPress) * (1 - Math.exp(-dt * 7));
    hand.rightPress += (0 - hand.rightPress) * (1 - Math.exp(-dt * 7));

    const bob = reduceMotion ? 0 : Math.sin(time * 1.6) * 0.004;
    ctrl.root.position.y = ctrl.root.userData.baseY + bob;
    ctrl.root.rotation.set(CTRL_TILT + hand.tiltX, 0, hand.tiltZ);
    ctrl.root.updateMatrixWorld(true);
    hand.time = time;
    hand.resY = renderer.getDrawingBufferSize(drawSize).y;
    ctrl.update(hand); // D-pad rock, button presses, thumbs, cosmic skin (models.js)
}

/* ---------------- Keyboard ---------------- */

const KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Enter: 'start', KeyS: 'start',
    Space: 'a', KeyZ: 'a',
    Escape: 'b', Backspace: 'b', KeyX: 'b',
};
window.addEventListener('keydown', (e) => {
    const action = KEYS[e.code];
    if (!action || e.repeat) return;
    e.preventDefault();
    input(action);
});

/* ---------------- Gamepad ---------------- */

const padPrev = {};
function pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
        if (!gp) continue;
        const now = {
            a: gp.buttons[0]?.pressed,
            b: gp.buttons[1]?.pressed,
            start: gp.buttons[9]?.pressed,
            left: gp.buttons[14]?.pressed || gp.axes[0] < -0.6,
            right: gp.buttons[15]?.pressed || gp.axes[0] > 0.6,
        };
        const prev = padPrev[gp.index] || {};
        for (const k of Object.keys(now)) if (now[k] && !prev[k]) input(k);
        padPrev[gp.index] = now;
    }
}

/* ---------------- Mouse / touch ---------------- */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const look = new THREE.Vector2(); // for the gentle head movement
let hovered = null;

function pick(e) {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...carts.map((c) => c.mesh), tv.screen], true);
    if (!hits.length) return null;
    const o = hits[0].object;
    if (o === tv.screen) return { tv: true };
    if (o.userData.cartIndex !== undefined) return { cart: o.userData.cartIndex };
    return null;
}

renderer.domElement.addEventListener('pointermove', (e) => {
    look.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    if (e.pointerType !== 'mouse') return;
    hovered = pick(e);
    renderer.domElement.style.cursor = hovered ? 'pointer' : 'default';
    if (hovered?.cart !== undefined && state === 'menu' && hovered.cart !== sel) {
        animateHands(hovered.cart < sel ? 'left' : 'right');
        setSelection(hovered.cart);
    }
});

renderer.domElement.addEventListener('click', (e) => {
    const hit = pick(e);
    if (!hit) return;
    if (hit.tv) return input(state === 'loaded' ? 'start' : 'a');
    const i = hit.cart;
    if (state === 'menu') {
        animateHands('a');
        insert(i);
    } else if (state === 'loaded' && i !== inserted) {
        animateHands('b');
        eject(() => insert(i));
    }
});

// on-screen buttons (shown on touch screens)
document.querySelectorAll('[data-btn]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        input(btn.dataset.btn);
    });
});

/* ---------------- Info panel ---------------- */

function updateInfo() {
    const g = GAMES[state === 'loaded' || state === 'starting' ? inserted : sel];
    $('info-name').textContent = g.name;
    $('info-tag').textContent = g.tagline;
    $('info-source').href = g.source;
    $('info-state').textContent = state === 'loaded' ? 'CARTRIDGE IN — PRESS START'
        : g.shelved ? (g.soon ? 'COMING SOON' : 'SHELVED — BACK SOON') : 'SELECT A GAME';
}
updateInfo();

/* ---------------- Main loop ---------------- */

let lastNow = performance.now();
let time = 0;
let tvTimer = 0;
const camLook = new THREE.Vector3().copy(LOOK);

function update(dt) {
    time += dt;
    denied = Math.max(0, denied - dt);

    pollGamepad();
    runTweens(dt);

    // cartridges on the shelf: the selected one lifts and glows
    carts.forEach((c, i) => {
        if (i === inserted) return;
        const target = state === 'menu' && i === sel ? 1 : 0;
        c.lift += (target - c.lift) * (1 - Math.exp(-dt * 10));
        c.mesh.position.y = c.rest.y + c.lift * 0.035 + (target ? Math.sin(time * 3) * 0.003 : 0);
        c.mesh.userData.shellMat.emissiveIntensity = c.lift * (0.12 + Math.sin(time * 4) * 0.04);
    });

    // TV screen
    tvTimer += dt;
    const dynamic = state === 'inserting' || state === 'ejecting' || state === 'starting';
    if (dynamic || tvTimer > 1 / 15) {
        tvTimer = 0;
        if (state === 'menu') tvScreen.drawMenu(GAMES, images, sel, time, denied);
        else if (state === 'inserting') tvScreen.drawStatic('READING CART...');
        else if (state === 'ejecting') tvScreen.drawStatic('NO SIGNAL');
        else if (state === 'loaded') tvScreen.drawTitle(GAMES[inserted], images[inserted], time);
        else if (state === 'starting') tvScreen.drawStarting(GAMES[inserted], (startT += dt));
    }
    tv.glow.intensity = 1.0 + Math.sin(time * 20) * 0.05;

    // head: small look-around with the mouse, lean in when starting
    const lean = state === 'starting' ? 0.35 : 0;
    const lx = reduceMotion ? 0 : look.x * 0.08;
    const ly = reduceMotion ? 0 : -look.y * 0.04;
    camLook.lerp(tmpV.set(LOOK.x + lx, LOOK.y + ly + lean * 0.1, LOOK.z), 1 - Math.exp(-dt * 4));
    camera.position.lerp(tmpV.set(EYE.x, EYE.y - lean * 0.1, EYE.z - lean), 1 - Math.exp(-dt * 3));
    camera.lookAt(camLook);

    updateHands(dt, time);
}

function frame() {
    const now = performance.now();
    update(Math.min((now - lastNow) / 1000, 0.05));
    lastNow = now;
    composer.render();
    requestAnimationFrame(frame);
}

$('loading').classList.add('hidden');

// ?paused stops the loop so screenshots can step time by hand (used for testing)
if (new URLSearchParams(location.search).has('paused')) {
    window.__arcade = {
        input,
        ctrl,
        step(seconds) {
            for (let t = 0; t < seconds; t += 1 / 30) update(1 / 30);
            composer.render();
        },
    };
    window.__arcade.step(0.1);
} else {
    frame();
}
