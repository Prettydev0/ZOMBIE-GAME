import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { Network } from '@capacitor/network';

export type ConnectivityStatus = 'checking' | 'online' | 'offline';

export interface ConnectivitySnapshot {
  status: ConnectivityStatus;
  isChecking: boolean;
  lastCheckedAt: number;
}

type ConnectivityListener = (snapshot: ConnectivitySnapshot) => void;

const CHECK_TIMEOUT_MS = 3500;
const OFFLINE_RECHECK_INTERVAL_MS = 5000;
const ONLINE_HEARTBEAT_INTERVAL_MS = 15000;
const MIN_FOCUS_RECHECK_GAP_MS = 1500;

const NATIVE_PROBE_URLS = [
  'https://connectivitycheck.gstatic.com/generate_204',
  'https://clients3.google.com/generate_204',
];

async function probeUrl(
  url: string,
  options: RequestInit,
  timeoutMs: number,
): Promise<boolean> {
  if (typeof fetch === 'undefined') {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    if (controller) {
      timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    }
    await fetch(url, {
      ...options,
      cache: 'no-store',
      signal: controller?.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
}

export class ConnectionMonitor {
  private readonly listeners = new Set<ConnectivityListener>();
  private snapshot: ConnectivitySnapshot = {
    status: 'checking',
    isChecking: true,
    lastCheckedAt: 0,
  };

  private started = false;
  private inFlightCheck: Promise<boolean> | null = null;
  private heartbeatTimer: number | null = null;
  private networkHandle: PluginListenerHandle | null = null;
  private lastProbeTimestamp = 0;

  private readonly onWindowOffline = (): void => {
    this.setOfflineImmediately();
  };

  private readonly onWindowOnline = (): void => {
    void this.checkNow({ immediateOfflineOnFail: false });
  };

  private readonly onVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && !document.hidden) {
      void this.checkNow({ immediateOfflineOnFail: true });
    }
  };

  private readonly onWindowFocus = (): void => {
    const now = Date.now();
    if (
      this.snapshot.status === 'offline' ||
      now - this.lastProbeTimestamp >= MIN_FOCUS_RECHECK_GAP_MS
    ) {
      void this.checkNow({ immediateOfflineOnFail: true });
    }
  };

  public getSnapshot(): ConnectivitySnapshot {
    return { ...this.snapshot };
  }

  public isOnline(): boolean {
    return this.snapshot.status === 'online';
  }

  public subscribe(listener: ConnectivityListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const copy = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(copy);
    }
  }

  private updateSnapshot(patch: Partial<ConnectivitySnapshot>): void {
    const next: ConnectivitySnapshot = { ...this.snapshot, ...patch };
    const changed =
      next.status !== this.snapshot.status ||
      next.isChecking !== this.snapshot.isChecking ||
      next.lastCheckedAt !== this.snapshot.lastCheckedAt;
    this.snapshot = next;
    if (changed) {
      this.emit();
    }
  }

  private setOfflineImmediately(): void {
    this.updateSnapshot({
      status: 'offline',
      isChecking: false,
      lastCheckedAt: Date.now(),
    });
    this.scheduleHeartbeat();
  }

  public start(): void {
    if (this.started) return;
    this.started = true;

    if (typeof window !== 'undefined') {
      window.addEventListener('offline', this.onWindowOffline);
      window.addEventListener('online', this.onWindowOnline);
      window.addEventListener('focus', this.onWindowFocus);
      window.addEventListener('pageshow', this.onWindowFocus);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }

    if (Capacitor.isPluginAvailable('Network')) {
      void Network.addListener('networkStatusChange', (status) => {
        if (!status.connected || status.connectionType === 'none') {
          this.setOfflineImmediately();
          return;
        }
        void this.checkNow({ immediateOfflineOnFail: true });
      })
        .then((handle) => {
          if (!this.started) {
            void handle.remove();
            return;
          }
          this.networkHandle = handle;
        })
        .catch(() => {
          // Fallback listeners on window remain active
        });
    }

    void this.checkNow({ immediateOfflineOnFail: true });
  }

  public stop(): void {
    if (!this.started) return;
    this.started = false;

    if (this.heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('offline', this.onWindowOffline);
      window.removeEventListener('online', this.onWindowOnline);
      window.removeEventListener('focus', this.onWindowFocus);
      window.removeEventListener('pageshow', this.onWindowFocus);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (this.networkHandle) {
      void this.networkHandle.remove().catch(() => {});
      this.networkHandle = null;
    }
  }

  private scheduleHeartbeat(): void {
    if (!this.started || typeof window === 'undefined') return;
    if (this.heartbeatTimer !== null) {
      window.clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    const intervalMs =
      this.snapshot.status === 'offline'
        ? OFFLINE_RECHECK_INTERVAL_MS
        : ONLINE_HEARTBEAT_INTERVAL_MS;

    this.heartbeatTimer = window.setTimeout(() => {
      this.heartbeatTimer = null;
      if (!this.started) return;
      if (typeof document !== 'undefined' && document.hidden) {
        this.scheduleHeartbeat();
        return;
      }
      void this.checkNow({ immediateOfflineOnFail: false });
    }, intervalMs);
  }

  private async verifyReachability(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      try {
        const netStatus = await Network.getStatus();
        if (!netStatus.connected || netStatus.connectionType === 'none') {
          return false;
        }
      } catch {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          return false;
        }
      }

      for (const probeEndpoint of NATIVE_PROBE_URLS) {
        const ok = await probeUrl(
          probeEndpoint,
          { method: 'GET', mode: 'no-cors' },
          CHECK_TIMEOUT_MS,
        );
        if (ok) return true;
      }
      return false;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return false;
    }

    const webOk = await probeUrl('/api/health', { method: 'GET' }, CHECK_TIMEOUT_MS);
    if (!webOk) return false;

    return typeof navigator === 'undefined' || navigator.onLine !== false;
  }

  public async checkNow(options?: {
    immediateOfflineOnFail?: boolean;
    showChecking?: boolean;
  }): Promise<boolean> {
    if (this.inFlightCheck) {
      return this.inFlightCheck;
    }

    const showChecking = options?.showChecking ?? this.snapshot.status === 'checking';
    if (showChecking) {
      this.updateSnapshot({ isChecking: true });
    }

    this.inFlightCheck = (async () => {
      try {
        this.lastProbeTimestamp = Date.now();
        let reachable = await this.verifyReachability();

        // When actively playing/online, confirm once quickly after brief jitter
        // unless the browser/OS already explicitly reported disconnected.
        if (
          !reachable &&
          !options?.immediateOfflineOnFail &&
          this.snapshot.status === 'online' &&
          (typeof navigator === 'undefined' || navigator.onLine !== false)
        ) {
          await new Promise<void>((resolve) => setTimeout(resolve, 650));
          reachable = await this.verifyReachability();
        }

        this.updateSnapshot({
          status: reachable ? 'online' : 'offline',
          isChecking: false,
          lastCheckedAt: Date.now(),
        });
        return reachable;
      } finally {
        this.inFlightCheck = null;
        this.scheduleHeartbeat();
      }
    })();

    return this.inFlightCheck;
  }

  public async retryNow(): Promise<boolean> {
    this.updateSnapshot({ isChecking: true });
    if (this.inFlightCheck) {
      await this.inFlightCheck;
      if (this.snapshot.status === 'online') return true;
    }
    return this.checkNow({ immediateOfflineOnFail: true, showChecking: true });
  }
}

export const connectionService = new ConnectionMonitor();
