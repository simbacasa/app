export const PUBLISHING_SCENE_WIDTH = 320;
export const PUBLISHING_SCENE_HEIGHT = 88;
export const PUBLISHING_SCENE_DURATION = 4.8;
// Scene art and timing from the approved Savanna Island prototype.
export function publishingSceneRenderer(c: CanvasRenderingContext2D, lion: HTMLImageElement, pin: HTMLImageElement, kind: "offer" | "search") {
    c.imageSmoothingEnabled = false;
    const rect = (x: number, y: number, w: number, h: number, fill: string) => { c.fillStyle = fill; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const poly = (points: number[][], fill: string) => { c.fillStyle = fill; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
    const ease = (p: number) => p * p * (3 - 2 * p), clamp = (p: number) => Math.max(0, Math.min(1, p)), lerp = (a: number, b: number, p: number) => a + (b - a) * clamp(p);
    const teal = '#064d4c', cream = '#faf5e8', gold = '#f5b940';
    function cloud(x: number, y: number, w: number) { rect(x + 5, y, w - 12, 2, '#fff0d4'); rect(x + 2, y + 2, w - 5, 2, '#fff0d4'); rect(x, y + 4, w, 2, '#fff0d4'); rect(x + 5, y + 6, w - 10, 1, '#ecd8b5'); }
    function background(t: number) {
        // Warm open sky and a single sunlit savanna island.
        rect(0, 0, PUBLISHING_SCENE_WIDTH, PUBLISHING_SCENE_HEIGHT, '#f1dfab');
        rect(0, 17, 320, 13, '#f3e5b9');
        rect(0, 30, 320, 13, '#f6e8cd');
        cloud(17, 8, 27);
        cloud(132, 5, 24);
        cloud(279, 11, 24);
        // Sea horizon remains uninterrupted by buildings.
        rect(0, 43, 320, 45, '#9cc5cb');
        rect(0, 43, 320, 3, '#b7d7d4');
        rect(0, 48, 320, 8, '#a8cdd0');
        for (let i = 0; i < 34; i++) {
            let x = (i * 47 + Math.floor(Math.min(t, 3) * 2)) % 320, y = 49 + (i * 13) % 38;
            rect(x, y, 5 + i % 13, 1, i % 3 ? '#b7d8d6' : '#d7e6dc');
        }
        // Terraced, rounded pixel shoreline, with shallow turquoise water around it.
        const shore = [[17, 73], [24, 73], [24, 69], [44, 69], [44, 64], [67, 64], [67, 61], [98, 61], [98, 59], [136, 59], [136, 57], [199, 57], [199, 59], [249, 59], [249, 61], [276, 61], [276, 65], [294, 65], [294, 70], [304, 70], [304, 76], [312, 76], [312, 81], [299, 81], [299, 84], [269, 84], [269, 86], [213, 86], [213, 87], [84, 87], [84, 85], [44, 85], [44, 83], [24, 83], [24, 80], [17, 80]];
        poly(shore, '#6fa5a4');
        c.save();
        c.translate(7, 1);
        c.scale(.955, .96);
        poly(shore, '#ab8652');
        c.restore();
        poly([[25, 74], [34, 74], [34, 70], [49, 70], [49, 65], [74, 65], [74, 62], [103, 62], [103, 60], [143, 60], [143, 59], [199, 59], [199, 61], [246, 61], [246, 63], [274, 63], [274, 67], [292, 67], [292, 72], [301, 72], [301, 77], [288, 77], [288, 80], [258, 80], [258, 82], [196, 82], [196, 84], [88, 84], [88, 82], [48, 82], [48, 80], [30, 80], [30, 77], [25, 77]], '#d8b77c');
        rect(85, 65, 57, 2, '#e5c88c');
        rect(145, 62, 47, 2, '#e5c88c');
        rect(100, 79, 56, 1, '#e9cd90');
        rect(243, 78, 32, 1, '#efd29a');
        // Flat-topped acacia, built with chunky stepped pixel silhouettes.
        rect(63, 68, 31, 2, '#b99862');
        rect(70, 67, 17, 1, '#ab8652');
        poly([[76, 30], [80, 30], [80, 66], [77, 66], [77, 68], [73, 68], [73, 64], [75, 64], [75, 44], [70, 39], [65, 35], [65, 32], [68, 32], [68, 35], [76, 40]], '#745d43');
        poly([[78, 47], [81, 40], [88, 35], [91, 35], [91, 31], [94, 31], [94, 36], [88, 40], [83, 45], [81, 52], [80, 63], [78, 63]], '#745d43');
        rect(77, 42, 1, 18, '#ae8858');
        poly([[47, 29], [51, 29], [51, 25], [57, 25], [57, 22], [68, 22], [68, 19], [83, 19], [83, 17], [99, 17], [99, 21], [110, 21], [110, 24], [117, 24], [117, 29], [112, 29], [112, 32], [95, 32], [95, 34], [77, 34], [77, 32], [61, 32], [61, 34], [51, 34], [51, 32], [47, 32]], '#657950');
        poly([[51, 27], [58, 27], [58, 24], [72, 24], [72, 21], [84, 21], [84, 19], [97, 19], [97, 23], [108, 23], [108, 26], [113, 26], [113, 28], [98, 28], [98, 26], [85, 26], [85, 28], [65, 28], [65, 30], [51, 30]], '#8f9b5b');
        rect(62, 23, 10, 1, '#b4b278');
        rect(86, 21, 9, 1, '#b4b278');
        // Scattered dry grass, sparse enough to leave the lion's path clear.
        for (const [x, y] of [[35, 75], [54, 78], [89, 70], [117, 77], [148, 69], [209, 76], [285, 74], [263, 80], [98, 81]]) {
            rect(x, y, 5, 1, '#b38b51');
            rect(x + 2, y - 2, 1, 2, '#b38b51');
            rect(x + 4, y - 1, 1, 1, '#d0a363');
        }
        rect(121, 71, 3, 1, '#bfa06d');
        rect(178, 81, 4, 1, '#c29c61');
        rect(292, 77, 2, 1, '#a98854');
    }
    function symbol(x: number, y: number, k: "offer" | "search") {
        if (k === 'offer') {
            poly([[x + 7, y], [x + 15, y + 7], [x + 13, y + 7], [x + 13, y + 14], [x + 9, y + 14], [x + 9, y + 9], [x + 6, y + 9], [x + 6, y + 14], [x + 2, y + 14], [x + 2, y + 7], [x, y + 7]], teal);
        }
        else {
            rect(x + 1, y, 9, 2, teal);
            rect(x, y + 2, 2, 8, teal);
            rect(x + 9, y + 2, 2, 8, teal);
            rect(x + 1, y + 10, 9, 2, teal);
            rect(x + 3, y + 3, 5, 6, '#a8ccc2');
            rect(x + 9, y + 10, 3, 3, teal);
            rect(x + 12, y + 13, 3, 3, teal);
            rect(x + 13, y + 14, 2, 2, gold);
        }
    }
    function note(x: number, y: number, k: "offer" | "search", lit = false) { rect(x + 1, y + 1, 24, 21, '#53786a'); rect(x, y, 24, 21, lit ? '#fff5cd' : cream); rect(x + 1, y + 1, 22, 19, lit ? '#f9e3a9' : (k === 'offer' ? '#d5e5e9' : '#f1d8c6')); rect(x + 2, y + 2, 20, 17, cream); symbol(x + 4, y + 3, k); }
    function board() { rect(226, 38, 5, 36, teal); rect(269, 38, 5, 36, teal); rect(228, 40, 2, 32, '#597b6d'); rect(271, 40, 2, 32, '#597b6d'); rect(219, 26, 62, 40, '#55746a'); rect(218, 24, 62, 40, teal); rect(220, 26, 58, 36, '#d0a578'); rect(222, 28, 54, 32, '#e7c3a8'); rect(222, 28, 54, 2, '#f3d9b8'); rect(222, 58, 54, 2, '#be9b75'); }
    function sparkle(x: number, y: number, size: number) { rect(x - size, y, 2 * size + 1, 1, gold); rect(x, y - size, 1, 2 * size + 1, gold); rect(x, y, 1, 1, '#fff6d0'); }
    return function draw(t: number) {
        background(t);
        board();
        let x, row, col, hop = 0;
        if (t < 1.6) {
            x = lerp(22, 183, t / 1.6);
            row = 3;
            col = Math.floor(t * 13) % 6;
        }
        else if (t < 2.7) {
            x = 183;
            row = 0;
            col = 0;
        }
        else if (t < 3.12) {
            x = lerp(183, 167, (t - 2.7) / .42);
            row = 1;
            col = Math.floor((t - 2.7) * 10) % 6;
        }
        else if (t < 3.8) {
            x = 167;
            row = 4;
            col = Math.min(5, Math.floor((t - 3.12) / .68 * 6));
            hop = Math.sin(Math.PI * (t - 3.12) / .68) * 9;
        }
        else {
            x = 167;
            row = 0;
            col = 0;
        }
        if (t >= 2.22)
            note(237, 34, kind, t < 2.75);
        if (t >= 2.22) {
            const py = lerp(24, 30, (t - 2.22) / .16);
            c.drawImage(pin, Math.round(244), Math.round(py), 11, 11);
        }
        if (t >= 2.36 && t < 3.02) {
            const p = (t - 2.36) / .66;
            for (const [dx, dy, s] of [[-18, -6, 3], [15, -11, 2], [22, 9, 3], [-13, 14, 2]]) {
                if (p < .75 || s === 2)
                    sparkle(249 + dx * (.8 + p * .3), 44 + dy * (.8 + p * .3), s);
            }
        }
        rect(x + 10, 77, 26, 1, '#b39362');
        c.save();
        c.translate(Math.round(x) + 40, Math.round(50 - hop));
        c.scale(-1, 1);
        c.drawImage(lion, col * 40, row * 26, 40, 26, 0, 0, 40, 26);
        c.restore();
        if (t < 1.83) {
            const y = 65 + (t < 1.6 ? Math.floor(Math.sin(t * 30) * 1.5) : 0);
            c.save();
            c.translate(Math.round(x + 34), y);
            rect(0, 0, 8, 6, teal);
            rect(1, 1, 6, 4, cream);
            rect(3, 2, 3, 2, kind === 'offer' ? '#80a8ba' : '#d7ad90');
            c.restore();
        }
        else if (t < 2.22) {
            const p = ease(clamp((t - 1.83) / .39));
            const nx = lerp(217, 237, p), ny = lerp(65, 34, p), w = lerp(8, 24, p), h = lerp(6, 21, p);
            rect(nx, ny, w, h, teal);
            rect(nx + 1, ny + 1, w - 2, h - 2, cream);
            if (w > 18)
                symbol(nx + 4, ny + 3, kind);
        }
        if (t >= 3.29 && t < 3.68) {
            sparkle(180, 42, 2);
            sparkle(207, 45, 2);
        }
    };
}
