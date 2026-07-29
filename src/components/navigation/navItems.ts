import { Globe2, Home, MessagesSquare, Trophy, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { BadgeCounts } from '../../types/social';

export interface NavItem {
    label: string;
    to: string;
    Icon: LucideIcon;
    /** Which aggregate counter lights this item up. Mirrors ModernTabBar.badgeForTab. */
    badge: (b: BadgeCounts) => number;
}

/**
 * The five main sections, in the mobile app's tab order. Shared by the desktop sidebar
 * and the mobile bottom bar so they can never drift apart.
 *
 * Badge mapping is copied from gamehubz-mobile ModernTabBar: matches (incl. results to
 * confirm) surface on Home; friend requests / unread DMs under Social; hub-manager
 * approvals under Hubs; team join requests — a captain concern — under Tournaments.
 */
export const NAV_ITEMS: NavItem[] = [
    { label: 'Home', to: '/home', Icon: Home, badge: b => b.matchesTotal },
    { label: 'Tournaments', to: '/tournaments', Icon: Trophy, badge: b => b.teamJoinRequests },
    { label: 'Hubs', to: '/hubs', Icon: Globe2, badge: b => b.hubManageTotal },
    { label: 'Social', to: '/social', Icon: MessagesSquare, badge: b => b.socialTotal },
    { label: 'Profile', to: '/profile', Icon: User, badge: () => 0 },
];
