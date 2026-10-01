import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { useLanguage } from '../../i18n/useLanguage';
import { cn } from '../../lib/utils';

/**
 * Header language picker. A themed popover rather than a native <select>: the OS draws a native
 * option list in its own colours, which on Windows is a white sheet over the navy theme.
 */
export function LanguageMenu() {
    const { t } = useTranslation();
    const { options, current, language, change } = useLanguage();
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLUListElement>(null);

    useEffect(() => {
        if (!open) return;
        const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', onPointer);
        document.addEventListener('keydown', onKey);
        // Land focus on the active language so arrow keys start from where the user is.
        list.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
        return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
    }, [open]);

    const move = (event: React.KeyboardEvent<HTMLUListElement>) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const items = [...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
        const index = items.findIndex(item => item === document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
    };

    return <div ref={root} className="relative">
        <button
            type="button"
            onClick={() => setOpen(value => !value)}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={t('settings:language')}
            className={cn('flex h-10 items-center gap-2 rounded-lg border px-3 text-sm transition-colors', open ? 'border-ink/15 bg-card text-ink' : 'border-transparent text-ink-3 hover:border-ink/10 hover:bg-card hover:text-ink')}
        >
            <Languages size={15} className="text-ink-4" />
            <span>{current.label}</span>
            <ChevronDown size={14} className={cn('text-ink-4 transition-transform', open && 'rotate-180')} />
        </button>
        {open && <ul ref={list} role="menu" aria-label={t('settings:language')} onKeyDown={move} className="absolute right-0 top-full z-40 mt-2 w-52 overflow-hidden rounded-xl border border-ink/10 bg-card p-1 shadow-float animate-scale-in">
            {options.map(option => {
                const active = option.code === language;
                return <li key={option.code} role="none">
                    <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => { setOpen(false); void change(option.code); }}
                        className={cn('flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:bg-card-elevated', active ? 'font-semibold text-ink' : 'text-ink-2 hover:bg-card-elevated hover:text-ink')}
                    >
                        {option.label}
                        {active && <Check size={15} className="text-primary" />}
                    </button>
                </li>;
            })}
        </ul>}
    </div>;
}
