// textures.js — everything that gets drawn onto a <canvas> and used as a texture:
// cartridge labels, the TV screens (menu / static / title screen / loading) and the neon sign.

import * as THREE from 'three';

export const PIXEL_FONT = '"Press Start 2P", "Courier New", monospace';
const GOLD = '#e5ca72';
const PURPLE = '#9419ec';

export function loadImage(src) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null); // a missing thumbnail shouldn't break the arcade
        img.src = src;
    });
}

// Draw an image so it fills the box (like CSS object-fit: cover)
function drawCover(ctx, img, x, y, w, h) {
    if (!img) {
        ctx.fillStyle = '#222';
        ctx.fillRect(x, y, w, h);
        return;
    }
    const s = Math.max(w / img.width, h / img.height);
    const sw = w / s, sh = h / s;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

// Shrink the font until the text fits the given width
function fitText(ctx, text, maxWidth, size, weight = '') {
    let s = size;
    do {
        ctx.font = `${weight} ${s}px ${PIXEL_FONT}`;
        s -= 1;
    } while (ctx.measureText(text).width > maxWidth && s > 6);
}

function canvasTexture(canvas) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/* ---------------- Cartridge label ---------------- */

export function makeLabelTexture(game, img) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 260;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, c.width, c.height);
    if (game.shelved) ctx.filter = game.soon ? 'brightness(0.75)' : 'grayscale(1) brightness(0.6)';
    drawCover(ctx, img, 10, 10, 300, 186);
    ctx.filter = 'none';

    // stripe with the name
    ctx.fillStyle = game.accent;
    ctx.fillRect(0, 204, c.width, 56);
    ctx.fillStyle = '#111';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitText(ctx, game.name.toUpperCase(), 290, 18);
    ctx.fillText(game.name.toUpperCase(), c.width / 2, 233);

    if (game.shelved) drawShelvedTape(ctx, c.width / 2, 100, 340, 40, game.soon ? 12 : 14, game.soon ? 'COMING SOON' : 'SHELVED', game.soon ? SOON_TAPE : undefined);

    return canvasTexture(c);
}

// Striped tape across a shelved (yellow) or coming-soon (pink) game's art
const SHELF_TAPE = { base: '#e5ca72', stripe: '#c9a94c', text: '#111' };
const SOON_TAPE = { base: '#e0607e', stripe: '#c94d6a', text: '#fff' };
function drawShelvedTape(ctx, cx, cy, w, h, size, text = 'SHELVED', colors = SHELF_TAPE) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.1);
    ctx.fillStyle = colors.base;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = colors.stripe;
    for (let x = -w / 2; x < w / 2; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, -h / 2);
        ctx.lineTo(x + 12, -h / 2);
        ctx.lineTo(x + 12 - h * 0.6, h / 2);
        ctx.lineTo(x - h * 0.6, h / 2);
        ctx.fill();
    }
    ctx.fillStyle = colors.text;
    ctx.font = `${size}px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 2);
    ctx.restore();
}

/* ---------------- Neon sign ---------------- */

export function makeNeonTexture(text) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitText(ctx, text, 960, 56);
    // glow layers
    for (const [blur, color] of [[40, PURPLE], [18, PURPLE], [6, GOLD]]) {
        ctx.shadowBlur = blur;
        ctx.shadowColor = color;
        ctx.fillStyle = color === GOLD ? '#fff3c4' : GOLD;
        ctx.fillText(text, c.width / 2, c.height / 2);
    }
    return canvasTexture(c);
}

/* ---------------- TV screen ---------------- */
// One canvas that we redraw whenever the screen changes. The CRT look
// (scanlines + vignette) is added on top of every frame.

export class TVScreen {
    constructor() {
        this.canvas = document.createElement('canvas');
        this.canvas.width = 640;
        this.canvas.height = 480;
        this.ctx = this.canvas.getContext('2d');
        this.texture = canvasTexture(this.canvas);

        // small canvas for TV static, scaled up for a chunky look
        this.noise = document.createElement('canvas');
        this.noise.width = 160;
        this.noise.height = 120;
        this.noiseCtx = this.noise.getContext('2d');
        this.noiseData = this.noiseCtx.createImageData(160, 120);
    }

    _crt() {
        const { ctx, canvas } = this;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        for (let y = 0; y < canvas.height; y += 4) ctx.fillRect(0, y, canvas.width, 2);
        const g = ctx.createRadialGradient(320, 240, 160, 320, 240, 420);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.65)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        this.texture.needsUpdate = true;
    }

    _text(text, x, y, size, color, align = 'center') {
        const { ctx } = this;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.font = `${size}px ${PIXEL_FONT}`;
        ctx.fillStyle = '#000';
        ctx.fillText(text, x + 3, y + 3);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
    }

    // The game-select menu
    drawMenu(games, images, index, time, denied = 0) {
        const { ctx } = this;
        const g = ctx.createLinearGradient(0, 0, 0, 480);
        g.addColorStop(0, '#1d0f33');
        g.addColorStop(1, '#0a0710');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 480);

        this._text('SELECT GAME', 320, 44, 22, GOLD);

        // thumbnail of the highlighted game
        const shelved = games[index].shelved;
        const soon = games[index].soon;
        ctx.fillStyle = shelved && !soon ? '#444' : games[index].accent;
        ctx.fillRect(116, 80, 408, 258);
        if (shelved) ctx.filter = soon ? 'brightness(0.7)' : 'grayscale(1) brightness(0.55)';
        drawCover(ctx, images[index], 120, 84, 400, 250);
        ctx.filter = 'none';
        if (shelved) {
            if (soon) drawShelvedTape(ctx, 320, 200, 420, 48, 16, 'COMING SOON · STILL BREWING', SOON_TAPE);
            else drawShelvedTape(ctx, 320, 200, 420, 48, 16, 'SHELVED · UNDER REPAIR');
        }

        fitText(ctx, games[index].name.toUpperCase(), 520, 20);
        const size = parseInt(ctx.font, 10);
        this._text(games[index].name.toUpperCase(), 320, 370, size, '#fff');
        this._text(games[index].tagline, 320, 402, 10, '#bbb');

        // blinking arrows
        if (Math.floor(time * 2.5) % 2 === 0) {
            this._text('◀', 70, 210, 34, GOLD);
            this._text('▶', 570, 210, 34, GOLD);
        }

        // page dots
        games.forEach((_, i) => {
            ctx.fillStyle = i === index ? GOLD : '#444';
            ctx.fillRect(320 - games.length * 12 + i * 24 + 4, 428, 14, 8);
        });

        this._text(shelved ? (soon ? '◀▶ CHOOSE   COMING SOON' : '◀▶ CHOOSE   BACK SOON') : '◀▶ CHOOSE   A INSERT', 320, 458, 11, '#9a8fb0');

        // shake + message when you try to insert a shelved game
        if (denied > 0 && Math.floor(time * 6) % 2 === 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(110, 262, 420, 52);
            this._text("CAN'T PLAY THIS ONE YET", 320, 288, 14, '#ff6b5e');
        }
        this._crt();
    }

    // Snow/static while a cartridge is going in or out
    drawStatic(label) {
        const d = this.noiseData.data;
        for (let i = 0; i < d.length; i += 4) {
            const v = Math.random() * 255;
            d[i] = d[i + 1] = d[i + 2] = v;
            d[i + 3] = 255;
        }
        this.noiseCtx.putImageData(this.noiseData, 0, 0);
        this.ctx.imageSmoothingEnabled = false;
        this.ctx.drawImage(this.noise, 0, 0, 640, 480);
        this.ctx.imageSmoothingEnabled = true;
        if (label) {
            this.ctx.fillStyle = 'rgba(0,0,0,0.7)';
            this.ctx.fillRect(140, 210, 360, 60);
            this._text(label, 320, 240, 16, '#fff');
        }
        this._crt();
    }

    // The game's "title screen" once its cartridge is in
    drawTitle(game, img, time) {
        const { ctx } = this;
        drawCover(ctx, img, 0, 0, 640, 480);
        const g = ctx.createLinearGradient(0, 240, 0, 480);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.9)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 480);

        if (Math.floor(time * 2) % 2 === 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(150, 350, 340, 54);
            this._text('PRESS START', 320, 378, 22, GOLD);
        }
        this._text('START PLAY   B EJECT', 320, 446, 11, '#ccc');
        this._crt();
    }

    // Flash + loading after START is pressed
    drawStarting(game, t) {
        const { ctx } = this;
        if (t < 0.25) {
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, 640, 480);
        } else {
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, 640, 480);
            const dots = '.'.repeat(1 + (Math.floor(t * 4) % 3));
            this._text('LOADING' + dots, 320, 220, 22, GOLD);
            fitText(ctx, game.name.toUpperCase(), 520, 14);
            this._text(game.name.toUpperCase(), 320, 268, parseInt(ctx.font, 10), '#fff');
        }
        this._crt();
    }
}
