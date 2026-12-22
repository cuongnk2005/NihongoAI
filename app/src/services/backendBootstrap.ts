import { BASE_URL, setBackendBaseUrl } from './apiConfig';

export interface BackendBootstrapResult {
  ready: boolean;
  url: string;
  isDesktop: boolean;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * In Tauri 2 desktop mode, retrieves the dynamically assigned loopback port from Rust
 * and polls `/api/ping` until the Spring Boot sidecar is ready (up to `timeoutMs`).
 * In browser mode, resolves immediately with zero delay.
 */
export async function bootstrapDesktopBackend(timeoutMs = 20_000): Promise<BackendBootstrapResult> {
  if (!isTauriRuntime()) {
    return { ready: true, url: BASE_URL, isDesktop: false };
  }

  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const dynamicUrl = await invoke<string>('get_backend_url');
    if (dynamicUrl) {
      setBackendBaseUrl(dynamicUrl);
    }

    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const healthy = await invoke<boolean>('check_backend_health');
      if (healthy) {
        return { ready: true, url: BASE_URL, isDesktop: true };
      }
      await delay(250);
    }

    return { ready: false, url: BASE_URL, isDesktop: true };
  } catch {
    return { ready: true, url: BASE_URL, isDesktop: true };
  }
}
