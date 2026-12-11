import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
  type AdMobRewardItem,
  type AdmobConsentInfo,
} from '@capacitor-community/admob';

const ADMOB_UNIT_ID_PATTERN = /^ca-app-pub-\d{16}\/\d{10}$/;

interface ResolvedAdUnitConfig {
  adId: string;
  isTesting: boolean;
  configuredFromEnv: boolean;
}

function resolveAdUnitConfig(rawValue: unknown, fallbackTestId: string): ResolvedAdUnitConfig {
  const candidate = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (
    candidate &&
    ADMOB_UNIT_ID_PATTERN.test(candidate) &&
    candidate !== fallbackTestId &&
    !candidate.startsWith('ca-app-pub-3940256099942544/')
  ) {
    return {
      adId: candidate,
      isTesting: false,
      configuredFromEnv: true,
    };
  }
  return {
    adId: fallbackTestId,
    isTesting: true,
    configuredFromEnv: false,
  };
}

const INTERSTITIAL_UNIT_CONFIG: ResolvedAdUnitConfig =
  typeof __ADMOB_INTERSTITIAL_IS_PROD__ !== 'undefined' && __ADMOB_INTERSTITIAL_IS_PROD__
    ? {
        adId: __ADMOB_INTERSTITIAL_ID__,
        isTesting: false,
        configuredFromEnv: true,
      }
    : resolveAdUnitConfig(
        import.meta.env.VITE_ADMOB_INTERSTITIAL_ID,
        'ca-app-pub-3940256099942544/1033173712',
      );

const REWARDED_UNIT_CONFIG: ResolvedAdUnitConfig =
  typeof __ADMOB_REWARDED_IS_PROD__ !== 'undefined' && __ADMOB_REWARDED_IS_PROD__
    ? {
        adId: __ADMOB_REWARDED_ID__,
        isTesting: false,
        configuredFromEnv: true,
      }
    : resolveAdUnitConfig(
        import.meta.env.VITE_ADMOB_REWARDED_ID,
        'ca-app-pub-3940256099942544/5224354917',
      );

const INTERSTITIAL_MIN_SESSION_MS = 60_000;
const INTERSTITIAL_COOLDOWN_MS = 120_000;
const INTERSTITIAL_MAX_PER_SESSION = 3;
const INTERSTITIAL_ON_DEMAND_WAIT_MS = 2_400;
const INIT_IN_FLIGHT_WAIT_MS = 800;
const REWARDED_PREPARE_WAIT_MS = 6_500;
const AD_EXPIRATION_MS = 50 * 60_000;
const INTERSTITIAL_PERIODIC_PRELOAD_MS = 17 * 60_000; // 15-20 minute periodic preload cadence
const AD_SHOW_FAILSAFE_TIMEOUT_MS = 90_000;
const POST_REWARDED_COUNTDOWN_SEC = 3;

const PLACEMENT_COOLDOWN_MS: Record<RewardedPlacementKind, number> = {
  field_revive: 0,
  health_boost: 120_000,
  bonus_coins: 150_000,
  weapon_bonus: 180_000,
  supply_drop: 180_000,
  spin_wheel: 0,
};

export type InterstitialTransitionReason =
  | 'level_completed'
  | 'dungeon_completed'
  | 'game_over_recovery'
  | 'section_transition';

export type RewardedPlacementKind =
  | 'field_revive'
  | 'health_boost'
  | 'bonus_coins'
  | 'weapon_bonus'
  | 'supply_drop'
  | 'spin_wheel';

export type AdOverlayPhase =
  | 'none'
  | 'preparing_interstitial'
  | 'preparing_rewarded'
  | 'showing'
  | 'countdown';

export interface AdNotice {
  text: string;
  tone: 'info' | 'success' | 'error';
  id: number;
}

export interface AdAudioPauseBridge {
  onAdWillPresent: () => void;
  onAdDidDismiss: () => void;
  isGameplayActive?: () => boolean;
}

export interface AdSdkErrorDiagnostic {
  code: number | string | null;
  reason: string;
  domain: string | null;
  message: string;
  stage: string;
  timestamp: number;
}

export interface AdServiceState {
  isNativeAndroid: boolean;
  initialized: boolean;
  canRequestAds: boolean;
  consentStatus: AdmobConsentStatus;
  privacyOptionsRequired: boolean;
  adUnitMode: 'production' | 'test_fallback' | 'mixed';
  interstitialReady: boolean;
  interstitialLoading: boolean;
  rewardedReady: boolean;
  rewardedLoading: boolean;
  adShowing: boolean;
  adOverlayPhase: AdOverlayPhase;
  countdownSec: number;
  countdownLabel: string;
  sessionInterstitialCount: number;
  maxSessionInterstitials: number;
  supplyDropCooldownSec: number;
  cooldownsSec: Record<RewardedPlacementKind, number>;
  lastAdNotice: AdNotice | null;
  lastInitError: AdSdkErrorDiagnostic | null;
  lastInterstitialError: AdSdkErrorDiagnostic | null;
  lastRewardedError: AdSdkErrorDiagnostic | null;
  interstitialLoadAttempts: number;
  interstitialLoadFailures: number;
  rewardedLoadAttempts: number;
  rewardedLoadFailures: number;
}

export interface RewardedAdResult {
  rewarded: boolean;
  skipped: boolean;
  didShow: boolean;
  rewardItem?: AdMobRewardItem;
  errorMessage?: string;
}

type StateListener = (state: AdServiceState) => void;

function mapGmaErrorReason(code: number | string | null): string {
  const num = typeof code === 'number' ? code : Number(code);
  if (Number.isFinite(num)) {
    switch (num) {
      case 0:
        return 'INTERNAL_ERROR';
      case 1:
        return 'INVALID_REQUEST';
      case 2:
        return 'NETWORK_ERROR';
      case 3:
        return 'NO_FILL';
      case 8:
        return 'APP_ID_MISSING';
      case 9:
        return 'MEDIATION_NO_FILL';
      case -1:
        return 'NOT_PREPARED_OR_EXPIRED';
    }
  }
  if (typeof code === 'string' && code.trim()) {
    return code.trim();
  }
  return 'UNKNOWN_ERROR';
}

function normalizeAdSdkError(err: unknown, stage: string): AdSdkErrorDiagnostic {
  const record = (typeof err === 'object' && err !== null ? err : {}) as Record<string, unknown>;
  const rawCode = record.code;
  const code =
    typeof rawCode === 'number' || typeof rawCode === 'string'
      ? rawCode
      : null;
  const rawDomain = record.domain;
  const domain =
    typeof rawDomain === 'string' && rawDomain.trim()
      ? rawDomain.trim()
      : null;
  const rawMsg =
    typeof record.message === 'string'
      ? record.message
      : err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : '';
  return {
    code,
    reason: mapGmaErrorReason(code),
    domain,
    message: rawMsg.trim() || 'Unknown AdMob SDK error',
    stage,
    timestamp: Date.now(),
  };
}

function resolveAdUnitMode(): 'production' | 'test_fallback' | 'mixed' {
  if (INTERSTITIAL_UNIT_CONFIG.configuredFromEnv && REWARDED_UNIT_CONFIG.configuredFromEnv) {
    return 'production';
  }
  if (!INTERSTITIAL_UNIT_CONFIG.configuredFromEnv && !REWARDED_UNIT_CONFIG.configuredFromEnv) {
    return 'test_fallback';
  }
  return 'mixed';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined') {
      window.setTimeout(resolve, ms);
    } else {
      setTimeout(resolve, ms);
    }
  });
}

class AdMobService {
  private readonly listeners = new Set<StateListener>();
  private readonly pluginHandles: PluginListenerHandle[] = [];
  private audioBridge: AdAudioPauseBridge | null = null;
  private initPromise: Promise<void> | null = null;
  private readonly sessionStartedAt = Date.now();
  private lastInterstitialShownAt = 0;
  private interstitialLoadedAt = 0;
  private rewardedLoadedAt = 0;
  private sessionInterstitialCount = 0;
  private recoveryTransitionsSeen = 0;

  private readonly lastPlacementAt: Record<RewardedPlacementKind, number> = {
    field_revive: 0,
    health_boost: 0,
    bonus_coins: 0,
    weapon_bonus: 0,
    supply_drop: 0,
    spin_wheel: 0,
  };

  private preloadInterstitialPromise: Promise<boolean> | null = null;
  private preloadRewardedPromise: Promise<boolean> | null = null;
  private interstitialRetryTimer: number | null = null;
  private rewardedRetryTimer: number | null = null;
  private interstitialRetryCount = 0;
  private rewardedRetryCount = 0;
  private periodicPreloadTimer: number | null = null;
  private visibilityListenerBound = false;
  private networkOnline = true;
  private noticeSeq = 1;
  private noticeClearTimer: number | null = null;

  private activeInterstitialShowSeq = 0;
  private activeInterstitialShowed = false;
  private activeInterstitialCloseResolver: ((shown: boolean) => void) | null = null;

  private activeRewardShowSeq = 0;
  private activeRewardEarned = false;
  private activeRewardConsumed = false;
  private activeRewardShowed = false;
  private activeRewardItem: AdMobRewardItem | undefined = undefined;
  private activeRewardCloseResolver: ((result: RewardedAdResult) => void) | null = null;

  private countdownCancelled = false;

  private state: AdServiceState = {
    isNativeAndroid: Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android',
    initialized: false,
    canRequestAds: false,
    consentStatus: AdmobConsentStatus.UNKNOWN,
    privacyOptionsRequired: false,
    adUnitMode: resolveAdUnitMode(),
    interstitialReady: false,
    interstitialLoading: false,
    rewardedReady: false,
    rewardedLoading: false,
    adShowing: false,
    adOverlayPhase: 'none',
    countdownSec: 0,
    countdownLabel: '',
    sessionInterstitialCount: 0,
    maxSessionInterstitials: INTERSTITIAL_MAX_PER_SESSION,
    supplyDropCooldownSec: 0,
    cooldownsSec: {
      field_revive: 0,
      health_boost: 0,
      bonus_coins: 0,
      weapon_bonus: 0,
      supply_drop: 0,
      spin_wheel: 0,
    },
    lastAdNotice: null,
    lastInitError: null,
    lastInterstitialError: null,
    lastRewardedError: null,
    interstitialLoadAttempts: 0,
    interstitialLoadFailures: 0,
    rewardedLoadAttempts: 0,
    rewardedLoadFailures: 0,
  };

  private cooldownTimerId: number | null = null;

  private log(msg: string, detail?: unknown): void {
    if (detail !== undefined) {
      console.info(`[AdMob] ${msg}`, detail);
    } else {
      console.info(`[AdMob] ${msg}`);
    }
  }

  private warn(msg: string, detail?: unknown): void {
    if (detail !== undefined) {
      console.warn(`[AdMob] ${msg}`, detail);
    } else {
      console.warn(`[AdMob] ${msg}`);
    }
  }

  public setAudioBridge(bridge: AdAudioPauseBridge | null): void {
    this.audioBridge = bridge;
  }

  public getPlacementCooldownSec(kind: RewardedPlacementKind): number {
    const cd = PLACEMENT_COOLDOWN_MS[kind] ?? 0;
    const last = this.lastPlacementAt[kind] ?? 0;
    if (!last || cd <= 0) return 0;
    return Math.max(0, Math.ceil((cd - (Date.now() - last)) / 1000));
  }

  public getSupplyDropCooldownSec(): number {
    return this.getPlacementCooldownSec('supply_drop');
  }

  private buildCooldownMap(): Record<RewardedPlacementKind, number> {
    return {
      field_revive: this.getPlacementCooldownSec('field_revive'),
      health_boost: this.getPlacementCooldownSec('health_boost'),
      bonus_coins: this.getPlacementCooldownSec('bonus_coins'),
      weapon_bonus: this.getPlacementCooldownSec('weapon_bonus'),
      supply_drop: this.getPlacementCooldownSec('supply_drop'),
      spin_wheel: this.getPlacementCooldownSec('spin_wheel'),
    };
  }

  public getState(): AdServiceState {
    const cooldownsSec = this.buildCooldownMap();
    return {
      ...this.state,
      sessionInterstitialCount: this.sessionInterstitialCount,
      supplyDropCooldownSec: cooldownsSec.supply_drop,
      cooldownsSec,
    };
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getState();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }

  private updateState(patch: Partial<AdServiceState>): void {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  public showNotice(text: string, tone: AdNotice['tone'] = 'info', durationMs = 3600): void {
    const id = this.noticeSeq++;
    this.updateState({ lastAdNotice: { text, tone, id } });
    if (typeof window !== 'undefined') {
      if (this.noticeClearTimer !== null) {
        window.clearTimeout(this.noticeClearTimer);
      }
      this.noticeClearTimer = window.setTimeout(() => {
        this.noticeClearTimer = null;
        if (this.state.lastAdNotice?.id === id) {
          this.updateState({ lastAdNotice: null });
        }
      }, durationMs);
    }
  }

  public clearNotice(): void {
    this.updateState({ lastAdNotice: null });
  }

  private startCooldownTicker(): void {
    if (this.cooldownTimerId !== null || typeof window === 'undefined') return;
    this.cooldownTimerId = window.setInterval(() => {
      const map = this.buildCooldownMap();
      const anyActive = Object.values(map).some((v) => v > 0);
      this.emit();
      if (!anyActive && this.cooldownTimerId !== null) {
        window.clearInterval(this.cooldownTimerId);
        this.cooldownTimerId = null;
      }
    }, 1000);
  }

  public setNetworkOnline(online: boolean): void {
    const prev = this.networkOnline;
    this.networkOnline = online;

    if (!online) {
      this.warn('Network went offline — pausing ad preloads');
      this.stopPeriodicInterstitialPreload();
      if (this.interstitialRetryTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.interstitialRetryTimer);
        this.interstitialRetryTimer = null;
      }
      if (this.rewardedRetryTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.rewardedRetryTimer);
        this.rewardedRetryTimer = null;
      }
      return;
    }

    if (!prev || !this.state.initialized) {
      if (!this.state.isNativeAndroid) return;
      this.interstitialRetryCount = 0;
      this.rewardedRetryCount = 0;
      if (!this.state.initialized) {
        void this.initialize();
      } else if (this.state.canRequestAds) {
        this.refreshExpiredFlags();
        this.startPeriodicInterstitialPreload();
        if (!this.state.interstitialReady) void this.preloadInterstitial();
        if (!this.state.rewardedReady) void this.preloadRewarded();
      }
    }
  }

  public notifyAppResumed(): void {
    if (!this.state.isNativeAndroid || !this.networkOnline) return;
    this.refreshExpiredFlags();
    if (!this.state.initialized) {
      void this.initialize();
    } else if (this.state.canRequestAds) {
      this.startPeriodicInterstitialPreload();
      if (!this.state.interstitialReady) void this.preloadInterstitial();
      if (!this.state.rewardedReady) void this.preloadRewarded();
    }
  }

  private startPeriodicInterstitialPreload(): void {
    if (
      !this.state.isNativeAndroid ||
      !this.networkOnline ||
      typeof window === 'undefined' ||
      typeof document === 'undefined'
    ) {
      return;
    }
    if (!this.visibilityListenerBound) {
      this.visibilityListenerBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopPeriodicInterstitialPreload();
        } else if (this.networkOnline && this.state.initialized && this.state.canRequestAds) {
          this.startPeriodicInterstitialPreload();
        }
      });
    }
    if (document.hidden || this.periodicPreloadTimer !== null) return;

    this.periodicPreloadTimer = window.setInterval(() => {
      if (
        !this.networkOnline ||
        document.hidden ||
        this.state.adShowing ||
        !this.state.initialized ||
        !this.state.canRequestAds
      ) {
        return;
      }
      this.refreshExpiredFlags();
      if (!this.state.interstitialReady && !this.state.interstitialLoading) {
        this.log('Periodic 17m background interstitial preload check');
        void this.preloadInterstitial();
      }
    }, INTERSTITIAL_PERIODIC_PRELOAD_MS);
  }

  private stopPeriodicInterstitialPreload(): void {
    if (this.periodicPreloadTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.periodicPreloadTimer);
      this.periodicPreloadTimer = null;
    }
  }

  private refreshExpiredFlags(): void {
    const now = Date.now();
    if (this.state.interstitialReady && this.interstitialLoadedAt > 0 && now - this.interstitialLoadedAt > AD_EXPIRATION_MS) {
      this.log('Preloaded interstitial exceeded 50m age — marking stale for refresh');
      this.interstitialLoadedAt = 0;
      this.updateState({ interstitialReady: false });
    }
    if (this.state.rewardedReady && this.rewardedLoadedAt > 0 && now - this.rewardedLoadedAt > AD_EXPIRATION_MS) {
      this.log('Preloaded rewarded ad exceeded 50m age — marking stale for refresh');
      this.rewardedLoadedAt = 0;
      this.updateState({ rewardedReady: false });
    }
  }

  public async initialize(): Promise<void> {
    if (!this.state.isNativeAndroid || !this.networkOnline) {
      return;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        this.log('Initializing UMP Consent & AdMob SDK...');
        await this.registerAdListeners();

        // Step 1: Google UMP Consent info request on launch
        let consentInfo: AdmobConsentInfo = await AdMob.requestConsentInfo();
        this.log('UMP consent info received', {
          status: consentInfo.status,
          canRequestAds: consentInfo.canRequestAds,
          privacyOptionsRequirementStatus: consentInfo.privacyOptionsRequirementStatus,
        });

        // Step 2: Present Google UMP consent form when required and available
        if (
          consentInfo.isConsentFormAvailable &&
          consentInfo.status === AdmobConsentStatus.REQUIRED
        ) {
          consentInfo = await AdMob.showConsentForm();
          this.log('UMP consent form closed', {
            status: consentInfo.status,
            canRequestAds: consentInfo.canRequestAds,
          });
        }

        this.applyConsentInfo(consentInfo);

        // Step 3: Initialize AdMob ONLY when consent permits requesting ads.
        // Age-directed / audience flags remain unset until Play Console target audience & compliance confirmation.
        if (consentInfo.canRequestAds) {
          await this.ensureSdkInitializedAndPreload();
        } else {
          this.updateState({ lastInitError: null });
        }
      } catch (err) {
        const diag = normalizeAdSdkError(err, 'initialize');
        this.warn('Initialization error — resetting initPromise for recovery retry', diag);
        this.initPromise = null;
        this.updateState({
          initialized: false,
          interstitialReady: false,
          rewardedReady: false,
          lastInitError: diag,
        });
      }
    })();

    return this.initPromise;
  }

  private applyConsentInfo(info: AdmobConsentInfo): void {
    this.updateState({
      canRequestAds: Boolean(info.canRequestAds),
      consentStatus: info.status ?? AdmobConsentStatus.UNKNOWN,
      privacyOptionsRequired:
        String(info.privacyOptionsRequirementStatus) === 'REQUIRED',
    });
  }

  private async ensureSdkInitializedAndPreload(): Promise<void> {
    if (!this.state.isNativeAndroid || !this.state.canRequestAds) return;

    if (!this.state.initialized) {
      // Allow UI layout frame to settle so AdMob.java's bannerExecutor.awaitViewGroup finds WebView parent cleanly
      await sleep(250);
      const usingTestMode = INTERSTITIAL_UNIT_CONFIG.isTesting && REWARDED_UNIT_CONFIG.isTesting;
      await AdMob.initialize({
        initializeForTesting: usingTestMode,
      });
      this.log('MobileAds SDK initialized', {
        interstitialSource: INTERSTITIAL_UNIT_CONFIG.configuredFromEnv ? 'production_env' : 'test_fallback',
        rewardedSource: REWARDED_UNIT_CONFIG.configuredFromEnv ? 'production_env' : 'test_fallback',
      });
      this.updateState({ initialized: true, lastInitError: null });
    }

    this.startPeriodicInterstitialPreload();
    void this.preloadInterstitial();
    void this.preloadRewarded();
  }

  public async syncApplicationMuted(muted: boolean): Promise<void> {
    if (!this.state.isNativeAndroid || !this.state.initialized) return;
    try {
      // Only silence AdMob if user explicitly muted the game; keeping unmuted preserves full video ad fill rate.
      await AdMob.setApplicationMuted({ muted });
    } catch {
      // Ignore if SDK does not support or fails silently
    }
  }

  public async openPrivacyOptionsForm(): Promise<{ opened: boolean; message: string }> {
    if (!this.state.isNativeAndroid) {
      return {
        opened: false,
        message: 'Privacy & Ad Consent controls apply on the Android app build.',
      };
    }

    try {
      let info = await AdMob.requestConsentInfo();
      this.applyConsentInfo(info);

      if (String(info.privacyOptionsRequirementStatus) === 'REQUIRED') {
        await AdMob.showPrivacyOptionsForm();
        info = await AdMob.requestConsentInfo();
        this.applyConsentInfo(info);
      } else if (
        info.isConsentFormAvailable &&
        info.status === AdmobConsentStatus.REQUIRED
      ) {
        info = await AdMob.showConsentForm();
        this.applyConsentInfo(info);
      } else {
        return {
          opened: false,
          message: 'No regional privacy consent form is currently required for your region.',
        };
      }

      if (info.canRequestAds) {
        await this.ensureSdkInitializedAndPreload();
      } else {
        this.updateState({
          interstitialReady: false,
          rewardedReady: false,
        });
      }

      return {
        opened: true,
        message: 'Privacy & ad consent preferences updated.',
      };
    } catch (err) {
      this.warn('Failed to open UMP privacy consent form', err);
      return {
        opened: false,
        message: 'Privacy consent form could not be opened right now.',
      };
    }
  }

  private async registerAdListeners(): Promise<void> {
    if (this.pluginHandles.length > 0) return;

    const handles = await Promise.all([
      AdMob.addListener(InterstitialAdPluginEvents.Loaded, (info) => {
        this.log('Interstitial Loaded', info);
        this.interstitialRetryCount = 0;
        this.interstitialLoadedAt = Date.now();
        this.updateState({
          interstitialReady: true,
          interstitialLoading: false,
          lastInterstitialError: null,
        });
      }),
      AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, (err) => {
        const diag = normalizeAdSdkError(err, 'interstitial_load_event');
        this.warn('Interstitial FailedToLoad', diag);
        this.interstitialLoadedAt = 0;
        this.updateState({
          interstitialReady: false,
          interstitialLoading: false,
          lastInterstitialError: diag,
        });
        // If showInterstitial() rejected because native preparedAds was empty, resolve any pending close waiter immediately
        if (this.activeInterstitialCloseResolver && !this.activeInterstitialShowed) {
          const resolver = this.activeInterstitialCloseResolver;
          this.activeInterstitialCloseResolver = null;
          this.updateState({ adShowing: false });
          resolver(false);
        }
        this.scheduleInterstitialRetry();
      }),
      AdMob.addListener(InterstitialAdPluginEvents.Showed, () => {
        this.log('Interstitial Showed');
        this.activeInterstitialShowed = true;
      }),
      AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        this.log('Interstitial Dismissed');
        this.lastInterstitialShownAt = Date.now();
        this.interstitialLoadedAt = 0;
        const resolver = this.activeInterstitialCloseResolver;
        this.activeInterstitialCloseResolver = null;
        this.updateState({ interstitialReady: false, adShowing: false });
        resolver?.(this.activeInterstitialShowed || true);
        void this.preloadInterstitial();
      }),
      AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, (err) => {
        const diag = normalizeAdSdkError(err, 'interstitial_show_event');
        this.warn('Interstitial FailedToShow', diag);
        this.interstitialLoadedAt = 0;
        const resolver = this.activeInterstitialCloseResolver;
        this.activeInterstitialCloseResolver = null;
        this.updateState({
          interstitialReady: false,
          adShowing: false,
          lastInterstitialError: diag,
        });
        resolver?.(false);
        void this.preloadInterstitial();
      }),
      AdMob.addListener(RewardAdPluginEvents.Loaded, (info) => {
        this.log('Rewarded Loaded', info);
        this.rewardedRetryCount = 0;
        this.rewardedLoadedAt = Date.now();
        this.updateState({
          rewardedReady: true,
          rewardedLoading: false,
          lastRewardedError: null,
        });
      }),
      AdMob.addListener(RewardAdPluginEvents.FailedToLoad, (err) => {
        const diag = normalizeAdSdkError(err, 'rewarded_load_event');
        this.warn('Rewarded FailedToLoad', diag);
        this.rewardedLoadedAt = 0;
        this.updateState({
          rewardedReady: false,
          rewardedLoading: false,
          lastRewardedError: diag,
        });
        this.scheduleRewardedRetry();
      }),
      AdMob.addListener(RewardAdPluginEvents.Showed, () => {
        this.log('Rewarded Showed');
        this.activeRewardShowed = true;
      }),
      AdMob.addListener(RewardAdPluginEvents.Rewarded, (reward: AdMobRewardItem) => {
        // Grant reward ONLY ONCE per show when Google confirms via Rewarded callback
        if (this.activeRewardConsumed) {
          this.warn('Duplicate Rewarded callback ignored for same ad view');
          return;
        }
        this.log('Rewarded callback confirmed by Google SDK', reward);
        this.activeRewardEarned = true;
        this.activeRewardConsumed = true;
        this.activeRewardItem = reward;
      }),
      AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
        this.log('Rewarded Dismissed', { rewarded: this.activeRewardEarned, showed: this.activeRewardShowed });
        this.rewardedLoadedAt = 0;
        const resolver = this.activeRewardCloseResolver;
        const rewarded = this.activeRewardEarned;
        const didShow = this.activeRewardShowed;
        const rewardItem = this.activeRewardItem;
        this.activeRewardCloseResolver = null;
        this.activeRewardEarned = false;
        this.activeRewardItem = undefined;
        this.updateState({ rewardedReady: false, adShowing: false });
        resolver?.({ rewarded, skipped: !rewarded, didShow, rewardItem });
        void this.preloadRewarded();
      }),
      AdMob.addListener(RewardAdPluginEvents.FailedToShow, (err) => {
        const diag = normalizeAdSdkError(err, 'rewarded_show_event');
        this.warn('Rewarded FailedToShow', diag);
        this.rewardedLoadedAt = 0;
        const resolver = this.activeRewardCloseResolver;
        this.activeRewardCloseResolver = null;
        this.activeRewardEarned = false;
        this.activeRewardItem = undefined;
        this.updateState({
          rewardedReady: false,
          adShowing: false,
          lastRewardedError: diag,
        });
        resolver?.({
          rewarded: false,
          skipped: true,
          didShow: false,
          errorMessage: `Ad could not be displayed right now (AdMob ${diag.code ?? '?'}: ${diag.reason}).`,
        });
        void this.preloadRewarded();
      }),
    ]);

    this.pluginHandles.push(...handles);
    this.log('Registered AdMob lifecycle listeners');
  }

  private scheduleInterstitialRetry(): void {
    if (!this.networkOnline || this.interstitialRetryTimer !== null || typeof window === 'undefined') return;
    const delays = [8_000, 18_000, 35_000];
    const delay = delays[Math.min(this.interstitialRetryCount, delays.length - 1)];
    this.interstitialRetryCount += 1;
    this.interstitialRetryTimer = window.setTimeout(() => {
      this.interstitialRetryTimer = null;
      if (this.networkOnline && this.state.canRequestAds && this.state.initialized && !this.state.interstitialReady) {
        void this.preloadInterstitial();
      }
    }, delay);
  }

  private scheduleRewardedRetry(): void {
    if (!this.networkOnline || this.rewardedRetryTimer !== null || typeof window === 'undefined') return;
    const delays = [8_000, 18_000, 35_000];
    const delay = delays[Math.min(this.rewardedRetryCount, delays.length - 1)];
    this.rewardedRetryCount += 1;
    this.rewardedRetryTimer = window.setTimeout(() => {
      this.rewardedRetryTimer = null;
      if (this.networkOnline && this.state.canRequestAds && this.state.initialized && !this.state.rewardedReady) {
        void this.preloadRewarded();
      }
    }, delay);
  }

  public async preloadInterstitial(): Promise<boolean> {
    this.refreshExpiredFlags();
    if (!this.networkOnline || !this.state.isNativeAndroid) {
      return false;
    }
    if (!this.state.initialized || !this.state.canRequestAds) {
      await this.initialize();
    }
    if (!this.state.initialized || !this.state.canRequestAds) {
      return false;
    }
    if (this.state.interstitialReady) {
      return true;
    }
    if (this.preloadInterstitialPromise) {
      return this.preloadInterstitialPromise;
    }

    this.updateState({
      interstitialLoading: true,
      interstitialLoadAttempts: this.state.interstitialLoadAttempts + 1,
    });
    this.log('Requesting Interstitial prepare...');
    this.preloadInterstitialPromise = (async () => {
      try {
        await AdMob.prepareInterstitial({
          adId: INTERSTITIAL_UNIT_CONFIG.adId,
          isTesting: INTERSTITIAL_UNIT_CONFIG.isTesting,
          immersiveMode: true,
        });
        this.interstitialRetryCount = 0;
        this.interstitialLoadedAt = Date.now();
        this.updateState({
          interstitialReady: true,
          interstitialLoading: false,
          lastInterstitialError: null,
        });
        return true;
      } catch (err) {
        const diag = normalizeAdSdkError(err, 'prepare_interstitial');
        this.warn('prepareInterstitial failed', diag);
        this.interstitialLoadedAt = 0;
        this.updateState({
          interstitialReady: false,
          interstitialLoading: false,
          lastInterstitialError: diag,
          interstitialLoadFailures: this.state.interstitialLoadFailures + 1,
        });
        this.scheduleInterstitialRetry();
        return false;
      } finally {
        this.preloadInterstitialPromise = null;
      }
    })();

    return this.preloadInterstitialPromise;
  }

  public async preloadRewarded(): Promise<boolean> {
    this.refreshExpiredFlags();
    if (!this.networkOnline || !this.state.isNativeAndroid) {
      return false;
    }
    if (!this.state.initialized || !this.state.canRequestAds) {
      await this.initialize();
    }
    if (!this.state.initialized || !this.state.canRequestAds) {
      return false;
    }
    if (this.state.rewardedReady) {
      return true;
    }
    if (this.preloadRewardedPromise) {
      return this.preloadRewardedPromise;
    }

    this.updateState({
      rewardedLoading: true,
      rewardedLoadAttempts: this.state.rewardedLoadAttempts + 1,
    });
    this.log('Requesting Rewarded ad prepare...');
    this.preloadRewardedPromise = (async () => {
      try {
        await AdMob.prepareRewardVideoAd({
          adId: REWARDED_UNIT_CONFIG.adId,
          isTesting: REWARDED_UNIT_CONFIG.isTesting,
          immersiveMode: true,
        });
        this.rewardedRetryCount = 0;
        this.rewardedLoadedAt = Date.now();
        this.updateState({
          rewardedReady: true,
          rewardedLoading: false,
          lastRewardedError: null,
        });
        return true;
      } catch (err) {
        const diag = normalizeAdSdkError(err, 'prepare_rewarded');
        this.warn('prepareRewardVideoAd failed', diag);
        this.rewardedLoadedAt = 0;
        this.updateState({
          rewardedReady: false,
          rewardedLoading: false,
          lastRewardedError: diag,
          rewardedLoadFailures: this.state.rewardedLoadFailures + 1,
        });
        this.scheduleRewardedRetry();
        return false;
      } finally {
        this.preloadRewardedPromise = null;
      }
    })();

    return this.preloadRewardedPromise;
  }

  public skipCountdownNow(): void {
    this.countdownCancelled = true;
  }

  private async runPostRewardedCountdown(label: string): Promise<void> {
    this.countdownCancelled = false;
    for (let sec = POST_REWARDED_COUNTDOWN_SEC; sec >= 1; sec--) {
      if (this.countdownCancelled || !this.networkOnline) break;
      this.updateState({
        adOverlayPhase: 'countdown',
        countdownSec: sec,
        countdownLabel: label,
      });
      await sleep(1000);
    }
    this.updateState({
      adOverlayPhase: 'none',
      countdownSec: 0,
      countdownLabel: '',
    });
  }

  /**
   * Presents an interstitial ad strictly at natural non-combat transition moments
   * (normal level/mission completion, dungeon completion, eligible Game Over recovery,
   * or major section breaks).
   * Enforces minimum session play time, 2-minute cooldown, and 3-ad session cap.
   * Starts preloading and waits for a short bounded period if no interstitial is ready,
   * never blocking gameplay indefinitely, and skips safely if unavailable or failed.
   */
  public async showInterstitialAtTransition(
    reason: InterstitialTransitionReason,
  ): Promise<boolean> {
    this.refreshExpiredFlags();

    if (!this.networkOnline || !this.state.isNativeAndroid || this.state.adShowing) {
      return false;
    }

    if ((!this.state.initialized || !this.state.canRequestAds) && this.initPromise) {
      await Promise.race([this.initPromise, sleep(INIT_IN_FLIGHT_WAIT_MS)]);
    }

    if (!this.state.initialized || !this.state.canRequestAds) {
      void this.initialize();
      return false;
    }

    const now = Date.now();
    if (now - this.sessionStartedAt < INTERSTITIAL_MIN_SESSION_MS) {
      this.log(`Interstitial skipped (${reason}): early session grace period`);
      return false;
    }

    if (this.sessionInterstitialCount >= INTERSTITIAL_MAX_PER_SESSION) {
      this.log(`Interstitial skipped (${reason}): session cap ${INTERSTITIAL_MAX_PER_SESSION} reached`);
      return false;
    }

    if (this.lastInterstitialShownAt > 0 && now - this.lastInterstitialShownAt < INTERSTITIAL_COOLDOWN_MS) {
      const remSec = Math.ceil((INTERSTITIAL_COOLDOWN_MS - (now - this.lastInterstitialShownAt)) / 1000);
      this.log(`Interstitial skipped (${reason}): cooldown (${remSec}s left)`);
      return false;
    }

    if (reason === 'game_over_recovery') {
      this.recoveryTransitionsSeen += 1;
      // Do not hit player with an interstitial on every single recovery; allow 1st eligible or every 2nd recovery
      if (this.recoveryTransitionsSeen > 1 && this.recoveryTransitionsSeen % 2 === 0) {
        this.log('Interstitial skipped (game_over_recovery): paced recovery interval');
        return false;
      }
    }

    const seq = ++this.activeInterstitialShowSeq;
    this.activeInterstitialShowed = false;
    this.updateState({ adShowing: true, adOverlayPhase: 'preparing_interstitial' });

    let timeoutId: number | null = null;
    let pausedForAd = false;
    try {
      if (!this.state.interstitialReady) {
        this.log(`No interstitial preloaded for ${reason} — starting bounded preload wait`);
        const preloadPromise = this.preloadInterstitialPromise ?? this.preloadInterstitial();
        await Promise.race([preloadPromise, sleep(INTERSTITIAL_ON_DEMAND_WAIT_MS)]);
      }

      if (!this.state.interstitialReady || !this.networkOnline) {
        this.log(`Interstitial skipped (${reason}): ad not filled within bounded window`);
        return false;
      }

      const closedPromise = new Promise<boolean>((resolve) => {
        this.activeInterstitialCloseResolver = resolve;
        if (typeof window !== 'undefined') {
          timeoutId = window.setTimeout(() => {
            if (this.activeInterstitialCloseResolver === resolve && this.activeInterstitialShowSeq === seq) {
              this.warn('Interstitial failsafe timeout triggered');
              this.activeInterstitialCloseResolver = null;
              resolve(false);
            }
          }, AD_SHOW_FAILSAFE_TIMEOUT_MS);
        }
      });

      this.updateState({ adOverlayPhase: 'showing' });
      this.audioBridge?.onAdWillPresent();
      pausedForAd = true;
      this.log(`Showing Interstitial (${reason})...`);
      await AdMob.showInterstitial();
      const shown = await closedPromise;
      if (shown) {
        this.sessionInterstitialCount += 1;
        this.lastInterstitialShownAt = Date.now();
        this.emit();
      }
      return shown;
    } catch (err) {
      const diag = normalizeAdSdkError(err, 'show_interstitial');
      this.warn(`showInterstitial error (${reason})`, diag);
      this.activeInterstitialCloseResolver = null;
      this.interstitialLoadedAt = 0;
      this.updateState({ interstitialReady: false, lastInterstitialError: diag });
      void this.preloadInterstitial();
      return false;
    } finally {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
      this.updateState({ adShowing: false, adOverlayPhase: 'none' });
      if (pausedForAd) {
        this.audioBridge?.onAdDidDismiss();
      }
    }
  }

  /**
   * Presents an optional player-requested rewarded ad.
   * Grants reward ONLY after Google confirms RewardAdPluginEvents.Rewarded.
   * Pauses gameplay/audio during ad playback and triggers a 3-second resume countdown
   * before resuming gameplay when appropriate.
   */
  public async showRewardedAdFor(
    kind: RewardedPlacementKind,
    options?: { resumeCountdown?: boolean; countdownLabel?: string },
  ): Promise<RewardedAdResult> {
    this.refreshExpiredFlags();

    if (!this.state.isNativeAndroid) {
      const msg = 'Rewarded ads run only inside the Android build.';
      this.showNotice(msg, 'info');
      return { rewarded: false, skipped: true, didShow: false, errorMessage: msg };
    }

    if (!this.networkOnline) {
      const msg = 'Internet connection required to load a rewarded video.';
      this.showNotice(msg, 'error');
      return { rewarded: false, skipped: true, didShow: false, errorMessage: msg };
    }

    if (this.state.adShowing) {
      return { rewarded: false, skipped: true, didShow: false };
    }

    const remCd = this.getPlacementCooldownSec(kind);
    if (remCd > 0) {
      const msg = `Reward available again in ${remCd}s.`;
      this.showNotice(msg, 'info');
      return { rewarded: false, skipped: true, didShow: false, errorMessage: msg };
    }

    if (!this.state.initialized || !this.state.canRequestAds) {
      await this.initialize();
    }
    if (!this.state.initialized || !this.state.canRequestAds) {
      const msg = 'Ad consent or SDK initialization pending. Try again in a moment.';
      this.showNotice(msg, 'error');
      return { rewarded: false, skipped: true, didShow: false, errorMessage: msg };
    }

    const wasGameplayActive = this.audioBridge?.isGameplayActive?.() ?? false;
    this.updateState({ adShowing: true, adOverlayPhase: 'preparing_rewarded' });

    if (!this.state.rewardedReady) {
      const loaded = await Promise.race([
        this.preloadRewarded(),
        sleep(REWARDED_PREPARE_WAIT_MS).then(() => this.state.rewardedReady),
      ]);
      if (!loaded && !this.state.rewardedReady) {
        this.updateState({ adShowing: false, adOverlayPhase: 'none' });
        const errDiag = this.state.lastRewardedError;
        const diagTag = errDiag
          ? ` (AdMob ${errDiag.code ?? '?'}: ${errDiag.reason})`
          : '';
        const msg = `No rewarded video available right now${diagTag}. Please try again shortly.`;
        this.showNotice(msg, 'error', 5200);
        return { rewarded: false, skipped: true, didShow: false, errorMessage: msg };
      }
    }

    const seq = ++this.activeRewardShowSeq;
    this.activeRewardEarned = false;
    this.activeRewardConsumed = false;
    this.activeRewardShowed = false;
    this.activeRewardItem = undefined;

    this.updateState({ adShowing: true, adOverlayPhase: 'showing' });

    let timeoutId: number | null = null;
    let pausedForAd = false;
    let finalResult: RewardedAdResult = { rewarded: false, skipped: true, didShow: false };
    try {
      const closedPromise = new Promise<RewardedAdResult>((resolve) => {
        this.activeRewardCloseResolver = resolve;
        if (typeof window !== 'undefined') {
          timeoutId = window.setTimeout(() => {
            if (this.activeRewardCloseResolver === resolve && this.activeRewardShowSeq === seq) {
              this.warn('Rewarded ad failsafe timeout triggered');
              this.activeRewardCloseResolver = null;
              const earned = this.activeRewardEarned;
              const item = this.activeRewardItem;
              const showed = this.activeRewardShowed;
              this.activeRewardEarned = false;
              this.activeRewardItem = undefined;
              resolve({ rewarded: earned, skipped: !earned, didShow: showed, rewardItem: item });
            }
          }, AD_SHOW_FAILSAFE_TIMEOUT_MS);
        }
      });

      this.audioBridge?.onAdWillPresent();
      pausedForAd = true;
      this.log(`Showing Rewarded ad (${kind})...`);
      await AdMob.showRewardVideoAd();
      finalResult = await closedPromise;
    } catch (err) {
      const diag = normalizeAdSdkError(err, 'show_rewarded');
      this.warn(`Rewarded show rejected/cancelled (${kind})`, diag);
      const earned = this.activeRewardEarned;
      const item = this.activeRewardItem;
      const showed = this.activeRewardShowed;
      this.activeRewardCloseResolver = null;
      this.activeRewardEarned = false;
      this.activeRewardItem = undefined;
      this.rewardedLoadedAt = 0;
      this.updateState({
        rewardedReady: false,
        adShowing: false,
        lastRewardedError: earned ? this.state.lastRewardedError : diag,
      });
      void this.preloadRewarded();
      finalResult = {
        rewarded: earned,
        skipped: !earned,
        didShow: showed,
        rewardItem: item,
        errorMessage: earned
          ? undefined
          : `Ad closed before reward completion (AdMob ${diag.code ?? '?'}: ${diag.reason}).`,
      };
    } finally {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
      this.updateState({ adShowing: false });
    }

    if (finalResult.rewarded) {
      const cd = PLACEMENT_COOLDOWN_MS[kind] ?? 0;
      if (cd > 0) {
        this.lastPlacementAt[kind] = Date.now();
        this.startCooldownTicker();
        this.emit();
      }
    } else if (finalResult.errorMessage) {
      this.showNotice(finalResult.errorMessage, 'error');
    } else if (!finalResult.didShow) {
      this.showNotice('Rewarded ad unavailable right now. Please try again shortly.', 'error');
    }

    const shouldCountdown =
      options?.resumeCountdown !== undefined
        ? options.resumeCountdown && (finalResult.didShow || finalResult.rewarded)
        : wasGameplayActive && finalResult.didShow;

    if (shouldCountdown) {
      const label =
        options?.countdownLabel ??
        (kind === 'field_revive'
          ? 'REVIVING IN FIELD — GET READY'
          : 'RESUMING COMBAT');
      await this.runPostRewardedCountdown(label);
    } else {
      this.updateState({ adOverlayPhase: 'none', countdownSec: 0, countdownLabel: '' });
    }

    if (pausedForAd) {
      this.audioBridge?.onAdDidDismiss();
    }
    return finalResult;
  }
}

export const adMobService = new AdMobService();
