import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Link2, Loader2, Share2, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { StatusModal } from './StatusModal';
import { downloadBlob, safeFileBase } from '../../lib/download';
import type { ShareResult } from '../../lib/share';
import { isShareDismissal } from '../../lib/share';
import {
    canShareImageFile,
    POSTER_WIDTH,
    Painter,
    posterToPngBlob,
    renderPoster,
} from '../../lib/posterCanvas';
import type { GradientStops, PosterDraw, PosterIconName } from '../../lib/posterCanvas';

/**
 * Web port of gamehubz-mobile/src/components/modals/ShareCardShell.tsx — shared chrome and poster
 * building blocks for the three in-app share cards (player / hub / tournament).
 *
 * The mobile shell wraps the poster in a `<View ref>` and screenshots it with
 * `react-native-view-shot`. Here the poster is never a DOM tree at all: each card supplies a
 * `PosterDraw` callback that paints itself with `lib/posterCanvas`, and the `<canvas>` the shell
 * displays *is* the image that gets shared. See the header of `lib/posterCanvas.ts` for why the
 * DOM-rasterizer route was passed over.
 *
 * The mobile primitives below (`PosterRoot`, `CardFrame`, `EmblemRing`, `SideStat`, `StatDivider`,
 * `StatRing`, `StatPill`, `PosterWordmark`) survive one-for-one as `draw*` painters with the same
 * geometry, so a card file reads next to its mobile original.
 *
 * Deviations from mobile, all deliberate:
 *  - `expo-sharing` becomes `navigator.share({ files })` where the browser has it — most mobile
 *    browsers — and a plain download everywhere else. The primary button says which one it is.
 *  - The poster is snapshotted when the modal *opens*. Mobile re-renders live because its poster is
 *    a view tree; here re-painting on every parent render would be wasted work on a still image.
 *  - `Alert.alert('Share failed', …)` becomes a StatusModal, per the repo's convention.
 */

// ─── Poster geometry (design units — see POSTER_WIDTH) ───────────────────────

const PAD_X = 16;
const PAD_TOP = 26;
const PAD_BOTTOM = 20;
const POSTER_BG = '#06070D';
const CARD_BG = '#0B111D';
const HAIRLINE = 1;
const CARD_RADIUS = 28;
const BANNER_H = 112;
const CONTENT_PAD_X = 18;
const CONTENT_PAD_BOTTOM = 24;
/** The emblem overlaps the banner by half its height (mobile's `marginTop: -56`). */
const CONTENT_OVERLAP = 56;
const EMBLEM_SIZE = 112;

const FRAME_X = PAD_X;
const FRAME_W = POSTER_WIDTH - PAD_X * 2;
const INNER_X = FRAME_X + HAIRLINE;
const INNER_W = FRAME_W - HAIRLINE * 2;
/** Where a card's content column starts and how wide it is — what `drawCardFrame` hands its body. */
export const CONTENT_X = INNER_X + CONTENT_PAD_X;
export const CONTENT_W = INNER_W - CONTENT_PAD_X * 2;
export const CONTENT_CENTER = POSTER_WIDTH / 2;

const LABEL_COLOR = '#64748B';
const VALUE_COLOR = '#F8FAFC';
const DIVIDER_COLOR = 'rgba(148,163,184,0.12)';
const LABEL_LINE_H = 12;

/** Paints top-to-bottom from `top` and returns how tall it came out. */
export type BlockDraw = (p: Painter, x: number, w: number, top: number) => number;

// ─── Poster primitives ───────────────────────────────────────────────────────

/** Dark poster background with two soft radial glows in the card's accent colors. */
export function drawPoster(
    p: Painter,
    glowA: string,
    glowB: string,
    body: (p: Painter, top: number) => number,
): number {
    const bodyHeight = body(p.dry(), PAD_TOP);
    const height = PAD_TOP + bodyHeight + PAD_BOTTOM;
    if (p.measuring) return height;

    p.rect(0, 0, POSTER_WIDTH, height, POSTER_BG);
    p.rect(0, 0, POSTER_WIDTH, height, p.linear(0, 0, 0, height, ['#0D1224', '#06070D']));
    // Mobile positions these as absolutely-placed SVG boxes; these are the same circle centres.
    p.glow(40, 40, 130, glowA, 0.22);
    p.glow(POSTER_WIDTH - 40, height - 30, 140, glowB, 0.2);

    body(p, PAD_TOP);
    return height;
}

/**
 * Gradient-hairline card with a decorated banner. `body` renders below the banner with a -56
 * offset so a 112-unit emblem overlaps it halfway.
 */
export function drawCardFrame(
    p: Painter,
    top: number,
    hairlineColors: GradientStops,
    bannerColors: GradientStops,
    body: BlockDraw,
): number {
    const innerTop = top + HAIRLINE;
    const bannerBottom = innerTop + BANNER_H;
    const contentTop = bannerBottom - CONTENT_OVERLAP;

    const contentH = body(p.dry(), CONTENT_X, CONTENT_W, contentTop);
    const innerH = BANNER_H - CONTENT_OVERLAP + contentH + CONTENT_PAD_BOTTOM;
    const frameH = innerH + HAIRLINE * 2;
    if (p.measuring) return frameH;

    p.roundRect(FRAME_X, top, FRAME_W, frameH, CARD_RADIUS,
        p.linear(FRAME_X, top, FRAME_X + FRAME_W, top + frameH, hairlineColors));

    p.clipRoundRect(INNER_X, innerTop, INNER_W, innerH, CARD_RADIUS - HAIRLINE, () => {
        p.rect(INNER_X, innerTop, INNER_W, innerH, CARD_BG);

        p.clipRoundRect(INNER_X, innerTop, INNER_W, BANNER_H, 0, () => {
            p.rect(INNER_X, innerTop, INNER_W, BANNER_H,
                p.linear(INNER_X, innerTop, INNER_X + INNER_W, innerTop + BANNER_H * 0.7, bannerColors));
            // Decorative concentric rings, offscreen to the top-right and clipped by the banner.
            const ringCx = INNER_X + INNER_W - 50;
            const ringCy = innerTop + 40;
            p.ring(ringCx, ringCy, 52, 'rgba(255,255,255,0.10)', 1);
            p.ring(ringCx, ringCy, 78, 'rgba(255,255,255,0.07)', 1);
            p.ring(ringCx, ringCy, 104, 'rgba(255,255,255,0.05)', 1);
            // Soft top shine.
            p.rect(INNER_X, innerTop, INNER_W, 54,
                p.linear(0, innerTop, 0, innerTop + 54, ['rgba(255,255,255,0.14)', 'rgba(255,255,255,0)']));
        });
    });

    body(p, CONTENT_X, CONTENT_W, contentTop);
    return frameH;
}

/**
 * 112-unit gradient ring for the avatar / logo / trophy emblem overlapping the banner. `body`
 * gets the 100×100 box inside it.
 */
export function drawEmblemRing(
    p: Painter,
    centerX: number,
    top: number,
    colors: GradientStops,
    body: (p: Painter, x: number, y: number, size: number, radius: number) => void,
): number {
    const x = centerX - EMBLEM_SIZE / 2;
    p.roundRect(x, top, EMBLEM_SIZE, EMBLEM_SIZE, 32,
        p.linear(x, top, x + EMBLEM_SIZE, top + EMBLEM_SIZE, colors));
    p.roundRect(x + 2, top + 2, EMBLEM_SIZE - 4, EMBLEM_SIZE - 4, 30, CARD_BG);
    body(p, x + 6, top + 6, EMBLEM_SIZE - 12, 25);
    return EMBLEM_SIZE;
}

/** The initial-letter emblem every card falls back to when there is no usable image. */
export function drawInitialEmblem(
    p: Painter,
    initial: string,
    x: number,
    y: number,
    size: number,
    radius: number,
    colors: GradientStops,
    textColor: string,
) {
    p.roundRect(x, y, size, size, radius, p.linear(x, y, x + size, y + size, colors));
    p.text(initial, x + size / 2, y + size / 2, { size: 44, weight: 800, color: textColor, align: 'center' });
}

export interface SideStatSpec {
    icon: PosterIconName;
    iconColor: string;
    value: string | number;
    label: string;
    valueColor?: string;
    valueSize?: number;
}

/** Icon + big value + tiny label column for the sides of the stats row. */
export function sideStatHeight(spec: SideStatSpec): number {
    return 15 + 5 + (spec.valueSize ?? 24) + 2 + 3 + LABEL_LINE_H;
}

export function drawSideStat(p: Painter, spec: SideStatSpec, x: number, w: number, top: number) {
    const valueSize = spec.valueSize ?? 24;
    const cx = x + w / 2;
    const textW = w - 8; // mobile's paddingHorizontal: 4

    p.icon(spec.icon, cx, top + 7.5, 15, spec.iconColor, 2);

    const value = p.fitText(String(spec.value), textW, valueSize, 800, 0.5);
    p.text(value.text, cx, top + 20 + (valueSize + 2) / 2, {
        size: value.size,
        weight: 800,
        color: spec.valueColor ?? VALUE_COLOR,
        align: 'center',
    });

    const labelTop = top + 20 + valueSize + 2 + 3;
    const label = p.fitText(spec.label, textW, 9, 700, 0.7, 1.2);
    p.text(label.text, cx, labelTop + LABEL_LINE_H / 2, {
        size: label.size,
        weight: 700,
        color: LABEL_COLOR,
        align: 'center',
        tracking: 1.2,
    });
}

export function drawStatDivider(p: Painter, x: number, centerY: number) {
    p.rect(x, centerY - 22, 1, 44, DIVIDER_COLOR);
}

/**
 * Full gradient ring with a value + label inside — the hub/tournament counterpart of the player
 * card's win-rate donut.
 */
export const STAT_RING_SIZE = 116;
const STAT_RING_RADIUS = 48;

export function drawStatRing(
    p: Painter,
    x: number,
    top: number,
    value: string,
    label: string,
    ringColors: GradientStops,
    valueColor = VALUE_COLOR,
) {
    const cx = x + STAT_RING_SIZE / 2;
    const cy = top + STAT_RING_SIZE / 2;
    const first = typeof ringColors[0] === 'string' ? ringColors[0] : ringColors[0][1];
    const lastStop = ringColors[ringColors.length - 1];
    const last = typeof lastStop === 'string' ? lastStop : lastStop[1];

    p.ring(cx, cy, STAT_RING_RADIUS, p.linear(x, top, x + STAT_RING_SIZE, top + STAT_RING_SIZE, [first, last]), 10, {
        alpha: 0.9,
    });
    drawRingLabel(p, cx, cy, value, label, valueColor);
}

/** The centred value + label pair shared by `drawStatRing` and the player card's donut. */
export function drawRingLabel(p: Painter, cx: number, cy: number, value: string, label: string, valueColor = VALUE_COLOR) {
    const blockTop = cy - (26 + 2 + LABEL_LINE_H) / 2;
    const fitted = p.fitText(value, STAT_RING_SIZE - 40, 24, 800, 0.5);
    p.text(fitted.text, cx, blockTop + 13, { size: fitted.size, weight: 800, color: valueColor, align: 'center' });
    const fittedLabel = p.fitText(label, STAT_RING_SIZE - 32, 9, 700, 0.6, 1.4);
    p.text(fittedLabel.text, cx, blockTop + 26 + 2 + LABEL_LINE_H / 2, {
        size: fittedLabel.size,
        weight: 700,
        color: LABEL_COLOR,
        align: 'center',
        tracking: 1.4,
    });
}

/** One cell of the stats row: `flex` cells split whatever the fixed ones leave. */
export type StatCell =
    | { kind: 'flex'; height: number; draw: (p: Painter, x: number, w: number, top: number) => void }
    | { kind: 'fixed'; width: number; marginX?: number; height: number; draw: (p: Painter, x: number, w: number, top: number) => void };

/** Lays cells left to right with a hairline divider between each pair, all vertically centred. */
export function drawStatsRow(p: Painter, x: number, w: number, top: number, cells: StatCell[]): number {
    const dividers = Math.max(0, cells.length - 1);
    const fixed = cells.reduce(
        (acc, c) => acc + (c.kind === 'fixed' ? c.width + (c.marginX ?? 0) * 2 : 0),
        dividers,
    );
    const flexCount = cells.filter(c => c.kind === 'flex').length;
    const flexW = flexCount ? Math.max(0, w - fixed) / flexCount : 0;
    const rowH = Math.max(44, ...cells.map(c => c.height));
    const centerY = top + rowH / 2;

    let cursor = x;
    cells.forEach((cell, i) => {
        if (i > 0) {
            drawStatDivider(p, cursor, centerY);
            cursor += 1;
        }
        const marginX = cell.kind === 'fixed' ? cell.marginX ?? 0 : 0;
        const cellW = cell.kind === 'fixed' ? cell.width : flexW;
        cursor += marginX;
        cell.draw(p, cursor, cellW, centerY - cell.height / 2);
        cursor += cellW + marginX;
    });
    return rowH;
}

/** Bottom info pill (the player card's W/D/L pills, generalized). */
export interface StatPillSpec {
    value: string | number;
    label: string;
    background: string;
    border: string;
    valueColor: string;
    labelColor: string;
    valueSize?: number;
}

export function statPillHeight(spec: StatPillSpec): number {
    return 13 + (spec.valueSize ?? 20) + 2 + 2 + LABEL_LINE_H + 13;
}

/** A row of equal-width pills with mobile's `gap: 10`. */
export function drawPillRow(p: Painter, x: number, w: number, top: number, pills: StatPillSpec[]): number {
    if (!pills.length) return 0;
    const gap = 10;
    const pillW = (w - gap * (pills.length - 1)) / pills.length;
    const height = Math.max(...pills.map(statPillHeight));

    pills.forEach((spec, i) => {
        const px = x + i * (pillW + gap);
        const valueSize = spec.valueSize ?? 20;
        p.roundRect(px, top, pillW, height, 16, spec.background);
        p.strokeRoundRect(px, top, pillW, height, 16, spec.border, 1);

        const textW = pillW - 16; // mobile's paddingHorizontal: 8
        const value = p.fitText(String(spec.value), textW, valueSize, 800, 0.5);
        p.text(value.text, px + pillW / 2, top + 13 + (valueSize + 2) / 2, {
            size: value.size,
            weight: 800,
            color: spec.valueColor,
            align: 'center',
        });
        const label = p.fitText(spec.label, textW, 10, 700, 0.6, 1.2);
        p.text(label.text, px + pillW / 2, top + 13 + valueSize + 2 + 2 + LABEL_LINE_H / 2, {
            size: label.size,
            weight: 700,
            color: spec.labelColor,
            align: 'center',
            tracking: 1.2,
        });
    });
    return height;
}

export const WORDMARK_HEIGHT = 14;

export function drawWordmark(p: Painter, top: number): number {
    const tracking = 5;
    const game = p.width('GAME', 11, 800, tracking);
    const hubz = p.width('HUBZ', 11, 800, tracking);
    const startX = CONTENT_CENTER - (game + tracking + hubz) / 2;
    const y = top + WORDMARK_HEIGHT / 2;
    p.text('GAME', startX, y, { size: 11, weight: 800, color: '#2DD4ED', tracking });
    p.text('HUBZ', startX + game + tracking, y, { size: 11, weight: 800, color: '#3B82F6', tracking });
    return WORDMARK_HEIGHT;
}

/** The `[card frame] + [wordmark]` body every card shares, so each card only supplies its content. */
export function drawStandardPoster(
    p: Painter,
    opts: {
        glowA: string;
        glowB: string;
        hairlineColors: GradientStops;
        bannerColors: GradientStops;
        content: BlockDraw;
    },
): number {
    return drawPoster(p, opts.glowA, opts.glowB, (pp, top) => {
        let y = top;
        y += drawCardFrame(pp, y, opts.hairlineColors, opts.bannerColors, opts.content);
        y += 16;
        y += drawWordmark(pp, y);
        return y - top;
    });
}

export { EMBLEM_SIZE, LABEL_COLOR, VALUE_COLOR, LABEL_LINE_H };

// ─── The modal ───────────────────────────────────────────────────────────────

interface ShareCardShellProps {
    visible: boolean;
    onClose: () => void;
    headerTitle: string;
    dialogTitle: string;
    /** Base name for the exported PNG — sanitized into gamehubz_<name>_card.png */
    fileName: string;
    /** Link-share fallback, also wired to the "Share Link" button. */
    onShareLink: () => Promise<ShareResult>;
    /**
     * Builds the poster painter. Async so a card can load its avatar first; called once each time
     * the modal opens.
     */
    buildPoster: () => Promise<PosterDraw>;
}

type RenderState =
    | { status: 'idle' }
    | { status: 'rendering' }
    | { status: 'ready'; canvas: HTMLCanvasElement; blob: Blob }
    | { status: 'error'; message: string };

interface Notice {
    type: 'success' | 'error';
    title: string;
    message: string;
}

export function ShareCardShell({
    visible,
    onClose,
    headerTitle,
    dialogTitle,
    fileName,
    onShareLink,
    buildPoster,
}: ShareCardShellProps) {
    useTranslation();
    const [state, setState] = useState<RenderState>({ status: 'idle' });
    const [isSharing, setIsSharing] = useState(false);
    const [notice, setNotice] = useState<Notice | null>(null);
    const hostRef = useRef<HTMLDivElement>(null);

    // Rebuild on visibility or language changes. Read through a ref because a card passes a fresh
    // closure on every parent render, and depending on it would re-paint the poster in a loop.
    const buildPosterRef = useRef(buildPoster);
    buildPosterRef.current = buildPoster;

    useEffect(() => {
        if (!visible) {
            setState({ status: 'idle' });
            return;
        }
        let cancelled = false;
        setState({ status: 'rendering' });
        (async () => {
            try {
                const draw = await buildPosterRef.current();
                if (cancelled) return;
                const canvas = await renderPoster(draw);
                const blob = await posterToPngBlob(canvas);
                if (cancelled) return;
                canvas.style.display = 'block';
                canvas.style.width = '100%';
                canvas.style.height = 'auto';
                setState({ status: 'ready', canvas, blob });
            } catch (error) {
                if (cancelled) return;
                console.error('Share card render failed:', error);
                setState({
                    status: 'error',
                    message: i18n.t("common:share.shareFailedHint"),
                });
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [visible, i18n.language]);

    // The canvas is a real element rather than JSX, so it is attached by hand.
    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        if (state.status === 'ready') host.replaceChildren(state.canvas);
        else host.replaceChildren();
    }, [state]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    const buildFile = useCallback(
        (blob: Blob) =>
            new File([blob], `gamehubz_${safeFileBase(fileName, 'card').slice(0, 40) || 'card'}_card.png`, {
                type: 'image/png',
            }),
        [fileName],
    );

    const shareAsImage = async () => {
        if (state.status !== 'ready' || isSharing) return;
        setIsSharing(true);
        try {
            const file = buildFile(state.blob);
            if (canShareImageFile() && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({ files: [file], title: dialogTitle });
                    return;
                } catch (error) {
                    // A closed share sheet rejects too — that is the user saying no, not a failure.
                    if (isShareDismissal(error)) return;
                    // Anything else means the sheet never opened; saving the file still gets the
                    // card into the user's hands.
                }
            }
            downloadBlob(state.blob, file.name);
        } finally {
            setIsSharing(false);
        }
    };

    const shareTheLink = async () => {
        const result = await onShareLink();
        if (result === 'copied') {
            setNotice({ type: 'success', title: i18n.t("web:copy.linkCopied"), message: i18n.t("web:copy.clipboardHint") });
        } else if (result === 'failed') {
            setNotice({ type: 'error', title: i18n.t("web:copy.shareFailed"), message: i18n.t("web:copy.shareFailedHint") });
        }
    };

    const downloadCard = () => {
        if (state.status !== 'ready') return;
        downloadBlob(state.blob, buildFile(state.blob).name);
    };

    if (!visible) return null;

    const canShareFiles = canShareImageFile();
    const isReady = state.status === 'ready';

    return (
        <div
            className="fixed inset-0 z-50 overflow-y-auto bg-[#04060C]/95 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={headerTitle}
        >
            {/* Near-opaque scrim so the page behind doesn't bleed through the card UI */}
            <button type="button" aria-label={i18n.t("common:close")} className="fixed inset-0 cursor-default" onClick={onClose} />

            <div className="relative min-h-full flex items-center justify-center py-7 px-4">
                <div className="w-full min-w-[288px] max-w-[360px] animate-scale-in">
                    <div className="flex flex-row items-center justify-between mb-2 px-1">
                        <h2 className="text-white text-base font-black tracking-tight">{headerTitle}</h2>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={i18n.t("common:close")}
                            className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-foreground hover:bg-white/20 transition-colors"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* The rounded clip is preview-only; the canvas keeps square corners so the PNG
                        has no transparent edges on a story background. */}
                    <div className="rounded-[24px] overflow-hidden bg-[#06070D] min-h-[280px] flex items-center justify-center">
                        {/* Kept mounted so the ref survives; only the canvas inside it comes and goes. */}
                        <div ref={hostRef} className={isReady ? 'w-full' : 'hidden'} />
                        {state.status !== 'ready' && (
                            <div className="flex flex-col items-center gap-3 py-20 px-6 text-center">
                                {state.status === 'error' ? (
                                    <p className="text-sm text-slate-400">{state.message}</p>
                                ) : (
                                    <>
                                        <Loader2 size={28} className="animate-spin text-primary" />
                                        <p className="text-xs text-slate-500">{i18n.t("web:copy.buildingCard")}</p>
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="mt-4">
                        <Button
                            onClick={shareAsImage}
                            loading={isSharing}
                            disabled={!isReady || isSharing}
                            className="w-full"
                        >
                            <span className="inline-flex items-center gap-2">
                                {canShareFiles ? <Share2 size={16} /> : <Download size={16} />}
                                {canShareFiles ? i18n.t("common:share.shareCard") : i18n.t("web:copy.downloadCard")}
                            </span>
                        </Button>

                        <div className="mt-3 flex flex-row gap-3">
                            {/* Where the share sheet takes the file, the download is the second
                                option rather than the only one. */}
                            {canShareFiles && (
                                <button
                                    type="button"
                                    onClick={downloadCard}
                                    disabled={!isReady}
                                    className="flex-1 py-3 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center text-slate-300 font-bold text-sm hover:bg-white/10 transition-colors disabled:opacity-50"
                                >
                                    <Download size={16} />
                                    <span className="ml-2">{i18n.t("web:copy.download")}</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={shareTheLink}
                                className="flex-1 py-3 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center text-slate-300 font-bold text-sm hover:bg-white/10 transition-colors"
                            >
                                <Link2 size={16} />
                                <span className="ml-2">{i18n.t("common:share.shareLink")}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <StatusModal
                visible={!!notice}
                onClose={() => setNotice(null)}
                type={notice?.type ?? 'success'}
                title={notice?.title ?? ''}
                message={notice?.message ?? ''}
            />
        </div>
    );
}
