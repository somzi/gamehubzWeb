import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { ZOOM_MAX, ZOOM_MIN } from './bracketShared';

/**
 * The −/+ pair both bracket canvases show above themselves, plus the slot the details page fills
 * with the admin pills. Identical markup in the two mobile components; shared here.
 */
export function BracketZoomControls({
    scale,
    zoomIn,
    zoomOut,
    headerLeft,
}: {
    scale: number;
    zoomIn: () => void;
    zoomOut: () => void;
    headerLeft?: ReactNode;
}) {
    const { t } = useTranslation('web');
    return (
        <div className="flex flex-row items-center justify-between pb-2 gap-2">
            {/* Grows so the admin strip can fill the row instead of sizing to its own text; the
                zoom controls keep their intrinsic width on the right. */}
            <div className="flex-1 min-w-0 flex flex-row">{headerLeft ?? null}</div>
            <div className="flex flex-row gap-2 shrink-0">
                <ZoomButton label={t('bracket.zoomOut')} onClick={zoomOut} disabled={scale <= ZOOM_MIN}>
                    <Minus size={14} />
                </ZoomButton>
                <ZoomButton label={t('bracket.zoomIn')} onClick={zoomIn} disabled={scale >= ZOOM_MAX}>
                    <Plus size={14} />
                </ZoomButton>
            </div>
        </div>
    );
}

function ZoomButton({
    label,
    onClick,
    disabled,
    children,
}: {
    label: string;
    onClick: () => void;
    disabled: boolean;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            className="web-icon-button h-8 w-8 disabled:opacity-35"
        >
            {children}
        </button>
    );
}
