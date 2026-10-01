import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { ArrowRight, Search } from 'lucide-react';
import { cn } from '../../lib/utils';

interface SearchInputProps {
    value: string;
    onChange: (text: string) => void;
    onSubmit?: () => void;
    placeholder?: string;
    className?: string;
}

/** Web port of gamehubz-mobile/src/components/ui/SearchInput.tsx. */
export function SearchInput({ value, onChange, onSubmit, placeholder, className }: SearchInputProps) {
    useTranslation();
    return (
        <div className={cn('relative flex flex-row items-center', className)}>
            <span className="absolute left-3 z-10 text-[#71717A] pointer-events-none">
                <Search size={18} />
            </span>
            <input
                type="search"
                value={value}
                onChange={e => onChange(e.target.value)}
                onKeyDown={e => {
                    if (e.key === 'Enter') onSubmit?.();
                }}
                placeholder={placeholder || i18n.t("common:search")}
                aria-label={placeholder || i18n.t('common:search')}
                className="flex-1 w-full h-11 bg-background/60 text-foreground text-sm pl-10 pr-12 rounded-xl border border-white/10 outline-none placeholder:text-slate-500 focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-colors"
            />
            {onSubmit && (
                <button
                    type="button"
                    onClick={onSubmit}
                    aria-label={i18n.t("common:search")}
                    className="absolute right-3 p-1 rounded-lg bg-primary/20 text-primary hover:bg-primary/30 transition-colors"
                >
                    <ArrowRight size={18} />
                </button>
            )}
        </div>
    );
}
