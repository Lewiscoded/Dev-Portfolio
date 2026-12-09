// models.js — builds every 3D object out of simple shapes (no model files to load).
//   buildRoom()        floor, wall, neon sign, posters, lights
//   buildStand()       the wooden TV stand everything sits on
//   buildTV()          CRT TV; its screen uses the TVScreen canvas
//   buildConsole()     the console with the cartridge slot + power LED
//   buildCartridge()   one cartridge with the game's label
//   buildController()  the controller + your hands (attached to the camera)

import * as THREE from 'three';

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...opts });

function box(w, h, d, material) {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
}

/* ---------------- Room ---------------- */

export const STAND_TOP = 0.55; // height of the stand's top surface

export function buildRoom(scene, { neonTexture, posterTextures }) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mat('#1a1222', { roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), mat('#3b1466', { roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.002, 0.4);
    scene.add(rug);

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), mat('#150d20', { roughness: 0.95 }));
    wall.position.set(0, 3, -1.25);
    scene.add(wall);

    // neon sign above the TV
    const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.0, 0.31),
        new THREE.MeshBasicMaterial({ map: neonTexture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    sign.position.set(0, 1.64, -1.24);
    scene.add(sign);

    // neon tubes on the wall
    const tubeMat = new THREE.MeshBasicMaterial({ color: '#b14be0' });
    for (const x of [-1.45, 1.45]) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 8), tubeMat);
        tube.position.set(x, 1.25, -1.23);
        scene.add(tube);
    }
    const goldTube = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.9, 8), new THREE.MeshBasicMaterial({ color: '#e5ca72' }));
    goldTube.rotation.z = Math.PI / 2;
    goldTube.position.set(0, 1.86, -1.23);
    scene.add(goldTube);

    // game posters on the wall
    posterTextures.forEach((tex, i) => {
        const x = [-2.25, -1.85, 1.85, 2.25][i] ?? 0;
        const frame = box(0.36, 0.5, 0.02, mat('#0c0c0e'));
        frame.position.set(x, 1.3 + (i % 2) * 0.12, -1.22);
        const art = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.46), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
        art.position.z = 0.011;
        frame.add(art);
        scene.add(frame);
    });

    // lights
    scene.add(new THREE.HemisphereLight('#6a4a9a', '#120a18', 0.55));
    const purple = new THREE.PointLight('#9419ec', 6, 6, 1.6);
    purple.position.set(-1.4, 1.9, -0.8);
    scene.add(purple);
    const gold = new THREE.PointLight('#e5ca72', 4, 6, 1.6);
    gold.position.set(1.4, 1.9, -0.8);
    scene.add(gold);
    const lamp = new THREE.SpotLight('#ffe9c4', 10, 6, 0.6, 0.6, 1.4);
    lamp.position.set(0.6, 2.6, 1.2);
    lamp.target.position.set(0, STAND_TOP, -0.45);
    scene.add(lamp, lamp.target);
}

/* ---------------- Stand ---------------- */

export function buildStand() {
    const g = new THREE.Group();
    const wood = mat('#3b2a1f', { roughness: 0.75 });
    const body = box(2.1, STAND_TOP - 0.03, 0.6, wood);
    body.position.y = (STAND_TOP - 0.03) / 2;
    const top = box(2.16, 0.03, 0.64, mat('#4a3526', { roughness: 0.6 }));
    top.position.y = STAND_TOP - 0.015;
    // two open shelves (dark) on the front
    for (const x of [-0.55, 0.55]) {
        const hole = box(0.85, 0.32, 0.02, mat('#120c09'));
        hole.position.set(x, 0.27, 0.3);
        g.add(hole);
    }
    g.add(body, top);
    g.position.set(0, 0, -0.62);
    return g;
}

/* ---------------- TV ---------------- */

export function buildTV(screenTexture) {
    const g = new THREE.Group();
    const shell = mat('#2b2a30', { roughness: 0.45 });

    const body = box(0.98, 0.74, 0.62, shell);
    body.position.set(0, 0.37, 0);
    const back = box(0.7, 0.5, 0.3, shell);
    back.position.set(0, 0.36, -0.42);

    // screen recess + screen
    const bezel = box(0.74, 0.57, 0.02, mat('#0d0d10'));
    bezel.position.set(-0.08, 0.39, 0.31);
    const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.51),
        new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false })
    );
    screen.position.set(-0.08, 0.39, 0.322);
    screen.name = 'tv-screen';

    // side panel: knobs + speaker grille
    const knobMat = mat('#c9b98a', { metalness: 0.5, roughness: 0.35 });
    for (const y of [0.58, 0.46]) {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20), knobMat);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(0.39, y, 0.32);
        g.add(knob);
    }
    for (let i = 0; i < 6; i++) {
        const slit = box(0.12, 0.008, 0.01, mat('#111'));
        slit.position.set(0.39, 0.32 - i * 0.025, 0.312);
        g.add(slit);
    }
    // gold brand strip
    const strip = box(0.12, 0.012, 0.01, new THREE.MeshBasicMaterial({ color: '#e5ca72' }));
    strip.position.set(0.39, 0.1, 0.312);

    // rabbit-ear antenna
    const antMat = mat('#aaa', { metalness: 0.8, roughness: 0.3 });
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), shell);
    base.position.set(0, 0.74, -0.1);
    g.add(base);
    for (const s of [-1, 1]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.5, 6), antMat);
        rod.position.set(s * 0.12, 0.95, -0.1);
        rod.rotation.z = -s * 0.55;
        g.add(rod);
    }

    // light the TV throws into the room (tinted per game in main.js)
    const glow = new THREE.PointLight('#8fa8ff', 1.2, 2.5, 1.5);
    glow.position.set(-0.08, 0.4, 0.7);

    g.add(body, back, bezel, screen, strip, glow);
    g.position.set(0, STAND_TOP, -0.78);
    return { group: g, screen, glow };
}

/* ---------------- Console ---------------- */

export function buildConsole() {
    const g = new THREE.Group();
    const shell = mat('#1d1b22', { roughness: 0.4 });

    const body = box(0.42, 0.07, 0.28, shell);
    body.position.y = 0.035;
    const lid = box(0.38, 0.015, 0.24, mat('#26232d', { roughness: 0.4 }));
    lid.position.y = 0.077;
    const stripe = box(0.42, 0.012, 0.005, new THREE.MeshBasicMaterial({ color: '#e5ca72' }));
    stripe.position.set(0, 0.03, 0.141);

    const slot = box(0.16, 0.006, 0.045, mat('#050505'));
    slot.position.set(0, 0.085, 0);

    // power LED (red when empty, green when a cartridge is in)
    const ledMat = new THREE.MeshBasicMaterial({ color: '#ff3b30' });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), ledMat);
    led.position.set(-0.16, 0.05, 0.142);

    // power + reset buttons and controller ports
    for (const [x, c] of [[-0.11, '#9419ec'], [0.11, '#555']]) {
        const b = box(0.05, 0.012, 0.03, mat(c));
        b.position.set(x, 0.089, 0.06);
        g.add(b);
    }
    for (const x of [-0.05, 0.05]) {
        const port = box(0.04, 0.02, 0.005, mat('#000'));
        port.position.set(x, 0.035, 0.142);
        g.add(port);
    }

    g.add(body, lid, stripe, slot, led);
    g.position.set(0, STAND_TOP, -0.38);
    // where a cartridge sits when inserted (world space)
    const slotTop = new THREE.Vector3(0, STAND_TOP + 0.085, -0.38);
    return { group: g, led, slotTop };
}

/* ---------------- Cartridge ---------------- */

export const CART = { w: 0.14, h: 0.16, d: 0.03 };

export function buildCartridge(game, labelTexture) {
    const g = new THREE.Group();
    const shellMat = mat(game.color, { roughness: 0.5, emissive: new THREE.Color(game.accent), emissiveIntensity: 0 });

    const body = box(CART.w, CART.h, CART.d, shellMat);
    // grip ridges on top
    for (let i = 0; i < 4; i++) {
        const ridge = box(CART.w * 0.8, 0.004, CART.d + 0.002, mat(game.color));
        ridge.material.color.multiplyScalar(0.6);
        ridge.position.y = CART.h / 2 - 0.008 - i * 0.008;
        g.add(ridge);
    }
    // gold contacts on the bottom
    const pins = box(CART.w * 0.7, 0.012, CART.d * 0.5, new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.9, roughness: 0.3 }));
    pins.position.y = -CART.h / 2 - 0.004;

    const label = new THREE.Mesh(
        new THREE.PlaneGeometry(CART.w * 0.86, CART.h * 0.62),
        new THREE.MeshStandardMaterial({ map: labelTexture, roughness: 0.7 })
    );
    label.position.set(0, -0.012, CART.d / 2 + 0.001);

    g.add(body, pins, label);
    g.userData.shellMat = shellMat;
    return g;
}

/* ---------------- Controller + hands ---------------- */
// Built with the controller's top face pointing +Y and the far edge at -Z,
// then tilted towards the camera in main.js.

const SKIN = '#b98262';
const SLEEVE = '#3b1466';

export function buildController() {
    const root = new THREE.Group(); // tilted by input
    const pad = new THREE.Group();
    root.add(pad);

    const shell = mat('#22202a', { roughness: 0.45 });
    const body = box(0.15, 0.028, 0.07, shell);
    pad.add(body);
    for (const s of [-1, 1]) {
        const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.05, 6, 14), shell);
        grip.rotation.x = Math.PI / 2;
        grip.rotation.y = s * 0.3;
        grip.position.set(s * 0.072, -0.006, 0.032);
        pad.add(grip);
        const bumper = box(0.05, 0.012, 0.02, mat('#4a1a7a'));
        bumper.position.set(s * 0.06, 0.006, -0.04);
        pad.add(bumper);
    }
    const trim = box(0.1, 0.004, 0.004, new THREE.MeshBasicMaterial({ color: '#e5ca72' }));
    trim.position.set(0, 0.015, -0.034);
    pad.add(trim);

    const TOP = 0.016;

    // D-pad (its own group so it can rock when pressed)
    const dpad = new THREE.Group();
    const dMat = mat('#0e0e10', { roughness: 0.5 });
    dpad.add(box(0.028, 0.007, 0.009, dMat), box(0.009, 0.007, 0.028, dMat));
    dpad.position.set(-0.05, TOP, 0.0);
    pad.add(dpad);

    // face buttons
    const buttons = {};
    const makeBtn = (name, color, x, z, r = 0.0075) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.007, 18), mat(color, { roughness: 0.3 }));
        b.position.set(x, TOP, z);
        b.userData.rest = TOP;
        pad.add(b);
        buttons[name] = b;
    };
    makeBtn('a', '#e5ca72', 0.062, 0.006);
    makeBtn('b', '#9419ec', 0.042, -0.012);
    const start = box(0.016, 0.005, 0.007, mat('#5a5560'));
    start.position.set(0.012, TOP - 0.002, -0.006);
    start.userData.rest = TOP - 0.002;
    pad.add(start);
    buttons.start = start;
    const select = box(0.016, 0.005, 0.007, mat('#5a5560'));
    select.position.set(-0.014, TOP - 0.002, -0.006);
    pad.add(select);

    // hands: palms around the grips, sleeves, and thumbs we can aim
    const skin = mat(SKIN, { roughness: 0.75 });
    const sleeve = mat(SLEEVE, { roughness: 0.9 });
    const thumbs = {};
    for (const s of [-1, 1]) {
        const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.05, 6, 14), skin);
        palm.rotation.x = Math.PI / 2;
        palm.rotation.y = s * 0.3;
        palm.position.set(s * 0.088, -0.012, 0.05);
        pad.add(palm);

        // fingers wrapped under the grip
        for (let i = 0; i < 3; i++) {
            const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.03, 4, 8), skin);
            f.rotation.z = Math.PI / 2;
            f.position.set(s * 0.07, -0.03, 0.025 + i * 0.018);
            pad.add(f);
        }

        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.16, 16), sleeve);
        cuff.rotation.x = Math.PI / 2 - 0.35;
        cuff.rotation.z = -s * 0.35;
        cuff.position.set(s * 0.125, -0.04, 0.15);
        pad.add(cuff);

        // thumb: a pivot at the base; the capsule points along the pivot's +Z
        const pivot = new THREE.Group();
        pivot.position.set(s * 0.085, 0.022, 0.05);
        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.032, 6, 10), skin);
        thumb.rotation.x = Math.PI / 2;
        thumb.position.z = 0.024;
        pivot.add(thumb);
        pad.add(pivot);
        thumbs[s < 0 ? 'left' : 'right'] = pivot;
    }

    return { root, pad, dpad, buttons, thumbs, TOP };
}
