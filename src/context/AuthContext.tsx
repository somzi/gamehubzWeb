import { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { User, UserSocial } from '../types/auth';
import { API_BASE_URL, ENDPOINTS, setAuthToken, authenticatedFetch, subscribeToLogout } from '../lib/api';
import { getItem, removeItem, setItem, STORAGE_KEYS } from '../lib/storage';
import i18n, { STORAGE_KEY_LANGUAGE, getRequestLanguage, isSupportedLanguage, setLanguage } from '../i18n';
import { syncLanguageWithServer, STORAGE_KEY_LAST_SYNCED_LANGUAGE } from '../lib/languageSync';
import { resetNotificationWrites } from '../lib/notificationsApi';

/**
 * Ported from gamehubz-mobile/src/context/AuthContext.tsx. Same shape and same backend
 * calls; the mobile-only pieces (expo-secure-store, push-notification registration and
 * the AppState foreground listener) are dropped, and SecureStore is replaced by the
 * localStorage helpers in lib/storage.
 */
interface AuthContextType {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    /** True while a login/register/profile call is in flight. */
    isLoading: boolean;
    /** True until the stored session has been read back on first paint. */
    isBootstrapping: boolean;
    login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
    register: (data: any) => Promise<{ success: boolean; message?: string }>;
    logout: () => void;
    updateProfile: (data: any) => Promise<boolean>;
    saveUserSocial: (social: UserSocial) => Promise<boolean>;
    deleteUserSocial: (id: string) => Promise<boolean>;
    refreshUser: () => Promise<void>;
    deleteAccount: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, _setUser] = useState<User | null>(null);

    // Mirror every user change into localStorage so a reload paints the shell
    // (avatar, name) before GET_USER_INFO comes back.
    const setUser = (newUser: User | null | ((prev: User | null) => User | null)) => {
        const persist = (val: User | null) => {
            if (val) setItem(STORAGE_KEYS.userMeta, JSON.stringify(val));
            else removeItem(STORAGE_KEYS.userMeta);
        };
        if (typeof newUser === 'function') {
            _setUser(prev => {
                const val = (newUser as (prev: User | null) => User | null)(prev);
                persist(val);
                return val;
            });
        } else {
            persist(newUser);
            _setUser(newUser);
        }
    };

    const [token, setToken] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isBootstrapping, setIsBootstrapping] = useState(true);

    // React-query client — used to clear the in-memory query cache on
    // logout/delete-account so a subsequent login as a DIFFERENT user doesn't
    // paint the previous user's data.
    const queryClient = useQueryClient();

    const wipeSessionCache = useCallback(() => {
        resetNotificationWrites();
        try { queryClient.clear(); } catch { /* best-effort */ }
    }, [queryClient]);

    useEffect(() => {
        const storedAccess = getItem(STORAGE_KEYS.accessToken);
        const storedRefresh = getItem(STORAGE_KEYS.refreshToken);
        if (storedAccess && storedRefresh) {
            setToken(storedAccess);
            setAuthToken(storedAccess);
            setRefreshToken(storedRefresh);

            const storedUserStr = getItem(STORAGE_KEYS.userMeta);
            if (storedUserStr) {
                try {
                    const parsed = JSON.parse(storedUserStr);
                    if (parsed) _setUser(parsed);
                } catch { /* corrupt blob — ignore, the API will refill it */ }
            }
        }
        setIsBootstrapping(false);

        const unsubscribe = subscribeToLogout(() => {
            // Force-logout path (401 → refresh failed). Wipe cached data here too so
            // an expired session can't paint the previous account's data after the
            // user re-logs in.
            wipeSessionCache();
            _setUser(null);
            setToken(null);
            setRefreshToken(null);
            setAuthToken(null);
            removeItem(STORAGE_KEYS.userMeta);
            removeItem(STORAGE_KEY_LAST_SYNCED_LANGUAGE);
        });

        return () => unsubscribe();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Keep the other browser tabs of this origin in sync: logging out (or in) in one
    // tab writes localStorage, and the `storage` event lets the others follow instead
    // of firing requests with a token that no longer exists.
    useEffect(() => {
        const onStorage = (e: StorageEvent) => {
            if (e.key !== STORAGE_KEYS.accessToken) return;
            if (!e.newValue) {
                _setUser(null);
                setToken(null);
                setRefreshToken(null);
                setAuthToken(null);
                wipeSessionCache();
            } else if (e.newValue !== token) {
                setToken(e.newValue);
                setAuthToken(e.newValue);
                const meta = getItem(STORAGE_KEYS.userMeta);
                if (meta) {
                    try { _setUser(JSON.parse(meta)); } catch { /* ignore */ }
                }
            }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [token, wipeSessionCache]);

    // ─── Language on authentication ────────────────────────────────
    // Sync runs in whichever direction this browser has something to say (same as mobile):
    //
    //  • No stored choice — a fresh browser. The profile is the only record of what this person
    //    picked, so adopt it. Pushing the local default instead would quietly reset a Spanish
    //    account to English every time they sign in somewhere new.
    //  • A stored choice — push it, forced, because the "already synced" marker was cleared with
    //    the previous session and may be stale against this account.
    useEffect(() => {
        if (!user || !token) return;

        const stored = getItem(STORAGE_KEY_LANGUAGE);
        if (!isSupportedLanguage(stored) && isSupportedLanguage(user.language)) {
            void setLanguage(user.language);
            return;
        }

        void syncLanguageWithServer(true);
        // Keyed on the account, not the object: setUser runs on every profile refresh.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id, token]);

    // Helpers
    const normalizeUser = (apiUser: any): User => {
        return {
            ...apiUser,
            id: apiUser.Id || apiUser.id,
            username: apiUser.Username || apiUser.username,
            nickName: apiUser.Nickname || apiUser.nickName || apiUser.nickname,
            region: apiUser.Region !== undefined ? apiUser.Region : apiUser.region,
            country: apiUser.Country ?? apiUser.country ?? null,
            countryName: apiUser.CountryName ?? apiUser.countryName ?? null,
            countryFlag: apiUser.CountryFlag ?? apiUser.countryFlag ?? null,
            avatarUrl: apiUser.avatarUrl || apiUser.AvatarUrl || apiUser.Avatar || apiUser.avatar || undefined,
            discordUsername: apiUser.DiscordUsername ?? apiUser.discordUsername ?? null,
            discordUserId: apiUser.DiscordUserId ?? apiUser.discordUserId ?? null,
            // Missing (older payloads) counts as enabled — matches the backend default.
            discordDmEnabled: (apiUser.DiscordDmEnabled ?? apiUser.discordDmEnabled) !== false,
            discordShowOnProfile: (apiUser.DiscordShowOnProfile ?? apiUser.discordShowOnProfile) !== false,
            userSocials: (apiUser.UserSocials || apiUser.userSocials || []).map((s: any) => ({
                ...s,
                id: s.Id || s.id,
                username: s.Username || s.username,
                socialType: s.Type !== undefined ? s.Type : (s.SocialType !== undefined ? s.SocialType : (s.type !== undefined ? s.type : s.socialType))
            }))
        };
    };

    const refreshUser = useCallback(async () => {
        if (!user?.id) return;
        try {
            const response = await authenticatedFetch(ENDPOINTS.GET_USER_INFO(user.id));
            if (response.ok) {
                const userInfo = await response.json();
                const apiInfo = userInfo.result || userInfo;
                setUser(normalizeUser(apiInfo));
            }
        } catch (error) {
            console.error('Refresh user error:', error);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const login = useCallback(async (email: string, password: string): Promise<{ success: boolean; message?: string }> => {
        setIsLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/api/Auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    // Auth calls bypass apiClient, so its interceptor never adds this. Without it
                    // the server answers in its own default and a Spanish user reads an English
                    // validation error.
                    'Language': getRequestLanguage(),
                },
                body: JSON.stringify({ email, password }),
            });

            const text = await response.text();
            let data: any;

            try {
                data = JSON.parse(text);
            } catch {
                console.error('Failed to parse login response:', text);
                return { success: false, message: i18n.t('common:app.invalidServerResponse') };
            }

            if (data.isSuccessful && data.accessToken?.token) {
                const newAcc = data.accessToken.token;
                const newRef = data.refreshToken;

                setItem(STORAGE_KEYS.accessToken, newAcc);
                if (newRef) {
                    setItem(STORAGE_KEYS.refreshToken, newRef);
                }

                setToken(newAcc);
                setAuthToken(newAcc);
                setRefreshToken(newRef);
                setUser(normalizeUser(data.user));

                return { success: true };
            } else {
                // Determine error message from body
                let msg = i18n.t('common:app.invalidCredentials');
                if (Array.isArray(data) && data.length > 0) {
                    msg = data[0];
                } else if (data && typeof data === 'object') {
                    const messages = (data as any).messages || (data as any).Messages;
                    if (Array.isArray(messages) && messages.length > 0) {
                        msg = messages[0];
                    } else if (typeof messages === 'string') {
                        msg = messages;
                    }
                } else if (typeof data === 'string' && data.length > 0) {
                    msg = data;
                }

                return { success: false, message: msg };
            }
        } catch (error: any) {
            console.error('Login error:', error);
            return { success: false, message: error.message || i18n.t('common:app.networkError') };
        } finally {
            setIsLoading(false);
        }
    }, []);

    const register = useCallback(async (formData: any): Promise<{ success: boolean; message?: string }> => {
        setIsLoading(true);
        try {
            const response = await fetch(`${API_BASE_URL}/api/Auth/registerUser`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    // Stamps the new account: RegisterUser reads this header into User.Language.
                    'Language': getRequestLanguage(),
                },
                body: JSON.stringify(formData),
            });

            const text = await response.text();

            if (response.ok) {
                return { success: true };
            }

            let data: any = text;
            try { data = JSON.parse(text); } catch { /* plain-text error body */ }

            let msg: string | undefined;
            if (Array.isArray(data) && data.length > 0) {
                msg = String(data[0]);
            } else if (data && typeof data === 'object') {
                const single = data.Message || data.message;
                const messages = data.messages || data.Messages;
                if (typeof single === 'string' && single.length > 0) msg = single;
                else if (Array.isArray(messages) && messages.length > 0) msg = String(messages[0]);
                else if (typeof messages === 'string') msg = messages;
            } else if (typeof data === 'string' && data.length > 0) {
                msg = data;
            }

            // Backend may serialize as "Namespace.ExceptionType: human message" — strip the namespace prefix.
            if (msg) {
                const match = msg.match(/Exception:\s*'?(.+?)'?$/s);
                if (match) msg = match[1].split(/\r?\n/)[0].trim();
            }

            return { success: false, message: msg };
        } catch (error: any) {
            console.error('Register error:', error);
            return { success: false, message: error?.message };
        } finally {
            setIsLoading(false);
        }
    }, []);

    const updateProfile = useCallback(async (data: any): Promise<boolean> => {
        setIsLoading(true);
        try {
            const payload: any = {
                Nickname: data.nickName || data.nickname || '',
                UserId: data.id || data.userId,
                Username: data.username || ''
            };

            // Only send Country when the caller provides one (set-once; backend ignores/locks repeats).
            if (data.country) payload.Country = data.country;

            const response = await authenticatedFetch(ENDPOINTS.UPDATE_PROFILE, {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            if (response.ok) {
                try {
                    const result = await response.json();
                    const apiUser = result.result || result;

                    if (apiUser && (apiUser.id || apiUser.Id)) {
                        setUser(normalizeUser(apiUser));
                    } else {
                        await refreshUser();
                    }
                } catch {
                    await refreshUser();
                }
                return true;
            }
            return false;
        } catch (error) {
            console.error('Update profile error:', error);
            return false;
        } finally {
            setIsLoading(false);
        }
    }, [refreshUser]);

    const saveUserSocial = useCallback(async (social: UserSocial): Promise<boolean> => {
        if (!user?.id) return false;

        setIsLoading(true);
        try {
            const payload: any = {
                type: social.socialType,
                username: social.username,
                userId: user.id
            };

            if (social.id) {
                payload.id = social.id;
            }

            const response = await authenticatedFetch(ENDPOINTS.USER_SOCIAL, {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            if (response.ok) {
                const savedSocial: UserSocial = await response.json();

                setUser(prev => {
                    if (!prev) return null;
                    const socialType = savedSocial.type !== undefined ? savedSocial.type : savedSocial.socialType;
                    const currentSocials = prev.userSocials || [];
                    const existingIndex = currentSocials.findIndex(s => {
                        const sType = s.socialType !== undefined ? s.socialType : s.type;
                        return sType === socialType;
                    });
                    const newSocials = [...currentSocials];
                    const normalizedSocial = {
                        ...savedSocial,
                        socialType: socialType
                    };
                    if (existingIndex >= 0) {
                        newSocials[existingIndex] = normalizedSocial;
                    } else {
                        newSocials.push(normalizedSocial);
                    }
                    return { ...prev, userSocials: newSocials };
                });
                return true;
            }
            return false;
        } catch (error) {
            console.error('Save user social error:', error);
            return false;
        } finally {
            setIsLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const deleteUserSocial = useCallback(async (id: string): Promise<boolean> => {
        setIsLoading(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DELETE_USER_SOCIAL(id), {
                method: 'DELETE',
            });

            if (response.ok) {
                setUser(prev => {
                    if (!prev) return null;
                    const newSocials = (prev.userSocials || []).filter(s => s.id !== id);
                    return { ...prev, userSocials: newSocials };
                });
                return true;
            }
            return false;
        } catch (error) {
            console.error('Delete user social error:', error);
            return false;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const logout = useCallback(async () => {
        if (refreshToken) {
            try {
                await fetch(`${API_BASE_URL}/api/Auth/logout`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': token ? `Bearer ${token}` : ''
                    },
                    body: JSON.stringify(refreshToken),
                });
            } catch (error) {
                console.error('[AuthContext] Logout API error:', error);
            }
        }
        // Wipe cached data so a subsequent login as a different user doesn't
        // paint the previous account's data.
        wipeSessionCache();
        removeItem(STORAGE_KEYS.accessToken);
        removeItem(STORAGE_KEYS.refreshToken);
        removeItem(STORAGE_KEYS.userMeta);
        removeItem(STORAGE_KEY_LAST_SYNCED_LANGUAGE);

        setUser(null);
        setToken(null);
        setRefreshToken(null);
        setAuthToken(null);
    }, [refreshToken, token, wipeSessionCache]);

    const deleteAccount = useCallback(async (): Promise<boolean> => {
        setIsLoading(true);
        try {
            const response = await authenticatedFetch(ENDPOINTS.DELETE_ACCOUNT, {
                method: 'DELETE',
            });

            if (response.ok) {
                wipeSessionCache();
                removeItem(STORAGE_KEYS.accessToken);
                removeItem(STORAGE_KEYS.refreshToken);
                removeItem(STORAGE_KEYS.userMeta);
                setUser(null);
                setToken(null);
                setRefreshToken(null);
                setAuthToken(null);
                return true;
            }
            return false;
        } catch (error) {
            console.error('Delete account error:', error);
            return false;
        } finally {
            setIsLoading(false);
        }
    }, [wipeSessionCache]);

    useEffect(() => {
        setAuthToken(token);
    }, [token]);

    const authContextValue = useMemo(() => ({
        user,
        token,
        isAuthenticated: !!user && !!token,
        isLoading,
        isBootstrapping,
        login,
        register,
        logout,
        updateProfile,
        saveUserSocial,
        deleteUserSocial,
        refreshUser,
        deleteAccount,
    }), [user, token, isLoading, isBootstrapping, login, register, logout, updateProfile, saveUserSocial, deleteUserSocial, refreshUser, deleteAccount]);

    return (
        <AuthContext.Provider value={authContextValue}>
            {children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
