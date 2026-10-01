import i18n from '../i18n';
import { apiClient } from './api';

/** Ported from gamehubz-mobile/src/lib/translationApi.ts. */
export interface TranslateResponse {
    OriginalText?: string;
    TranslatedText?: string;
    DetectedSourceLanguage?: string;
    originalText?: string;
    translatedText?: string;
    detectedSourceLanguage?: string;
}

export interface TranslateRequest {
    Text: string;
    TargetLanguage: string;
}

/**
 * Translate one chat message. Goes through `apiClient` so the bearer token and the
 * 401→refresh→retry interceptor apply; the path is relative because the client carries the baseURL.
 */
export async function translateMessage(text: string, targetLang: string): Promise<string> {
    const payload: TranslateRequest = {
        Text: text,
        TargetLanguage: targetLang,
    };

    const { data } = await apiClient.post<TranslateResponse>('/api/translation/translate', payload, {
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
    });

    const translated =
        (typeof data?.TranslatedText === 'string' && data.TranslatedText) ||
        (typeof data?.translatedText === 'string' && data.translatedText) ||
        '';

    if (!translated) {
        throw new Error(i18n.t("common:translationEmpty"));
    }

    return translated;
}
