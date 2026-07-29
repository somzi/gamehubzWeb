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
                placeholder={placeholder || 'Search...'}
                className="flex-1 w-full bg-secondary text-foreground py-3 pl-10 pr-12 rounded-xl border border-border/30 outline-none placeholder:text-[#71717A] focus:border-primary/40 transition-colors"
            />
            {onSubmit && (
                <button
                    type="button"
                    onClick={onSubmit}
                    aria-label="Search"
                    className="absolute right-3 p-1 rounded-lg bg-primary/20 text-primary hover:bg-primary/30 transition-colors"
                >
                    <ArrowRight size={18} />
                </button>
            )}
        </div>
    );
}
