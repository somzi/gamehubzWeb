import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { SearchInput } from '../ui/SearchInput';
import { getCountries, getCountryName } from '../../lib/countries';
import { RegionType } from '../../types/auth';
import type { Country } from '../../types/auth';

interface CountryListModalProps {
    visible: boolean;
    onClose: () => void;
    /** ISO codes to display. Names/flags are resolved from the catalog. */
    codes: string[];
    title?: string;
}

/**
 * Read-only, scrollable list of countries — used to expand a "+N countries" summary.
 * Web port of gamehubz-mobile/src/components/ui/CountryListModal.tsx: the RN bottom sheet becomes
 * a centred dialog on desktop and keeps the sheet feel (bottom-anchored, rounded top) on phones.
 */
export function CountryListModal({ visible, onClose, codes, title = i18n.t("common:ui.eligibleCountries") }: CountryListModalProps) {
    useTranslation();
    const [catalog, setCatalog] = useState<Country[]>([]);
    const [search, setSearch] = useState('');

    useEffect(() => {
        if (visible) getCountries().then(setCatalog).catch(() => { });
        if (!visible) setSearch('');
    }, [visible]);

    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [visible, onClose]);

    const items = useMemo(() => {
        const byCode = new Map(catalog.map(c => [c.code, c]));
        const list = codes.map(code =>
            byCode.get(code) ?? { code, name: getCountryName(code, code), flag: '🏳️', region: RegionType.ALL }
        );
        list.sort((a, b) => a.name.localeCompare(b.name));
        const q = search.trim().toLowerCase();
        return q ? list.filter(c => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) : list;
    }, [catalog, codes, search, i18n.language]);

    const showSearch = codes.length > 12;

    if (!visible) return null;

    return (
        <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <button type="button" aria-label={i18n.t("common:close")} className="absolute inset-0 cursor-default" onClick={onClose} />

            <div className="relative bg-background w-full sm:max-w-md h-[70vh] sm:h-auto sm:max-h-[80vh] rounded-t-[32px] sm:rounded-2xl border-t sm:border border-white/10 overflow-hidden flex flex-col animate-slide-up">
                {/* Grab handle — phone sheet affordance, hidden once it's a centred dialog. */}
                <div className="flex justify-center py-3 sm:hidden">
                    <span aria-hidden className="w-12 h-1.5 bg-white/10 rounded-full" />
                </div>

                <div className="px-6 py-3 flex flex-row justify-between items-center bg-card/50 shrink-0">
                    <div className="flex flex-row items-center gap-2.5 min-w-0">
                        <h2 className="text-xl font-semibold text-white tracking-tight truncate">{title}</h2>
                        <span className="bg-primary/15 px-2.5 py-0.5 rounded-full text-primary text-xs font-semibold shrink-0">
                            {codes.length}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={i18n.t("common:close")}
                        className="w-10 h-10 shrink-0 rounded-full bg-white/5 flex items-center justify-center text-slate-400 hover:text-foreground transition-colors"
                    >
                        <X size={22} />
                    </button>
                </div>

                {showSearch && (
                    <div className="px-4 pt-3 pb-1 shrink-0">
                        <SearchInput value={search} onChange={setSearch} placeholder={i18n.t("common:ui.searchCountry")} />
                    </div>
                )}

                <div className="flex-1 overflow-y-auto px-4 py-2">
                    {items.length === 0 ? (
                        <p className="text-slate-500 text-center mt-8 font-medium">{i18n.t("common:ui.noCountries")}</p>
                    ) : (
                        items.map(item => (
                            <div key={item.code} className="px-4 py-3.5 rounded-2xl mb-2 flex flex-row items-center gap-3 bg-white/5">
                                <span className="text-2xl leading-none">{item.flag}</span>
                                <span className="text-base font-bold text-slate-200">{item.name}</span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
