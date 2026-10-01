import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import type { ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { PlayerAvatar } from '../ui/PlayerAvatar';
import { cn } from '../../lib/utils';

/**
 * The shared row chrome for every Social list, ported from the private helpers at the bottom of
 * gamehubz-mobile/src/screens/SocialScreen.tsx (CardSurface / RingAvatar / SearchBar).
 */

/**
 * Soft gradient, hairline border, lift shadow. `highlight` gives unread chats an emerald accent
 * plus an edge strip.
 */
export function CardSurface({
    onClick,
    children,
    highlight = false,
    className,
}: {
    onClick?: () => void;
    children: ReactNode;
    highlight?: boolean;
    className?: string;
}) {
    useTranslation();
    // A flat row: lists put these inside one panel (divided by hairlines) rather than floating a
    // card per person.
    const inner = (
        <div className={cn('relative h-full transition-colors', highlight && 'bg-primary/[0.035]', className)}>
            {highlight && <span aria-hidden className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-primary" />}
            <div className="relative">{children}</div>
        </div>
    );

    if (!onClick) return inner;

    return (
        <button type="button" onClick={onClick} className="block w-full text-left transition-colors hover:bg-card-elevated">
            {inner}
        </button>
    );
}

/**
 * List avatar. `ringColor` is accepted for the mobile call sites but no longer drawn: on the web the
 * row itself carries the emphasis (tint + accent bar).
 */
export function RingAvatar({
    src,
    name,
    ringColor = 'rgb(var(--ink) / 0.13)',
}: {
    src?: string;
    name: string;
    ringColor?: string;
}) {
    useTranslation();
    return <PlayerAvatar src={src} name={name} size="md" className="shrink-0" />;
}

/** Rounded search field with an emerald border once it has a value, plus a clear button. */
export function SocialSearchBar({
    value,
    onChange,
    placeholder,
    className,
}: {
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
    className?: string;
}) {
    useTranslation();
    const active = value.length > 0;
    return (
        <div className={cn('mb-5 max-w-md', className)}>
            <div className={cn('flex h-10 flex-row items-center rounded-lg border bg-card px-3 shadow-panel transition-colors focus-within:border-primary/60', active ? 'border-primary/40' : 'border-ink/15 hover:border-ink/25')}>
                <Search size={16} className={active ? 'text-primary' : 'text-ink-4'} />
                <input
                    type="search"
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="ml-2.5 h-10 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-4"
                />
                {active && (
                    <button type="button" onClick={() => onChange('')} aria-label={i18n.t("web:copy.clearSearch")} className="text-ink-4 hover:text-ink">
                        <X size={16} />
                    </button>
                )}
            </div>
        </div>
    );
}

