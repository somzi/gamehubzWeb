/**
 * The rasterizer behind the share cards.
 *
 * Mobile builds each card out of React Native views and hands the tree to `react-native-view-shot`.
 * The web has two ways to do the same thing and they are not equivalent:
 *
 *  1. **DOM → image** (`html-to-image` / `dom-to-image-more`). Serializes the card's DOM into an
 *     SVG `<foreignObject>` and draws that into a canvas. Cheap to write — the on-screen card *is*
 *     the export source — but the export is a *re-render* of the DOM by the SVG rasterizer, so it
 *     can differ from what the user just looked at: `foreignObject` is famously unreliable in
 *     WebKit, web fonts have to be re-fetched and inlined as data URIs or they silently swap to a
 *     fallback, and a remote `<img>` the fetch-and-inline step can't reach comes out blank.
 *  2. **Draw the card with the 2D context.** More code (everything below), but the preview and the
 *     export are *the same pixels* — the `<canvas>` shown in the modal is the element the PNG is
 *     encoded from. The "renders on screen, exports blank" failure mode is not merely unlikely,
 *     it is unrepresentable. It also adds no dependency and no bundle weight.
 *
 * This file takes (2). The poster is laid out in **design units** at `POSTER_WIDTH` — the same 360
 * the mobile poster clamps to — and painted at `POSTER_SCALE`, so the PNG is 1080 px wide however
 * the preview happens to be sized on screen.
 *
 * Height comes from a **two-pass paint**: the same draw callback runs once against a `Painter` in
 * measuring mode (text metrics real, every paint op skipped) to learn how tall the card came out,
 * then again for real once the canvas has been sized. That keeps the layout arithmetic in one
 * place instead of duplicating it as a height formula per card.
 */

/** Poster width in design units — mobile clamps its poster to 288…360; the web picks the top. */
export const POSTER_WIDTH = 360;
/** Design units → device pixels. 360 × 3 = a 1080 px-wide PNG. */
export const POSTER_SCALE = 3;

/**
 * Matches the `body` stack in index.css. There is no `@font-face` and no font link in index.html,
 * so this resolves to whatever the DOM resolves to — canvas and page agree by construction.
 */
const FONT_STACK = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export type FontWeight = 400 | 600 | 700 | 800;
export type TextAlign = 'left' | 'center' | 'right';

/** A gradient stop list: bare colors are spread evenly, or give explicit `[offset, color]` pairs. */
export type GradientStops = readonly (string | readonly [number, string])[];

// ─── Icon geometry ───────────────────────────────────────────────────────────
// The cards need icons *inside* the canvas, where a lucide-react component is no use. These are
// the same icons' primitives, copied from lucide-react v0.544's icon nodes and drawn with the
// library's own defaults (24×24 box, fill none, stroke-width 2, round caps and joins). Keeping the
// geometry inline means no async image decode and nothing that could taint the canvas.

type IconPrim =
    | readonly ['path', string]
    | readonly ['circle', number, number, number]
    | readonly ['line', number, number, number, number]
    | readonly ['rect', number, number, number, number, number];

const ICONS = {
    /** lucide `gamepad-2` */
    gamepad2: [
        ['line', 6, 11, 10, 11],
        ['line', 8, 9, 8, 13],
        ['line', 15, 12, 15.01, 12],
        ['line', 18, 10, 18.01, 10],
        ['path', 'M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z'],
    ],
    /** lucide `trophy` */
    trophy: [
        ['path', 'M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978'],
        ['path', 'M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978'],
        ['path', 'M18 9h1.5a1 1 0 0 0 0-5H18'],
        ['path', 'M4 22h16'],
        ['path', 'M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z'],
        ['path', 'M6 9H4.5a1 1 0 0 1 0-5H6'],
    ],
    /** lucide `users` */
    users: [
        ['path', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2'],
        ['path', 'M16 3.128a4 4 0 0 1 0 7.744'],
        ['path', 'M22 21v-2a4 4 0 0 0-3-3.87'],
        ['circle', 9, 7, 4],
    ],
    /** lucide `list` */
    list: [
        ['path', 'M3 5h.01'],
        ['path', 'M3 12h.01'],
        ['path', 'M3 19h.01'],
        ['path', 'M8 5h13'],
        ['path', 'M8 12h13'],
        ['path', 'M8 19h13'],
    ],
    /** lucide `globe` */
    globe: [
        ['circle', 12, 12, 10],
        ['path', 'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20'],
        ['path', 'M2 12h20'],
    ],
    /** lucide `lock` */
    lock: [
        ['rect', 3, 11, 18, 11, 2],
        ['path', 'M7 11V7a5 5 0 0 1 10 0v4'],
    ],
    /** lucide `check` */
    check: [
        ['path', 'M20 6 9 17l-5-5'],
    ],
} as const satisfies Record<string, readonly IconPrim[]>;

export type PosterIconName = keyof typeof ICONS;

// ─── Path helpers ────────────────────────────────────────────────────────────

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, rr);
        return;
    }
    // Pre-2023 Safari/Firefox have no roundRect; four arcTos draw the same outline.
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
}

// ─── Painter ─────────────────────────────────────────────────────────────────

export interface TextOptions {
    size: number;
    weight?: FontWeight;
    color: string;
    align?: TextAlign;
    /** Absolute extra advance between glyphs, like RN's `letterSpacing`. */
    tracking?: number;
}

/**
 * Thin wrapper over a 2D context that (a) knows how to draw the shapes these posters are made of
 * and (b) can run in **measuring mode**, where text metrics still work but nothing is painted.
 *
 * Every y coordinate a text method takes is the *middle* of the line box, not a baseline —
 * `textBaseline` is pinned to `middle` so a layout can be expressed as a stack of line heights the
 * way the React Native original is.
 */
export class Painter {
    readonly ctx: CanvasRenderingContext2D;
    readonly measuring: boolean;

    constructor(ctx: CanvasRenderingContext2D, measuring: boolean) {
        this.ctx = ctx;
        this.measuring = measuring;
        ctx.textBaseline = 'middle';
    }

    /** A measuring twin sharing this context — how a container sizes its children before painting. */
    dry(): Painter {
        return this.measuring ? this : new Painter(this.ctx, true);
    }

    // ── Fills ────────────────────────────────────────────────────────────────

    /** Linear gradient between two points. Works while measuring too (harmless, and keeps callers simple). */
    linear(x0: number, y0: number, x1: number, y1: number, stops: GradientStops): CanvasGradient {
        const g = this.ctx.createLinearGradient(x0, y0, x1, y1);
        stops.forEach((stop, i) => {
            if (typeof stop === 'string') g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), stop);
            else g.addColorStop(stop[0], stop[1]);
        });
        return g;
    }

    rect(x: number, y: number, w: number, h: number, fill: string | CanvasGradient) {
        if (this.measuring) return;
        this.ctx.fillStyle = fill;
        this.ctx.fillRect(x, y, w, h);
    }

    roundRect(x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
        if (this.measuring) return;
        roundRectPath(this.ctx, x, y, w, h, r);
        this.ctx.fillStyle = fill;
        this.ctx.fill();
    }

    strokeRoundRect(x: number, y: number, w: number, h: number, r: number, stroke: string, lineWidth = 1) {
        if (this.measuring) return;
        // Inset by half the stroke so the border sits inside the box, as a CSS border does.
        const i = lineWidth / 2;
        roundRectPath(this.ctx, x + i, y + i, w - lineWidth, h - lineWidth, Math.max(0, r - i));
        this.ctx.strokeStyle = stroke;
        this.ctx.lineWidth = lineWidth;
        this.ctx.stroke();
    }

    circle(cx: number, cy: number, r: number, fill: string | CanvasGradient) {
        if (this.measuring) return;
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
        this.ctx.fillStyle = fill;
        this.ctx.fill();
    }

    /**
     * Stroked circle, optionally a partial one. `dash`/`rotate` cover the win-rate donut:
     * a `[filled, circumference]` dash starting at 12 o'clock.
     */
    ring(cx: number, cy: number, r: number, stroke: string | CanvasGradient, lineWidth: number, opts: {
        alpha?: number;
        dash?: [number, number];
        round?: boolean;
        rotate?: number;
    } = {}) {
        if (this.measuring) return;
        const { ctx } = this;
        ctx.save();
        if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
        if (opts.rotate) {
            ctx.translate(cx, cy);
            ctx.rotate(opts.rotate);
            ctx.translate(-cx, -cy);
        }
        if (opts.dash) ctx.setLineDash(opts.dash);
        ctx.lineCap = opts.round ? 'round' : 'butt';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
        ctx.restore();
    }

    /** A soft radial glow: `color` at the centre fading to fully transparent at `r`. */
    glow(cx: number, cy: number, r: number, color: string, opacity: number) {
        if (this.measuring) return;
        const g = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, withAlpha(color, opacity));
        g.addColorStop(1, withAlpha(color, 0));
        this.circle(cx, cy, r, g);
    }

    /** Runs `body` with drawing clipped to a rounded rectangle. */
    clipRoundRect(x: number, y: number, w: number, h: number, r: number, body: () => void) {
        if (this.measuring) {
            body();
            return;
        }
        this.ctx.save();
        roundRectPath(this.ctx, x, y, w, h, r);
        this.ctx.clip();
        body();
        this.ctx.restore();
    }

    // ── Text ─────────────────────────────────────────────────────────────────

    private setFont(size: number, weight: FontWeight) {
        this.ctx.font = `${weight} ${size}px ${FONT_STACK}`;
    }

    /** Advance width, including tracking between glyphs (never after the last one). */
    width(text: string, size: number, weight: FontWeight = 400, tracking = 0): number {
        this.setFont(size, weight);
        const base = this.ctx.measureText(text).width;
        if (!tracking) return base;
        return base + tracking * Math.max(0, [...text].length - 1);
    }

    /**
     * RN's `adjustsFontSizeToFit` + `minimumFontScale` + `numberOfLines={1}` in one call: shrink
     * until it fits, and if the floor still overflows, ellipsize.
     */
    fitText(text: string, maxWidth: number, size: number, weight: FontWeight = 400, minScale = 0.5, tracking = 0): {
        size: number;
        text: string;
    } {
        let s = size;
        const min = Math.max(6, size * minScale);
        while (s > min && this.width(text, s, weight, tracking) > maxWidth) s -= 0.5;
        if (this.width(text, s, weight, tracking) <= maxWidth) return { size: s, text };
        let clipped = text;
        while (clipped.length > 1 && this.width(`${clipped}…`, s, weight, tracking) > maxWidth) {
            clipped = clipped.slice(0, -1);
        }
        return { size: s, text: `${clipped}…` };
    }

    /**
     * The multi-line counterpart: greedy word wrap, shrinking the font until the text fits inside
     * `maxLines`. The last line is ellipsized if even the floor can't hold it.
     */
    fitLines(text: string, maxWidth: number, size: number, weight: FontWeight, maxLines: number, minScale = 0.7): {
        size: number;
        lines: string[];
    } {
        const min = Math.max(6, size * minScale);
        for (let s = size; s >= min; s -= 0.5) {
            const lines = this.wrap(text, maxWidth, s, weight);
            if (lines.length <= maxLines) return { size: s, lines };
        }
        const lines = this.wrap(text, maxWidth, min, weight).slice(0, maxLines);
        const last = lines.length - 1;
        if (last >= 0) lines[last] = this.fitText(lines[last], maxWidth, min, weight, 1).text;
        return { size: min, lines };
    }

    private wrap(text: string, maxWidth: number, size: number, weight: FontWeight): string[] {
        const words = text.split(/\s+/).filter(Boolean);
        if (!words.length) return [''];
        const lines: string[] = [];
        let line = words[0];
        for (let i = 1; i < words.length; i++) {
            const candidate = `${line} ${words[i]}`;
            if (this.width(candidate, size, weight) <= maxWidth) line = candidate;
            else {
                lines.push(line);
                line = words[i];
            }
        }
        lines.push(line);
        return lines;
    }

    /** Draws one line, centred vertically on `yMiddle`. */
    text(text: string, x: number, yMiddle: number, opts: TextOptions) {
        if (this.measuring) return;
        const { size, weight = 400, color, align = 'left', tracking = 0 } = opts;
        this.setFont(size, weight);
        this.ctx.fillStyle = color;
        if (!tracking) {
            this.ctx.textAlign = align;
            this.ctx.fillText(text, x, yMiddle);
            return;
        }
        // Tracking is applied glyph by glyph rather than via ctx.letterSpacing: that property is
        // still missing in older Safari, and hand-placing every glyph makes the output identical
        // everywhere instead of "letter-spaced where supported".
        const chars = [...text];
        const advances = chars.map(c => this.ctx.measureText(c).width);
        const total = advances.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
        let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
        this.ctx.textAlign = 'left';
        chars.forEach((c, i) => {
            this.ctx.fillText(c, cursor, yMiddle);
            cursor += advances[i] + tracking;
        });
    }

    // ── Icons & images ───────────────────────────────────────────────────────

    /** Draws a lucide icon centred on (cx, cy), scaled from its 24×24 box to `size`. */
    icon(name: PosterIconName, cx: number, cy: number, size: number, color: string, strokeWidth = 2) {
        if (this.measuring) return;
        const { ctx } = this;
        ctx.save();
        ctx.translate(cx - size / 2, cy - size / 2);
        ctx.scale(size / 24, size / 24);
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const prim of ICONS[name] as readonly IconPrim[]) {
            switch (prim[0]) {
                case 'path':
                    ctx.stroke(new Path2D(prim[1]));
                    break;
                case 'circle':
                    ctx.beginPath();
                    ctx.arc(prim[1], prim[2], prim[3], 0, Math.PI * 2);
                    ctx.stroke();
                    break;
                case 'line':
                    ctx.beginPath();
                    ctx.moveTo(prim[1], prim[2]);
                    ctx.lineTo(prim[3], prim[4]);
                    ctx.stroke();
                    break;
                case 'rect':
                    roundRectPath(ctx, prim[1], prim[2], prim[3], prim[4], prim[5]);
                    ctx.stroke();
                    break;
            }
        }
        ctx.restore();
    }

    /** `object-fit: cover` inside a rounded box. */
    imageCover(img: HTMLImageElement | HTMLCanvasElement | ImageBitmap, x: number, y: number, w: number, h: number, radius: number) {
        if (this.measuring) return;
        const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
        const ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
        if (!iw || !ih) return;
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        this.clipRoundRect(x, y, w, h, radius, () => {
            this.ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        });
    }
}

// ─── Colors ──────────────────────────────────────────────────────────────────

/** `#RRGGBB` / `#RGB` / `rgb(a)()` → the same color at `alpha`. Anything else is returned as-is. */
export function withAlpha(color: string, alpha: number): string {
    const hex = color.trim();
    if (hex.startsWith('#')) {
        const body = hex.slice(1);
        const full = body.length === 3 ? [...body].map(c => c + c).join('') : body.slice(0, 6);
        const n = parseInt(full, 16);
        if (Number.isNaN(n)) return hex;
        return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
    }
    const m = hex.match(/^rgba?\(([^)]+)\)$/i);
    if (m) {
        const [r, g, b] = m[1].split(',').map(v => v.trim());
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return hex;
}

// ─── Rendering ───────────────────────────────────────────────────────────────

/** A whole poster: paints itself and reports its height in design units. */
export type PosterDraw = (p: Painter) => number;

/**
 * Loads an image the canvas is allowed to read back.
 *
 * `crossOrigin = 'anonymous'` is the whole point: without it the browser will happily draw a remote
 * avatar and then poison the canvas, so `toBlob` throws a SecurityError at export time and the card
 * fails *after* it already looked fine. With it, a host that doesn't send `Access-Control-Allow-Origin`
 * fails at *load* time instead, which is recoverable — the caller falls back to the initial-letter
 * emblem and the export still works. Cloudinary sends `Access-Control-Allow-Origin: *` on its
 * delivery URLs, so the normal path succeeds.
 */
export function loadShareImage(url: string): Promise<HTMLImageElement | null> {
    return new Promise(resolve => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.referrerPolicy = 'no-referrer';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
    });
}

/**
 * Runs `draw` twice — once to measure, once to paint — and hands back the finished canvas.
 * The element returned is the one the modal shows *and* the one the PNG is encoded from.
 */
export async function renderPoster(draw: PosterDraw): Promise<HTMLCanvasElement> {
    // A font swapping in mid-paint would leave the PNG measured for one face and drawn in another.
    await document.fonts?.ready;

    const canvas = document.createElement('canvas');
    const measureCtx = canvas.getContext('2d');
    if (!measureCtx) throw new Error('Canvas 2D is unavailable in this browser.');

    const height = Math.ceil(draw(new Painter(measureCtx, true)));

    canvas.width = Math.round(POSTER_WIDTH * POSTER_SCALE);
    canvas.height = Math.round(height * POSTER_SCALE);
    // Sizing the canvas resets the context, so scaling has to happen after it.
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is unavailable in this browser.');
    ctx.scale(POSTER_SCALE, POSTER_SCALE);
    draw(new Painter(ctx, false));

    return canvas;
}

/** PNG blob for a rendered poster. Rejects if the canvas was tainted or the encode failed. */
export function posterToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        try {
            canvas.toBlob(blob => {
                if (blob) resolve(blob);
                else reject(new Error('The browser could not encode the card as a PNG.'));
            }, 'image/png');
        } catch (error) {
            // A tainted canvas throws SecurityError here rather than returning null.
            reject(error instanceof Error ? error : new Error('The card image could not be exported.'));
        }
    });
}

let fileShareSupport: boolean | null = null;

/**
 * Whether this browser can put a PNG into the system share sheet. True on most mobile browsers,
 * false on nearly every desktop one, which is why the card modal offers a download instead.
 */
export function canShareImageFile(): boolean {
    if (fileShareSupport !== null) return fileShareSupport;
    try {
        const probe = new File([new Uint8Array()], 'card.png', { type: 'image/png' });
        fileShareSupport = !!navigator.canShare?.({ files: [probe] }) && typeof navigator.share === 'function';
    } catch {
        fileShareSupport = false;
    }
    return fileShareSupport;
}
