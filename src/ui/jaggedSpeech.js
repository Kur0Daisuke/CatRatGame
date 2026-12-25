import { getLanguage } from '../i18n/index.js';

function hashString(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
}

function kick(seed, index, amp, pinned) {
    if (pinned) return 0;
    return Math.sin(seed * 0.017 + index * 2.15) * amp;
}

function edgePoints(x0, y0, x1, y1, steps, axis, seed, amp, start) {
    const pts = [];
    for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const pin = s === 0 || s === steps;
        const k = kick(seed, start + s, amp, pin);
        pts.push([
            x0 + (x1 - x0) * t + (axis === 'x' ? k : 0),
            y0 + (y1 - y0) * t + (axis === 'y' ? k : 0)
        ]);
    }
    return pts;
}

/** Comic balloon with a torn outline and a tail toward the speaker. */
export function traceJaggedBubble(ctx, { x, y, w, h, tail = 'none', seed = 1, amp = 6 }) {
    const reach = tail === 'right' ? amp * 8 : amp * 5.8;
    const cols = 8;
    const rows = 4;
    let n = 0;
    const top = edgePoints(x, y, x + w, y, cols, 'y', seed, amp, n);
    n += cols + 1;

    let right;
    if (tail === 'right') {
        const y0 = y + h * 0.34;
        const y1 = y + h * 0.66;
        const upper = edgePoints(x + w, y, x + w, y0, 2, 'x', seed, amp, n);
        n += 3;
        const lower = edgePoints(x + w, y1, x + w, y + h, 2, 'x', seed, amp, n);
        n += 3;
        right = [
            ...upper,
            [x + w + reach, y + h * 0.5 + kick(seed, n, amp * 0.35, false)],
            ...lower.slice(1)
        ];
    } else {
        right = edgePoints(x + w, y, x + w, y + h, rows, 'x', seed, amp, n).slice(1);
        n += rows + 1;
    }

    let bottom;
    if (tail === 'bottom') {
        const mid = x + w * 0.5;
        const leftX = mid - w * 0.1;
        const rightX = mid + w * 0.1;
        const toGap = edgePoints(x + w, y + h, rightX, y + h, 3, 'y', seed, amp, n);
        n += 4;
        const after = edgePoints(leftX, y + h, x, y + h, 3, 'y', seed, amp, n);
        bottom = [
            ...toGap,
            [mid + kick(seed, n, amp * 0.25, false), y + h + reach],
            ...after.slice(1)
        ];
    } else {
        bottom = edgePoints(x + w, y + h, x, y + h, cols, 'y', seed, amp, n).slice(1);
        n += cols + 1;
    }

    let left = edgePoints(x, y + h, x, y, rows, 'x', seed, amp, n).slice(1, -1);
    if (tail === 'left') {
        const lower = edgePoints(x, y + h, x, y + h * 0.66, 2, 'x', seed, amp, n);
        const upper = edgePoints(x, y + h * 0.34, x, y, 2, 'x', seed, amp, n + 3);
        left = [...lower.slice(1), [x - reach, y + h * 0.5 + kick(seed, n, amp * 0.35, false)], ...upper.slice(0, -1)];
    }

    const pts = [...top, ...right, ...bottom, ...left];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
}

function speechFont(weight, fontPx) {
    const lang = getLanguage();
    if (lang === 'my') return `${weight} ${fontPx}px "Noto Sans Myanmar", sans-serif`;
    if (lang === 'ja') return `${weight} ${fontPx}px "Noto Sans JP", sans-serif`;
    return `${weight} ${fontPx}px "Special Elite", Georgia, serif`;
}

function graphemes(text) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(String(text))].map((part) => part.segment);
    }
    return [...String(text)];
}

function wrapChars(ctx, text, maxWidth) {
    const chars = graphemes(text);
    const lines = [];
    let line = '';
    for (const ch of chars) {
        const next = line + ch;
        if (line && ctx.measureText(next).width > maxWidth) {
            lines.push(line);
            line = ch;
        } else {
            line = next;
        }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
}

function wrapLines(ctx, text, maxWidth) {
    const source = String(text).trim();
    if (!source) return [''];
    const lang = getLanguage();
    if (lang === 'ja' || !/\s/.test(source)) return wrapChars(ctx, source, maxWidth);

    const words = source.split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
        if (ctx.measureText(word).width > maxWidth) {
            if (line) lines.push(line);
            const broken = wrapChars(ctx, word, maxWidth);
            lines.push(...broken.slice(0, -1));
            line = broken.at(-1) || '';
            continue;
        }
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > maxWidth) {
            lines.push(line);
            line = word;
        } else {
            line = next;
        }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} text
 * @param {string} fill
 * @param {{ tail?: 'bottom' | 'right' | 'none', compact?: boolean }} [options]
 */
export function paintJaggedSpeech(canvas, text, fill, { tail = 'bottom', compact = false } = {}) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const tailPad = tail === 'bottom' ? Math.round(h * 0.2) : tail === 'right' ? Math.round(w * 0.12) : 8;
    const box = {
        x: 16,
        y: 14,
        w: w - 32 - (tail === 'right' ? tailPad : 0),
        h: h - 28 - (tail === 'bottom' ? tailPad : 0),
        tail,
        seed: hashString(`${text}|${fill}|${tail}`),
        amp: Math.max(5, Math.round(Math.min(w, h) * 0.028))
    };

    traceJaggedBubble(ctx, box);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#24180f';
    ctx.lineWidth = Math.max(7, Math.round(h * 0.045));
    ctx.stroke();
    ctx.strokeStyle = '#fffaf3';
    ctx.lineWidth = Math.max(3, Math.round(h * 0.016));
    ctx.stroke();

    const long = graphemes(text).length > 34;
    let fontPx = compact ? Math.round(h * .21) : Math.max(18, Math.round(h * (long ? 0.105 : 0.125)));
    ctx.fillStyle = '#1a120c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let lines;
    while (true) {
        ctx.font = speechFont(700, fontPx);
        lines = wrapLines(ctx, text, box.w - fontPx * (compact ? .72 : 1.4));
        if (!compact || lines.length * fontPx * 1.18 <= box.h - 16 || fontPx <= 20) break;
        fontPx -= 2;
    }
    const lineH = fontPx * 1.18;
    let ty = box.y + box.h / 2 - ((lines.length - 1) * lineH) / 2;
    for (const line of lines) {
        ctx.fillText(line, box.x + box.w / 2, ty, box.w - 28);
        ty += lineH;
    }
}
