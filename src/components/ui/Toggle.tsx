import { cn } from '../../lib/utils';

interface ToggleProps {
    value: boolean;
    onValueChange: (value: boolean) => void;
    disabled?: boolean;
    activeColor?: string;
    inactiveColor?: string;
    size?: 'sm' | 'md' | 'lg';
    /** Accessible name, since the switch itself carries no text. */
    label?: string;
}

const SIZES = {
    sm: { track: { width: 36, height: 22 }, thumb: 16, padding: 3 },
    md: { track: { width: 50, height: 28 }, thumb: 22, padding: 3 },
    lg: { track: { width: 60, height: 34 }, thumb: 28, padding: 3 },
};

/**
 * Web port of gamehubz-mobile/src/components/ui/Toggle.tsx. Reanimated's spring becomes
 * a CSS transition; the rest (sizes, colours, white thumb) matches the mobile switch.
 */
export function Toggle({
    value,
    onValueChange,
    disabled = false,
    activeColor = 'rgb(var(--primary))',
    inactiveColor = 'rgb(var(--ink-5))',
    size = 'md',
    label,
}: ToggleProps) {
    const dims = SIZES[size];
    const travel = dims.track.width - dims.thumb - dims.padding * 2;

    return (
        <button
            type="button"
            role="switch"
            aria-checked={value}
            aria-label={label}
            disabled={disabled}
            onClick={() => !disabled && onValueChange(!value)}
            className={cn('shrink-0 flex items-center transition-opacity', disabled ? 'opacity-50 cursor-not-allowed' : 'active:opacity-85')}
            style={{
                width: dims.track.width,
                height: dims.track.height,
                borderRadius: dims.track.height / 2,
                padding: dims.padding,
                backgroundColor: value ? activeColor : inactiveColor,
                transition: 'background-color 200ms ease',
            }}
        >
            <span
                className="block bg-white"
                style={{
                    width: dims.thumb,
                    height: dims.thumb,
                    borderRadius: dims.thumb / 2,
                    boxShadow: '0 1px 0 rgb(var(--ink) / 0.04)',
                    transform: `translateX(${value ? travel : 0}px)`,
                    transition: 'transform 220ms cubic-bezier(0.2, 0.9, 0.3, 1.2)',
                }}
            />
        </button>
    );
}
