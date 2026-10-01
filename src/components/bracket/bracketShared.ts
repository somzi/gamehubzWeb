import { useCallback, useEffect, useRef, useState } from 'react';
import type { BracketRound } from '../../types/bracket';

/**
 * Layout constants and zoom behaviour shared by TournamentBracket and LosersBracket.
 * The pixel values are copied from the mobile components so a card, a column and a connector
 * lane keep the same proportions on both platforms.
 */
export const MATCH_H = 130;            // vertical slot per match card
export const BASE_GAP = 24;            // gap between R1 cards
export const UNIT = MATCH_H + BASE_GAP; // 154 px per R1 slot
export const MATCH_W = 236;            // fixed card width
export const CONNECTOR_W = 48;         // width of connector column between rounds
export const HEADER_H = 64;            // height of round header row
export const FORMAT_ROW_H = 18;        // extra header height when the round shows its best-of caption
// A card with a status header ("Report Result", "Completed", …) stands ~16px taller than its
// MATCH_H slot, and drops a shadow below that. The canvas is clipped to its computed height, so
// without this reserve the bottom card of a column comes out visibly sliced off.
export const CARD_OVERHANG = 24;
export const STROKE = 1;
export const LINE_DEFAULT = 'rgb(var(--ink) / 0.16)';
export const LINE_MY_PATH = 'rgba(11,132,87,0.55)';

export const ZOOM_STEP = 0.15;
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 1.0;

export type RoundStatus = 'completed' | 'active' | 'upcoming';

export function getRoundStatus(round: BracketRound): RoundStatus {
    if (!round.matches.length) return 'upcoming';
    if (round.matches.every(m => m.status === 3 || m.status === 4)) return 'completed';
    if (round.matches.some(m => m.status === 1 || m.status === 2)) return 'active';
    return 'upcoming';
}

/**
 * Zoom state for a bracket canvas.
 *
 * The mobile components hard-code a starting scale (0.7 / 0.85) because a phone is always too
 * narrow for a full-size bracket. On the web the viewport is the variable, so the initial scale is
 * measured instead: fit the canvas to the container when there's room (a 4-round bracket is 1000px
 * and sits at 1.0 on a laptop with no horizontal scrolling at all), and fall back to the clamped
 * minimum on a phone, where the container still scrolls sideways.
 *
 * Auto-fit stops the moment the user touches +/− — after that the scale is theirs.
 */
export function useBracketZoom(contentWidth: number, fallbackScale: number) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [scale, setScale] = useState(fallbackScale);
    const userAdjusted = useRef(false);

    const fit = useCallback(() => {
        if (userAdjusted.current) return;
        const el = containerRef.current;
        if (!el || contentWidth <= 0) return;
        // The canvas sits inside the page gutter on both sides.
        const available = el.clientWidth - 16;
        if (available <= 0) return;
        const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, available / contentWidth));
        setScale(prev => (Math.abs(prev - next) < 0.005 ? prev : next));
    }, [contentWidth]);

    useEffect(() => {
        fit();
        const el = containerRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(fit);
        observer.observe(el);
        return () => observer.disconnect();
    }, [fit]);

    const zoomIn = useCallback(() => {
        userAdjusted.current = true;
        setScale(prev => Math.min(ZOOM_MAX, prev + ZOOM_STEP));
    }, []);

    const zoomOut = useCallback(() => {
        userAdjusted.current = true;
        setScale(prev => Math.max(ZOOM_MIN, prev - ZOOM_STEP));
    }, []);

    return { containerRef, scale, zoomIn, zoomOut };
}

/**
 * "My path" highlight: every match the current user is in, plus each match they advanced into.
 * Identical tracer in both bracket components on mobile.
 */
export function traceMyPath(
    rounds: BracketRound[],
    matchById: Record<string, { nextMatchId: string | null; home: any; away: any }>,
    currentUserId?: string,
    currentUsername?: string,
): Set<string> {
    const highlighted = new Set<string>();
    if (!currentUserId && !currentUsername) return highlighted;

    const norm = (s?: string | null) => (s ?? '').toLowerCase().trim();
    const cId = norm(currentUserId);
    const cName = norm(currentUsername);
    const isMe = (uid?: string | null, uname?: string | null) =>
        (!!cId && norm(uid) === cId) || (!!cName && norm(uname) === cName);

    const trace = (matchId: string) => {
        if (highlighted.has(matchId)) return;
        const m = matchById[matchId];
        if (!m) return;
        highlighted.add(matchId);
        if (m.nextMatchId) {
            if (m.home?.isWinner && isMe(m.home.userId, m.home.username)) trace(m.nextMatchId);
            if (m.away?.isWinner && isMe(m.away.userId, m.away.username)) trace(m.nextMatchId);
        }
    };

    rounds.forEach(r => r.matches.forEach(m => {
        if (isMe(m.home?.userId, m.home?.username) || isMe(m.away?.userId, m.away?.username)) {
            trace(m.id);
        }
    }));

    return highlighted;
}
