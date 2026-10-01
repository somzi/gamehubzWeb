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
    const inner = (
        <div
            className={cn('relative rounded-[20px] overflow-hidden border h-full', className)}
            style={{
                backgroundColor: '#181B1F',
                borderColor: highlight ? 'rgba(16,185,129,0.20)' : 'rgba(255,255,255,0.06)',
                boxShadow: highlight ? '0 4px 10px rgba(16,185,129,0.26)' : '0 4px 7px rgba(0,0,0,0.18)',
            }}
        >
            <span
                aria-hidden
                className="absolute inset-0"
                style={{
                    background: highlight
                        ? 'linear-gradient(to bottom right, rgba(16,185,129,0.10), transparent 80%)'
                        : 'linear-gradient(to bottom right, rgba(255,255,255,0.04), transparent 80%)',
                }}
            />
            {highlight && (
                <span
                    aria-hidden
                    className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-[3px]"
                    style={{ backgroundColor: '#10B981' }}
                />
            )}
            <div className="relative">{children}</div>
        </div>
    );

    if (!onClick) return inner;

    return (
        <button
            type="button"
            onClick={onClick}
            className="block w-full text-left transition-transform active:scale-[0.985]"
        >
            {inner}
        </button>
    );
}

/**
 * Avatar wrapped in a subtle ring (emerald when emphasised). PlayerAvatar's own border is dropped
 * so the ring reads as a single clean band.
 */
export function RingAvatar({
    src,
    name,
    ringColor = 'rgba(255,255,255,0.10)',
}: {
    src?: string;
    name: string;
    ringColor?: string;
}) {
    useTranslation();
    return (
        <span
            className="inline-flex rounded-full p-0.5 shrink-0"
            style={{ border: `1.5px solid ${ringColor}` }}
        >
            <PlayerAvatar src={src} name={name} size="md" className="border-0" />
        </span>
    );
}

/** Rounded search field with an emerald border once it has a value, plus a clear button. */
export function SocialSearchBar({
    value,
    onChange,
    placeholder,
}: {
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
}) {
    useTranslation();
    const active = value.length > 0;
    return (
        <div className="mb-3 mt-1">
            <div
                className="flex flex-row items-center px-3.5 h-12 rounded-2xl border"
                style={{
                    backgroundColor: '#181B1F',
                    borderColor: active ? 'rgba(16,185,129,0.25)' : 'rgba(255,255,255,0.06)',
                }}
            >
                <Search size={17} className={active ? 'text-primary' : 'text-[#475569]'} />
                <input
                    type="search"
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="flex-1 min-w-0 ml-2.5 h-12 bg-transparent text-white text-sm font-medium outline-none placeholder:text-[#475569]"
                />
                {active && (
                    <button type="button" onClick={() => onChange('')} aria-label={i18n.t("web:copy.clearSearch")} className="text-slate-500 hover:text-foreground">
                        <X size={17} />
                    </button>
                )}
            </div>
        </div>
    );
}
