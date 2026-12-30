import { drawGoldenHeart } from "@/lib/support-scene";

// Choreography from the approved My Posts prototype. Draw at native pixel resolution.
const W = 240;
export const sceneHeight = 82;
const P = { dark: '#164b4b', deep: '#244f4b', teal: '#72968d', gold: '#f3c269', cream: '#f4e3ba', brick: '#e7bfa1', shade: '#b99c82', pavement: '#d7d0ac' };
const rect = (c, x, y, w, h, color) => { if (w <= 0 || h <= 0)
    return; c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
function poly(c, points, color) { const ys = points.map(p => p[1]); for (let y = Math.ceil(Math.min(...ys)); y < Math.max(...ys); y++) {
    let e = [];
    for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y))
            e.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    e.sort((a, b) => a - b);
    for (let i = 0; i < e.length - 1; i += 2)
        rect(c, Math.ceil(e[i]), y, Math.max(0, Math.ceil(e[i + 1]) - Math.ceil(e[i])), 1, color);
} }
function line(c, x0, y0, x1, y1, color, th = 1) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, err = dx + dy; while (true) {
    rect(c, x0, y0, th, th, color);
    if (x0 === x1 && y0 === y1)
        break;
    const e = 2 * err;
    if (e >= dy) {
        err += dy;
        x0 += sx;
    }
    if (e <= dx) {
        err += dx;
        y0 += sy;
    }
} }
const blend = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
function sky(c, w, a, b) { for (let y = 0; y < 63; y += 3)
    rect(c, 0, y, w, 3, blend(a, b, Math.min(1, y / 52))); }
function cloud(c, x, y) { rect(c, x, y + 3, 28, 2, '#eae8d6'); rect(c, x + 5, y + 1, 19, 3, '#eae8d6'); rect(c, x + 12, y, 9, 2, '#eae8d6'); }
function ground(c, w, y) { rect(c, 0, y, w, 82 - y, '#dedac1'); rect(c, 0, y, w, 2, '#b8b59b'); rect(c, 0, 78, w, 3, '#b8b49b'); for (let x = 6; x < w; x += 37) {
    rect(c, x, 72 + (x % 3), 8, 1, '#c7c1a7');
    rect(c, x + 16, 64, 5, 1, '#ebe6ce');
} }
function plant(c, x, y) { rect(c, x + 3, y - 10, 13, 9, '#9b6648'); rect(c, x + 1, y - 12, 17, 3, '#cf9664'); rect(c, x + 7, y - 29, 2, 18, '#496e56'); rect(c, x + 3, y - 26, 5, 7, '#6e9668'); rect(c, x + 10, y - 30, 7, 5, '#85a677'); rect(c, x + 10, y - 21, 8, 4, '#71966b'); rect(c, x, y - 18, 8, 4, '#88a776'); rect(c, x + 6, y - 33, 5, 5, '#71966b'); rect(c, x + 1, y - 1, 17, 1, '#b0a38b'); }
function window(c, x, y, w, h) { rect(c, x - 2, y - 2, w + 4, h + 4, '#c4a78a'); rect(c, x, y, w, h, P.dark); rect(c, x + 2, y + 2, w - 4, h - 4, '#a9c2bd'); rect(c, x + 2, y + 2, w - 4, 2, '#d7ddd0'); rect(c, x + Math.floor(w / 2), y, 2, h, '#587a72'); rect(c, x, y + Math.floor(h / 2), w, 2, '#587a72'); rect(c, x - 3, y + h, w + 6, 3, '#dec9ab'); rect(c, x - 2, y + h + 3, w + 4, 1, '#b99e82'); }
function smallHouse(c, x, y) { poly(c, [[x, y + 5], [x + 8, y - 1], [x + 16, y + 5], [x + 16, y + 7], [x + 14, y + 7], [x + 14, y + 15], [x + 2, y + 15], [x + 2, y + 7], [x, y + 7]], P.dark); poly(c, [[x + 2, y + 5], [x + 8, y + 1], [x + 14, y + 5]], '#d59b45'); rect(c, x + 4, y + 7, 8, 6, '#f1dfb6'); rect(c, x + 7, y + 9, 3, 4, P.dark); }
function paper(c, x, y, w, h, kind, highlight) { rect(c, x + 1, y + 1, w, h, '#9a805e'); rect(c, x, y, w, h, highlight ? '#f7d68a' : '#f1e7c9'); rect(c, x + Math.floor(w / 2) - 1, y - 1, 3, 2, '#d4a449'); if (kind === 0)
    smallHouse(c, x + Math.floor((w - 16) / 2), y + 5);
else {
    rect(c, x + 4, y + 5, w - 8, 2, '#91aaa0');
    rect(c, x + 4, y + 9, w - 11, 1, '#8fa39a');
    rect(c, x + 4, y + 12, w - 9, 1, '#c2af8d');
} if (highlight) {
    rect(c, x, y, w, 1, '#e9b64e');
    rect(c, x, y + h - 1, w, 1, '#e9b64e');
    rect(c, x, y, 1, h, '#e9b64e');
    rect(c, x + w - 1, y, 1, h, '#e9b64e');
} }
function lion(c, sprite, x, y, row = 0, frame = 0, face = 1) {
    if (!sprite)
        return;
    c.imageSmoothingEnabled = false;
    c.save();
    if (face === 1) {
        c.translate(x + 40, y);
        c.scale(-1, 1);
        c.drawImage(sprite, frame * 40, row * 26, 40, 26, 0, 0, 40, 26);
    }
    else
        c.drawImage(sprite, frame * 40, row * 26, 40, 26, x, y, 40, 26);
    c.restore();
}
function offer(c, w, t, sprite) {
    const o = Math.round((w - W) / 2), X = x => o + x;
    sky(c, w, '#b9b8cb', '#edd0b6');
    cloud(c, X(17), 11);
    // Quiet city silhouettes, stepped roofline and a warmly lit front porch.
    cloud(c, X(-170), 17);
    for (const [x, y, a, b] of [[-262, 41, 38, 19], [-218, 33, 30, 27], [-176, 44, 42, 16], [-122, 37, 28, 23], [-82, 43, 44, 17], [-25, 35, 34, 25], [8, 43, 35, 17], [44, 31, 34, 29], [69, 43, 24, 17]]) {
        rect(c, X(x), y, a, b, '#b9b6a4');
        rect(c, X(x + 4), y - 2, a - 8, 2, '#b9b6a4');
    }
    rect(c, X(89), 4, w - X(89), 57, '#e6c6a9');
    rect(c, X(86), 2, w - X(86), 4, '#c1a58d');
    rect(c, X(92), 7, w - X(92), 2, '#f1d8b8');
    // Stone base and trim, understated brick joints.
    rect(c, X(89), 54, w - X(89), 7, '#c3ad92');
    for (let y = 13; y < 53; y += 10) {
        for (let x = 91 + (y % 20 ? 12 : 0); X(x) < w; x += 31) {
            rect(c, X(x), y, 12, 1, '#d7b79b');
            rect(c, X(x + 11), y, 1, 3, '#d7b79b');
        }
    }
    window(c, X(103), 17, 23, 27);
    window(c, X(201), 17, 23, 27);
    // Across a whole page the wall goes on.
    for (const x of [262, 323, 384, 445, 506])
        window(c, X(x), 17, 23, 27);
    // Door lintel, threshold, recessed door frame.
    rect(c, X(151), 9, 42, 3, '#c5a285');
    rect(c, X(154), 12, 36, 49, '#b69c81');
    rect(c, X(157), 14, 30, 47, P.dark);
    rect(c, X(160), 17, 24, 43, '#42665f');
    ground(c, w, 62);
    rect(c, X(151), 60, 42, 3, '#b69d80');
    rect(c, X(148), 63, 48, 3, '#c9b297');
    let open = 0;
    if (t >= 3 && t < 4.2)
        open = Math.min(1, (t - 3) / 1.2);
    else if (t >= 4.2 && t < 9.3)
        open = 1;
    else if (t >= 9.3 && t < 10.5)
        open = 1 - (t - 9.3) / 1.2;
    open = Math.round(open * 6) / 6;
    if (open > 0) {
        rect(c, X(161), 18, 22, 42, '#edd3a0');
        rect(c, X(163), 20, 18, 40, '#f7e5b3');
        rect(c, X(164), 39, 16, 2, '#d7b986');
        poly(c, [[X(158), 63], [X(181), 63], [X(201), 78], [X(140), 78]], blend('#dedac1', '#f5db96', open));
    }
    // Hinged door, shortening in stepped, fitted perspective.
    let dw = Math.max(7, Math.round(22 * (1 - .68 * open)));
    const dx = X(161), dy = 18;
    poly(c, [[dx, dy], [dx + dw, dy + Math.round(open * 5)], [dx + dw, 59 - Math.round(open * 1)], [dx, 60]], '#986c48');
    if (dw > 6) {
        poly(c, [[dx + 2, dy + 2], [dx + dw - 2, dy + 2 + Math.round(open * 5)], [dx + dw - 2, 57], [dx + 2, 58]], '#c28c57');
        rect(c, dx + 3, dy + 9, Math.max(1, dw - 6), 12, '#b77f50');
        rect(c, dx + 3, dy + 25, Math.max(1, dw - 6), 11, '#b77f50');
        rect(c, dx + dw - 4, 40, 2, 2, '#f3d37c');
    }
    plant(c, X(200), 64);
    plant(c, X(92), 64);
    rect(c, X(149), 65, 47, 1, '#9f957f');
    // Approach, wait for door to open, then pause in front of it. Calm loop.
    let lx = 69, row = 0, frame = 0, face = 1;
    if (t < 2.8) {
        lx = 69 + Math.round(55 * Math.min(1, t / 2.8));
        row = 1;
        frame = Math.floor(t * 9) % 6;
    }
    else if (t < 10.6) {
        lx = 124;
        row = t > 5 && t < 6.4 ? 6 : 0;
        frame = Math.floor(t * 5) % 6;
    }
    else if (t < 12.7) {
        lx = 124 - Math.round(Math.min(1, (t - 10.6) / 2.1) * 55);
        row = 1;
        frame = Math.floor(t * 9) % 6;
        face = -1;
    }
    else {
        lx = 69;
        row = 0;
        frame = 0;
        face = t < 12.85 ? -1 : 1;
    }
    rect(c, X(lx + 8), 70, 25, 2, '#b6ad93');
    lion(c, sprite, X(lx), 44, row, frame, face);
}
// An independent, compact pixel lens. The clear centre keeps the printed
// notice visible; the mint inner rim and ochre handle match the brand palette.
function floatingLens(c, x, y, scale = 1) {
    const px = (dx, dy, w, h, col) => rect(c, x + Math.round(dx * scale), y + Math.round(dy * scale), Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)), col);
    // Short diagonal handle, not attached to the lion.
    for (let i = 0; i < 6; i++)
        px(5 + i, 5 + i, 3, 3, P.dark);
    for (let i = 1; i < 5; i++)
        px(6 + i, 5 + i, 1, 2, '#d7aa58');
    // Stepped 17px ring with a clear centre.
    for (let dy = -8; dy <= 8; dy++) {
        const a = Math.abs(dy), outer = a >= 8 ? 3 : a >= 7 ? 5 : a >= 6 ? 6 : a >= 4 ? 7 : 8;
        const inner = a >= 6 ? -1 : a >= 5 ? 3 : a >= 4 ? 4 : 6;
        if (inner < 0) {
            px(-outer, dy, 2 * outer + 1, 1, P.dark);
            continue;
        }
        px(-outer, dy, outer - inner, 1, P.dark);
        px(inner + 1, dy, outer - inner, 1, P.dark);
        if (outer - inner >= 2) {
            px(-inner - 1, dy, 1, 1, '#9cc8bb');
            px(inner + 1, dy, 1, 1, '#9cc8bb');
        }
    }
    px(-4, -6, 5, 1, '#b9d8c8');
    px(-6, -4, 1, 3, '#eaf0d9');
}
const ease = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
function lensMotion(t) {
    if (t < 2.8 || t >= 10.3)
        return null;
    const points = [[2.8, 194, 17], [3.3, 188, 28], [4.0, 188, 28], [5.0, 170, 28], [5.7, 170, 28], [6.9, 147, 32], [7.55, 147, 32], [8.35, 158, 12], [8.9, 158, 12], [9.8, 199, 17], [10.3, 207, 12]];
    let i = 0;
    while (i < points.length - 2 && t > points[i + 1][0])
        i++;
    const [a, x, y] = points[i], [b, xx, yy] = points[i + 1], f = ease((t - a) / (b - a));
    return { x: x + (xx - x) * f, y: y + (yy - y) * f + Math.round(Math.sin(t * 3) * 1), scale: Math.min(1, .4 + (t - 2.8) * 1.5, .4 + (10.3 - t) * 1.5) };
}
function search(c, w, t, sprite) {
    const o = Math.round((w - W) / 2), X = x => o + x;
    sky(c, w, '#aebfce', '#d7d9bb');
    cloud(c, X(22), 8);
    cloud(c, X(185), 12);
    cloud(c, X(-150), 13);
    cloud(c, X(390), 9);
    // City park setting, separate palette and geometry from the doorway.
    for (const [x, y, a, h, col] of [[-254, 40, 32, 21, '#a4b8a4'], [-206, 33, 38, 28, '#91aca1'], [-120, 42, 42, 19, '#a4b8a4'], [-66, 36, 30, 25, '#98b29f'],
        [282, 41, 36, 20, '#a4b8a4'], [344, 34, 32, 27, '#91aca1'], [424, 42, 44, 19, '#a4b8a4'], [482, 36, 34, 25, '#98b29f'], [-20, 34, 36, 27, '#91aca1'], [19, 43, 31, 18, '#a4b8a4'], [51, 36, 31, 25, '#98b29f'], [206, 36, 44, 25, '#a3b8a0']]) {
        rect(c, X(x), y, a, h, col);
        rect(c, X(x + 5), y - 3, a - 10, 3, col);
        for (let cw = 7; cw < a - 5; cw += 10)
            rect(c, X(x + cw), y + 8, 3, 5, '#c3cdb3');
    }
    for (const x of [-156, 0, 308, 392]) {
        rect(c, X(x + 15), 34, 4, 36, '#7f8b70');
        rect(c, X(x + 3), 24, 27, 17, '#71967f');
        rect(c, X(x + 8), 19, 17, 8, '#85a786');
        rect(c, X(x), 31, 33, 8, '#85a786');
    }
    ground(c, w, 63);
    // Noticeboard, original petrol-frame visual language.
    rect(c, X(135), 47, 4, 21, '#45655b');
    rect(c, X(194), 47, 4, 21, '#45655b');
    rect(c, X(133), 68, 8, 2, '#9a9f89');
    rect(c, X(192), 68, 8, 2, '#9a9f89');
    rect(c, X(128), 12, 76, 45, P.dark);
    rect(c, X(131), 15, 70, 39, '#b49a74');
    rect(c, X(133), 17, 66, 35, '#c9af85');
    rect(c, X(127), 9, 78, 4, '#45685f');
    rect(c, X(130), 8, 72, 1, '#b0ba97');
    // A single illustrated home notice warms as the independent lens finds it.
    const highlight = t >= 6.9 && t < 10.35;
    paper(c, X(137), 20, 20, 24, 0, highlight);
    paper(c, X(162), 20, 17, 17, 1, false);
    paper(c, X(183), 20, 13, 18, 1, false);
    paper(c, X(166), 43, 26, 8, 1, false);
    // Approach, pause at the edge of the board, inspect, then settle into a relaxed pose.
    // The existing lion idle and resting frames provide the reaction and tail movement.
    let lx = 49, row = 0, frame = 0, face = 1;
    if (t < 2.8) {
        lx = 49 + Math.round(40 * t / 2.8);
        row = 1;
        frame = Math.floor(t * 9) % 6;
    }
    else if (t < 4.2) {
        lx = 89;
        row = 0;
        frame = Math.floor((t - 2.8) * 3) % 6;
    }
    else if (t < 5) {
        lx = 89 + Math.round(3 * (t - 4.2) / .8);
        row = 1;
        frame = Math.floor((t - 4.2) * 7) % 6;
    }
    else if (t < 7.2) {
        lx = 92;
        row = 0;
        frame = Math.floor((t - 5) * 4) % 6;
    }
    else if (t < 7.65) {
        lx = 92;
        row = 4;
        frame = 0;
    }
    else if (t < 9.3) {
        lx = 92;
        row = 5;
        frame = Math.floor((t - 7.65) * 4) % 6;
    }
    else if (t < 9.7) {
        lx = 92;
        row = 4;
        frame = 0;
    }
    else if (t < 10.1) {
        lx = 92;
        row = 0;
        frame = 0;
    }
    else if (t < 12.6) {
        lx = 92 - Math.round(43 * (t - 10.1) / 2.5);
        row = 1;
        frame = Math.floor((t - 10.1) * 9) % 6;
        face = -1;
    }
    else {
        lx = 49;
        row = 0;
        frame = 0;
        face = t < 12.83 ? -1 : 1;
    }
    rect(c, X(lx + 9), 70, 26, 2, '#b7b19a');
    lion(c, sprite, X(lx), 44, row, frame, face);
    const lens = lensMotion(t);
    if (lens)
        floatingLens(c, X(Math.round(lens.x)), Math.round(lens.y), lens.scale);
}
// The room reuses the lamp, rug, tea table, cups and pictures of the joining scenes (application-journey-art.tsx).
function lamp(c, x, y) {
    const r = (dx, dy, w, h, color) => rect(c, x + dx, y + dy, w, h, color);
    r(17, 25, 2, 30, '#7d664c'); r(13, 54, 10, 3, '#7d664c'); r(11, 57, 14, 1, '#b8a78c');
    r(12, 16, 12, 2, '#af864b'); r(10, 18, 16, 3, '#d2a15a'); r(8, 21, 20, 7, '#e2b875');
    r(6, 28, 24, 2, '#9f794a'); r(12, 20, 12, 7, '#efd6a2'); r(9, 28, 18, 1, '#d9b477');
}
function teaTable(c, x, y, t) {
    const r = (dx, dy, w, h, color) => rect(c, x + dx, y + dy, w, h, color);
    r(5, 4, 4, 11, '#7d664c'); r(34, 4, 4, 11, '#7d664c'); r(5, 13, 4, 3, '#a28160'); r(34, 13, 4, 3, '#a28160');
    r(2, 2, 39, 4, '#7d664c'); r(0, 0, 43, 4, '#ba9b73'); r(2, 1, 39, 1, '#d1b28b');
    const steam = Math.floor(t * 2) % 3;
    for (const dx of [7, 26]) {
        r(dx, -1, 10, 1, '#927655'); r(dx + 1, -6, 7, 5, '#f8e9ca'); r(dx + 2, -6, 5, 1, '#ad7f51');
        r(dx + 8, -5, 2, 1, '#f8e9ca'); r(dx + 9, -4, 1, 1, '#f8e9ca'); r(dx + 3, -1, 5, 1, '#c5ad84');
        r(dx + 3, -9 - steam, 1, 2, '#fff7e4'); r(dx + 4, -11 - steam, 1, 2, '#fff7e4');
    }
}
function rug(c, x, y) {
    rect(c, x + 4, y, 121, 1, '#c7a583');
    rect(c, x, y + 1, 129, 9, '#c7a583');
    rect(c, x + 4, y + 10, 121, 1, '#c7a583');
    rect(c, x + 4, y + 2, 121, 7, '#e9d8bd');
    rect(c, x + 6, y + 3, 2, 5, '#d2b998');
    rect(c, x + 121, y + 3, 2, 5, '#d2b998');
}
function framedHeart(c, x, y, shown) {
    rect(c, x, y, 24, 17, '#ab8b6b');
    rect(c, x + 2, y + 2, 20, 13, '#f1e4c9');
    if (shown)
        drawGoldenHeart(c, x + 6, y + 3);
}
function pictureAndShelf(c, x, y) {
    const r = (dx, dy, w, h, color) => rect(c, x + dx, y + dy, w, h, color);
    r(2, 0, 24, 21, '#9c7d60'); r(4, 2, 20, 17, '#f1e4c9'); r(7, 5, 14, 10, '#9ab9ac'); r(8, 11, 12, 4, '#648b83'); r(16, 6, 3, 3, '#e4bb9e');
    r(0, 25, 44, 3, '#ab8b6b'); r(6, 19, 20, 6, '#658e77'); r(8, 20, 16, 3, '#ead9b5');
    r(33, 17, 9, 8, '#c69777'); r(32, 16, 11, 2, '#a77b5c'); r(37, 7, 2, 9, '#658e77'); r(32, 9, 5, 3, '#8da98d'); r(39, 6, 5, 4, '#86a78a');
}
function experience(c, w, t, sprite) {
    const o = Math.round((w - W) / 2), X = x => o + x;
    rect(c, 0, 0, w, 61, '#dfd0bc');
    rect(c, 0, 61, w, 21, '#d5c5a7');
    rect(c, 0, 61, w, 2, '#b8a88a');
    for (let x = X(120) % 37 - 37; x < w; x += 37) {
        rect(c, x + 6, 75, 8, 1, '#bfae8d');
        rect(c, x + 22, 66, 5, 1, '#bfae8d');
    }
    window(c, X(97), 9, 45, 30);
    pictureAndShelf(c, X(18), 14);
    lamp(c, X(206), 6);
    plant(c, X(-3), 66);
    // Wide screens also show a second window and the way in.
    window(c, X(-88), 9, 45, 30);
    rect(c, X(253), 10, 36, 52, '#c4a78a');
    rect(c, X(256), 13, 30, 49, '#8f7f69');
    rect(c, X(256), 57, 30, 5, '#b8a88a');
    plant(c, X(298), 66);
    // Across a whole page the room goes on to both sides.
    pictureAndShelf(c, X(-160), 14);
    plant(c, X(-190), 66);
    window(c, X(-250), 9, 45, 30);
    window(c, X(338), 9, 45, 30);
    pictureAndShelf(c, X(408), 14);
    lamp(c, X(470), 6);
    // During each visit the picture on the wall gets its heart.
    framedHeart(c, X(163), 13, t >= 6.4 && t < 12.2);
    rug(c, X(55), 68);
    teaTable(c, X(98), 56, t);
    // The host waits at home. A guest comes in, stays for tea and heads off again.
    const together = t >= 3.8 && t < 10;
    rect(c, X(66), 71, 26, 2, '#c7ae8f');
    lion(c, sprite, X(58), together ? 49 : 47, together ? 5 : 0, Math.floor(t * 4) % 6, 1);
    // The door sits just outside a narrow picture.
    const seat = 142, away = 286;
    let gx = seat, row = 5, frame = Math.floor(t * 4 + 3) % 6, face = -1;
    if (t < 3.4) {
        gx = away + (seat - away) * t / 3.4;
        row = 1;
        frame = Math.floor(t * 9) % 6;
    }
    else if (!together) {
        row = t < 10.4 ? 0 : 1;
        if (t >= 10.4) {
            gx = seat + (away - seat) * (t - 10.4) / 2.6;
            face = 1;
            frame = Math.floor(t * 9) % 6;
        }
    }
    gx = Math.round(gx);
    c.save();
    c.beginPath();
    c.rect(0, 0, X(286), sceneHeight);
    c.clip();
    rect(c, X(gx + 6), 71, 26, 2, gx > 150 ? '#b8a88a' : '#c7ae8f');
    lion(c, sprite, X(gx), row === 5 ? 49 : 47, row, frame, face);
    c.restore();
    if (t >= 5 && t < 6.4) {
        const rise = ease((t - 5) / 1.4);
        drawGoldenHeart(c, X(114 + 55 * rise), 38 - 22 * rise);
    }
}
/**
 * @param {CanvasRenderingContext2D} context
 * @param {"offer" | "search" | "experience"} kind
 * @param {number} width
 * @param {number} time
 * @param {HTMLImageElement} sprite
 */
export function drawPostScene(context, kind, width, time, sprite) {
    const elapsed = time % 13;
    context.clearRect(0, 0, width, sceneHeight);
    if (kind === "offer")
        offer(context, width, elapsed, sprite);
    else if (kind === "search")
        search(context, width, elapsed, sprite);
    else
        experience(context, width, elapsed, sprite);
}
