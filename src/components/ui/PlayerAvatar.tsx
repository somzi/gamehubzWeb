import { cn } from '../../lib/utils';
import { getOptimizedCloudinaryUrl } from '../../lib/image';

interface PlayerAvatarProps {
    src?: string | null;
    name: string;
    size?: 'sm' | 'md' | 'lg' | 'xl' | 'profile';
    className?: string;
}

const sizes = {
    sm: 32,
    md: 40,
    lg: 56,
    xl: 80,
    profile: 96,
};

const textSizes = {
    sm: 'text-[10px]',
    md: 'text-xs',
    lg: 'text-base',
    xl: 'text-xl',
    profile: 'text-2xl',
};

/** Web port of gamehubz-mobile/src/components/ui/PlayerAvatar.tsx. */
export function PlayerAvatar({ src, name, size = 'md', className }: PlayerAvatarProps) {
    const initials = (name || '')
        .split(' ')
        .map(n => n?.[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 2);

    const dimension = sizes[size];

    // Ask Cloudinary for an avatar sized to the actual display box (×2 for retina) in
    // WebP at auto quality. A profile photo uploaded at 1000px+ otherwise downloads in
    // full just to be drawn at 32–80px. Non-Cloudinary URLs are returned unchanged.
    const optimizedSrc = src ? getOptimizedCloudinaryUrl(src, dimension * 2) : '';

    return (
        <div
            className={cn(
                'rounded-full border-2 border-border overflow-hidden bg-secondary flex items-center justify-center shrink-0',
                className,
            )}
            style={{ width: dimension, height: dimension }}
        >
            {optimizedSrc ? (
                <img
                    src={optimizedSrc}
                    alt={name}
                    width={dimension}
                    height={dimension}
                    loading="lazy"
                    className="w-full h-full object-cover"
                />
            ) : (
                <span className={cn('text-foreground font-semibold', textSizes[size])}>{initials}</span>
            )}
        </div>
    );
}
