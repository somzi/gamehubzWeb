import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '../../lib/utils';

interface AuthLayoutProps {
    children: ReactNode;
    /** Renders the rounded back chip the mobile auth screens put top-left. */
    showBack?: boolean;
    /** Where back goes. Defaults to browser history. */
    backTo?: string;
    /** `center` vertically centers short forms (login); `top` suits long ones (register). */
    align?: 'center' | 'top';
    className?: string;
}

/**
 * Shared chrome for the signed-out screens: the ambient emerald glow behind the hero
 * (LinearGradient on mobile) plus the optional back chip. Content stays in a centered
 * column — these forms are narrow by nature, so they don't get the wide desktop treatment.
 */
export function AuthLayout({ children, showBack, backTo, align = 'center', className }: AuthLayoutProps) {
    const navigate = useNavigate();

    return (
        <div className="relative min-h-screen bg-background overflow-hidden">
            <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-[280px]"
                style={{ background: 'linear-gradient(to bottom, rgba(16, 185, 129, 0.12), rgba(15, 23, 42, 0))' }}
            />

            {showBack && (
                <div className="relative px-6 pt-4 pb-2">
                    <button
                        type="button"
                        onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
                        aria-label="Go back"
                        className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-foreground hover:bg-white/10 transition-colors"
                    >
                        <ArrowLeft size={20} />
                    </button>
                </div>
            )}

            <div
                className={cn(
                    'relative flex flex-col items-center px-6 pb-10',
                    align === 'center' ? 'justify-center min-h-screen' : 'pt-6',
                    showBack && align === 'center' && 'min-h-[calc(100vh-4rem)]',
                    className,
                )}
            >
                {children}
            </div>
        </div>
    );
}
