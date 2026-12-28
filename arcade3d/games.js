// games.js — the cartridges in the 3D arcade.
// Add a game here and it gets its own cartridge on the shelf and a page in the TV menu.
// `color` tints the cartridge shell, `accent` is used for the label stripe and TV glow.
// Set `shelved: true` to keep a game on the shelf but stop it being played.
// Add `soon: true` too to show it as COMING SOON (art stays in colour) instead of SHELVED.

export const GAMES = [
    {
        name: 'Package Tycoon',
        url: 'https://lewiscoded.github.io/package-tycoon/',
        source: 'https://github.com/Lewiscoded/package-tycoon',
        thumb: './assets/games/package-tycoon.jpg',
        tagline: 'Sort. Automate. Compete online.',
        color: '#d9a04f',
        accent: '#e5ca72',
    },
    {
        name: 'Cosmos Sandbox',
        url: 'https://lewiscoded.github.io/cosmos-sandbox/',
        source: 'https://github.com/Lewiscoded/cosmos-sandbox',
        thumb: './assets/games/cosmos-sandbox.jpg',
        tagline: 'Build your own solar system.',
        color: '#3a1d5e',
        accent: '#b14be0',
    },
    {
        name: 'Project Floppy Fists',
        url: 'https://lewiscoded.github.io/Project-Floppy-Fists/',
        source: 'https://github.com/Lewiscoded/Project-Floppy-Fists',
        thumb: './assets/games/floppy-fists.jpg',
        tagline: 'Online ragdoll brawler. Up to 5P.',
        color: '#d9433b',
        accent: '#f3d77e',
    },
    {
        name: 'Grove Town',
        url: 'https://lewiscoded.github.io/Grove-Town/',
        source: 'https://github.com/Lewiscoded/Grove-Town',
        thumb: './assets/games/grove-town.jpg',
        tagline: 'Shelved for repairs. Back soon.',
        shelved: true, // shows on the shelf greyed out with a SHELVED sticker; can't be inserted
        color: '#1c2a3a',
        accent: '#c4271d',
    },
    {
        name: 'Small Arms Brigade',
        url: 'https://lewiscoded.github.io/Small-Arms-Brigade/',
        source: 'https://github.com/Lewiscoded/Small-Arms-Brigade',
        thumb: './assets/games/small-arms-brigade.jpg',
        tagline: 'Toy soldiers. Real grudges.',
        color: '#4d7f37',
        accent: '#ffd23c',
    },
    {
        name: 'Beans N Drizzle',
        url: 'https://lewiscoded.github.io/Beans-N-Drizzle/',
        source: 'https://github.com/Lewiscoded/Beans-N-Drizzle',
        thumb: './assets/games/beans-n-drizzle.jpg',
        tagline: 'Warm drinks. Rainy days. Cozy café.',
        color: '#f29aa8',
        accent: '#e0607e',
        shelved: true, // not playable yet...
        soon: true,    // ...shown as COMING SOON
    },
];
