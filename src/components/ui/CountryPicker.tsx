import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Flag, Loader2, Lock, Search, X } from 'lucide-react';
import type { Country } from '../../types/auth';
import { getCountries } from '../../lib/countries';
import { cn } from '../../lib/utils';

interface CountryPickerProps {
    label?: string;
    placeholder?: string;
    /** Single-select: selected ISO country code (e.g. "RS"), or undefined/null when none. */
    value?: string | null;
    onSelect?: (code: string) => void;
    /** Multi-select mode. When true, use `values` + `onToggle` instead of `value` + `onSelect`. */
    multiple?: boolean;
    values?: string[];
    onToggle?: (code: string) => void;
    error?: string;
    /** When true, the field is read-only (e.g. country already set and locked). Single-select only. */
    locked?: boolean;
    className?: string;
}

/** Web port of gamehubz-mobile/src/components/ui/CountryPicker.tsx — searchable country dialog. */
export function CountryPicker({
    label,
    placeholder = i18n.t("common:ui.selectYourCountry"),
    value,
    onSelect,
    multiple = false,
    values = [],
    onToggle,
    error,
    locked = false,
    className,
}: CountryPickerProps) {
    useTranslation();
    const [open, setOpen] = useState(false);
    const [countries, setCountries] = useState<Country[]>([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const searchRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        let active = true;
        setLoading(true);
        getCountries()
            .then(list => { if (active) setCountries(list); })
            .catch(() => { /* leave empty; field still usable once retried */ })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    // Escape closes; focus lands in the search box so typing filters immediately.
    useEffect(() => {
        if (!open) return;
        searchRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open]);

    const selectedSet = useMemo(() => new Set(values), [values]);
    const selected = useMemo(() => countries.find(c => c.code === value), [countries, value]);
    const selectedMulti = useMemo(() => countries.filter(c => selectedSet.has(c.code)), [countries, selectedSet]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return countries;
        return countries.filter(c => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q));
    }, [countries, search, i18n.language]);

    const isRowSelected = (code: string) => (multiple ? selectedSet.has(code) : value === code);

    const handlePress = (code: string) => {
        if (multiple) {
            onToggle?.(code);
        } else {
            onSelect?.(code);
            setOpen(false);
            setSearch('');
        }
    };

    const triggerText = (() => {
        if (multiple) {
            if (selectedMulti.length === 0) return placeholder;
            if (selectedMulti.length <= 3) return selectedMulti.map(c => `${c.flag} ${c.name}`).join(', ');
            return i18n.t("common:ui.moreCountries", { flags: selectedMulti.slice(0, 3).map(c => c.flag).join(' '), count: selectedMulti.length - 3 });
        }
        return selected ? `${selected.flag}  ${selected.name}` : (value ? value : placeholder);
    })();

    const hasSelection = multiple ? selectedMulti.length > 0 : !!selected;

    return (
        <div className={cn('w-full', className)}>
            {label && (
                <span className="mb-2 block text-xs font-medium text-slate-300">
                    {label}
                </span>
            )}

            <button
                type="button"
                onClick={() => { if (!locked) setOpen(true); }}
                aria-haspopup="dialog"
                aria-label={label || (multiple ? i18n.t('common:ui.selectCountries') : i18n.t('common:ui.selectCountry'))}
                disabled={locked}
                className={cn(
                    'flex items-center w-full min-h-12 py-2 bg-card/50 border rounded-xl px-3 text-left transition-colors',
                    error ? 'border-destructive/50' : 'border-white/10',
                    locked ? 'opacity-70 cursor-default' : 'hover:bg-card',
                )}
            >
                <span className={cn('mr-3 shrink-0', error ? 'text-destructive' : 'text-primary')}>
                    <Flag size={16} />
                </span>

                <span className={cn('flex-1 text-[15px] font-medium truncate', hasSelection ? 'text-white' : 'text-slate-500')}>
                    {triggerText}
                </span>

                {locked ? (
                    <Lock size={16} className="text-slate-500 shrink-0" />
                ) : (
                    <span className="flex items-center justify-center shrink-0 text-slate-500">
                        <ChevronDown size={16} />
                    </span>
                )}
            </button>

            {locked && (
                <p className="text-[11px] text-slate-500 mt-1.5 ml-1 font-medium">{i18n.t("common:ui.countryLocked")}</p>
            )}

            {error && <p className="text-xs text-destructive mt-1.5 ml-1 font-medium">{error}</p>}

            {open && (
                <div
                    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 animate-fade-in"
                    role="dialog"
                    aria-modal="true"
                    aria-label={label || (multiple ? i18n.t("common:ui.selectCountries") : i18n.t("common:ui.selectCountry"))}
                >
                    <button type="button" aria-label={i18n.t("common:close")} className="absolute inset-0 cursor-default" onClick={() => setOpen(false)} />

                    {/* Bottom sheet on phones (matching the mobile app), centered dialog from sm up. */}
                    <div className="relative w-full sm:max-w-lg h-[78vh] sm:h-[70vh] bg-background rounded-t-[32px] sm:rounded-2xl border-t sm:border border-white/10 overflow-hidden flex flex-col animate-scale-in">
                        <div className="flex items-center justify-center py-3 sm:hidden">
                            <span className="w-12 h-1.5 bg-white/10 rounded-full" />
                        </div>

                        <div className="px-6 py-3 flex flex-row justify-between items-center bg-card/50">
                            <h2 className="text-xl font-semibold text-white tracking-tight">
                                {label || (multiple ? i18n.t("common:ui.selectCountries") : i18n.t("common:ui.selectCountry"))}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label={i18n.t("common:close")}
                                className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-muted-foreground"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <div className="px-4 pt-3 pb-1">
                            <div className="flex flex-row items-center bg-card border border-white/5 rounded-2xl px-4 h-12">
                                <Search size={18} className="text-slate-500 shrink-0" />
                                <input
                                    ref={searchRef}
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                    placeholder={i18n.t("common:ui.searchCountry")}
                                    autoCorrect="off"
                                    className="flex-1 ml-2 bg-transparent text-white text-[15px] outline-none placeholder:text-slate-500 min-w-0"
                                />
                                {search.length > 0 && (
                                    <button type="button" onClick={() => setSearch('')} aria-label={i18n.t("web:copy.clearSearch")} className="text-slate-500 hover:text-foreground">
                                        <X size={18} />
                                    </button>
                                )}
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex-1 flex items-center justify-center">
                                <Loader2 size={24} className="animate-spin text-primary" />
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-auto px-4 py-2">
                                {filtered.length === 0 ? (
                                    <p className="text-slate-500 text-center mt-8 font-medium">{i18n.t("common:ui.noCountriesFound")}</p>
                                ) : (
                                    filtered.map(item => {
                                        const isSelected = isRowSelected(item.code);
                                        return (
                                            <button
                                                key={item.code}
                                                type="button"
                                                onClick={() => handlePress(item.code)}
                                                className={cn(
                                                    'w-full px-4 py-4 rounded-2xl mb-2 flex flex-row justify-between items-center text-left transition-colors',
                                                    isSelected ? 'bg-primary/10 border border-primary/20' : 'bg-white/5 hover:bg-white/10',
                                                )}
                                            >
                                                <span className="flex flex-row items-center gap-3">
                                                    <span className="text-2xl leading-none">{item.flag}</span>
                                                    <span className={cn('text-base font-bold', isSelected ? 'text-primary' : 'text-slate-300')}>
                                                        {item.name}
                                                    </span>
                                                </span>
                                                {isSelected && (
                                                    <span className="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-primary-foreground">
                                                        <Check size={14} />
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        )}

                        {multiple && (
                            <div className="px-4 pb-6 pt-2 border-t border-white/5">
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    className="w-full bg-primary h-12 rounded-2xl flex items-center justify-center text-primary-foreground font-semibold text-base"
                                >
                                    {i18n.t("common:done")}{selectedMulti.length > 0 ? ` (${selectedMulti.length})` : ''}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
