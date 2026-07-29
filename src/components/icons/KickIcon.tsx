/** Kick's wordmark glyph — lucide has no Kick icon. Ported from the mobile SVG. */
export function KickIcon({ size = 20, color = '#53fc18' }: { size?: number; color?: string }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden>
            <path d="M3 2h5v6h2V6h2V4h2V2h6v6h-2v2h-2v2h-2v2h2v2h2v2h2v6h-6v-2h-2v-2h-2v-2H8v6H3V2z" />
        </svg>
    );
}
