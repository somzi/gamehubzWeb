import i18n from '../i18n';
import { apiClient, API_BASE_URL, getApiErrorMessage } from './api';

/**
 * Download a file from an authenticated endpoint and hand it to the browser.
 *
 * `authenticatedFetch` can't do this: it only exposes `json()` / `text()`, and a PDF read as text
 * is corrupt. Going through `apiClient` with `responseType: 'blob'` keeps the bearer token and the
 * 401→refresh→retry interceptor, which a bare `<a href>` to the endpoint would not have.
 *
 * Mobile writes to the cache directory and opens the native share sheet; the web equivalent is a
 * synthetic `<a download>` click, which is what every browser understands as "save this".
 */
export async function downloadAuthenticatedFile(url: string, filename: string): Promise<void> {
    // apiClient carries the baseURL, so strip it from an absolute ENDPOINTS url.
    const path = url.startsWith(API_BASE_URL) ? url.slice(API_BASE_URL.length) : url;

    let blob: Blob;
    try {
        const response = await apiClient.get<Blob>(path, { responseType: 'blob' });
        blob = response.data;
    } catch (err: any) {
        // An error response is also delivered as a Blob, so the server's message has to be read
        // out of it before it can be surfaced.
        const data = err?.response?.data;
        if (data instanceof Blob) {
            const text = await data.text().catch(() => '');
            throw new Error(getApiErrorMessage(text, i18n.t("web:copy.downloadFailed")));
        }
        throw new Error(getApiErrorMessage(data, err?.message || i18n.t("web:copy.downloadFailed")));
    }

    downloadBlob(blob, filename);
}

/** Hands a blob we already hold to the browser as a download. */
export function downloadBlob(blob: Blob, filename: string): void {
    const objectUrl = URL.createObjectURL(blob);
    try {
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = filename;
        // Firefox only honours a click on a node that's in the document.
        document.body.appendChild(a);
        a.click();
        a.remove();
    } finally {
        // Revoking immediately can cancel the download in some browsers; one tick is enough for
        // the click to have been processed.
        setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    }
}

/** Filesystem-safe basename built from a tournament name, matching the mobile export's naming. */
export function safeFileBase(name: string | undefined, fallback: string): string {
    return (name ?? fallback)
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_-]/g, '');
}
