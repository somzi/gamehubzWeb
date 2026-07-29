import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '../../lib/utils';

interface PageHeaderProps {
    title: string;
    showBack?: boolean;
    /** Where back goes when there's no history to pop (deep link / fresh tab). */
    backTo?: string;
    rightElement?: ReactNode;
    className?: string;
}

/** Web port of gamehubz-mobile/src/components/layout/PageHeader.tsx. */
export function PageHeader({ title, showBack, backTo, rightElement, className }: PageHeaderProps) {
    const navigate = useNavigate();

    // A page opened straight from a link has nothing to pop; fall back to backTo (or home)
    // so the arrow is never a dead control.
    const handleGoBack = () => {
        if (window.history.state?.idx > 0) navigate(-1);
        else navigate(backTo ?? '/home');
    };

    return (
        <div className={cn('bg-transparent', className)}>
            <div className="flex flex-row items-center justify-between h-16 px-6">
                <div className="flex flex-row items-center gap-4 min-w-0">
                    {showBack && (
                        <button
                            type="button"
                            onClick={handleGoBack}
                            aria-label="Go back"
                            className="w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center bg-white/5 border border-white/10 text-foreground hover:bg-white/10 transition-colors"
                        >
                            <ArrowLeft size={20} />
                        </button>
                    )}
                    <h1 className="text-xl font-bold text-white tracking-tight truncate">{title}</h1>
                </div>
                <div className="flex flex-row items-center gap-3 shrink-0">{rightElement}</div>
            </div>
        </div>
    );
}
