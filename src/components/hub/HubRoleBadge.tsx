import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import type { ReactNode } from 'react';
import { Sparkles, Star, User as UserIcon, ShieldCheck } from 'lucide-react';
import { HubRole } from '../../types/hub';
import { cn } from '../../lib/utils';

export interface HubRoleMeta {
    label: string;
    /** Tailwind text colour for the label. */
    color: string;
    /** Tailwind background + border for the chip. */
    bg: string;
    iconColor: string;
    /** Renders the role's lucide icon at the requested size. */
    icon: (size: number) => ReactNode;
}

/**
 * Ported from `getRoleMeta` in gamehubz-mobile/src/screens/HubProfileScreen.tsx (the same
 * ladder appears in HubMembersScreen). Ionicons become lucide: shield-checkmark → ShieldCheck,
 * star → Star, sparkles → Sparkles, person → UserIcon.
 */
export function getHubRoleMeta(role: number | null | undefined): HubRoleMeta {
    if (role === HubRole.HubOwner) {
        return {
            label: i18n.t("hub:role.owner"),
            color: 'text-amber-400',
            bg: 'bg-amber-500/15 border border-amber-500/30',
            iconColor: '#FBBF24',
            icon: size => <ShieldCheck size={size} />,
        };
    }
    if (role === HubRole.HubAdmin) {
        return {
            label: i18n.t("hub:role.admin"),
            color: 'text-indigo-300',
            bg: 'bg-indigo-500/15 border border-indigo-500/30',
            iconColor: '#A5B4FC',
            icon: size => <Star size={size} />,
        };
    }
    if (role === HubRole.HubExclusive) {
        return {
            label: i18n.t("hub:role.exclusive"),
            color: 'text-fuchsia-300',
            bg: 'bg-fuchsia-500/15 border border-fuchsia-500/30',
            iconColor: '#E879F9',
            icon: size => <Sparkles size={size} />,
        };
    }
    return {
        label: i18n.t("hub:role.member"),
        color: 'text-slate-400',
        bg: 'bg-white/[0.05] border border-white/10',
        iconColor: '#94A3B8',
        icon: size => <UserIcon size={size} />,
    };
}

/** The role pill used next to a member's name and in the hub's "Your Role" info row. */
export function HubRoleBadge({ role, className }: { role: number | null | undefined; className?: string }) {
    useTranslation();
    const meta = getHubRoleMeta(role);
    return (
        <span
            className={cn('inline-flex flex-row items-center gap-1 px-2 py-1 rounded-full shrink-0', meta.bg, className)}
        >
            <span style={{ color: meta.iconColor }} className="flex items-center">{meta.icon(10)}</span>
            <span className={cn('text-[10px] font-semibold uppercase tracking-wide', meta.color)}>{meta.label}</span>
        </span>
    );
}
