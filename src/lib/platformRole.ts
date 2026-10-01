// Web port of gamehubz-mobile/src/lib/platformRole.ts.
//
// The platform role travels in the access token's role claim — the same claim the backend's
// AccessTokenReader parses into UserRoleEnum. The /info profile that refreshes the stored user
// doesn't carry it, so the token is the one place it reliably lives. UI gating only — every
// admin-only action is still refused server-side.
const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';

export function isPlatformAdminToken(token: string | null | undefined): boolean {
    if (!token) return false;
    try {
        const part = token.split('.')[1];
        if (!part) return false;
        const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
        const role = payload?.[ROLE_CLAIM] ?? payload?.role;
        const roles: unknown[] = Array.isArray(role) ? role : [role];
        return roles.some(r => typeof r === 'string' && r.toLowerCase() === 'admin');
    } catch {
        return false;
    }
}
