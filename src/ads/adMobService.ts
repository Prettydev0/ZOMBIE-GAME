import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
  type AdMobRewardItem,
  type AdmobConsentInfo,
} from '@capacitor-community/admob';

/**
 * Google Official Android Test Ad Unit IDs ONLY.
 * Do NOT replace with live IDs until release approval and Play Console audience setup.
 */
const ANDROID_TEST_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
const ANDROID_TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

const INTERSTITIAL_COOLDOWN_MS = 90_000;
const SUPPLY_DROP_COOLDOWN_MS = 180_000;
const AD_SHOW_FAILSAFE_TIMEOUT_MS = 90_000;

export interface AdAudioPauseBridge {
  onAdWillPresent: () => void;
  onAdDidDismiss: () => void;
}

export interface AdServiceState {
  isNativeAndroid: boolean;
  initialized: boolean;
  canRequestAds: boolean;
  consentStatus: AdmobConsentStatus;
  privacyOptionsRequired: boolean;
  interstitialReady: boolean;
  rewardedReady: boolean;
  adShowing: boolean;
  supplyDropCooldownSec: number;
}

export interface RewardedAdResult {
  rewarded: boolean;
  skipped: boolean;
  rewardItem?: AdMobRewardItem;
}

type StateListener = (state: AdServiceState) => void;

class AdMobService {
  private readonly listeners = new Set<StateListener>();
  private readonly pluginHandles: PluginListenerHandle[] = [];
  private audioBridge: AdAudioPauseBridge | null = null;
  private initPromise: Promise<void> | null = null;
  private lastInterstitialShownAt = 0;
  private lastSupplyDropAt = 0;
  private preloadInterstitialInFlight = false;
  private preloadRewardedInFlight = false;
  private preloadRetryTimer: number | null = null;
  private networkOnline = true;

  private activeInterstitialCloseResolver: ((shown: boolean) => void) | null = null;
  private activeRewardEarned = false;
  private activeRewardItem: AdMobRewardItem | undefined = undefined;
  private activeRewardCloseResolver: ((result: RewardedAdResult) => void) | null = null;

  private state: AdServiceState = {
    isNativeAndroid: Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android',
    initialized: false,
    canRequestAds: false,
    consentStatus: AdmobConsentStatus.UNKNOWN,
    privacyOptionsRequired: false,
    interstitialReady: false,
    rewardedReady: false,
    adShowing: false,
    supplyDropCooldownSec: 0,
  };

  private supplyTimerId: number | null = null;

  public setAudioBridge(bridge: AdAudioPauseBridge | null): void {
    this.audioBridge = bridge;
  }

  public getState(): AdServiceState {
    return {
      ...this.state,
      supplyDropCooldownSec: this.getSupplyDropCooldownSec(),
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

  public getSupplyDropCooldownSec(): number {
    if (!this.lastSupplyDropAt) return 0;
    const elapsed = Date.now() - this.lastSupplyDropAt;
    return Math.max(0, Math.ceil((SUPPLY_DROP_COOLDOWN_MS - elapsed) / 1000));
  }

  private startSupplyCooldownTicker(): void {
    if (this.supplyTimerId !== null || typeof window === 'undefined') return;
    this.supplyTimerId = window.setInterval(() => {
      const rem = this.getSupplyDropCooldownSec();
      this.emit();
      if (rem <= 0 && this.supplyTimerId !== null) {
        window.clearInterval(this.supplyTimerId);
        this.supplyTimerId = null;
      }
    }, 1000);
  }

  public setNetworkOnline(online: boolean): void {
    const prev = this.networkOnline;
    this.networkOnline = online;

    if (!online) {
      if (this.preloadRetryTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.preloadRetryTimer);
        this.preloadRetryTimer = null;
      }
      return;
    }

    if (!prev || !this.state.initialized) {
      if (!this.state.isNativeAndroid) return;
      if (!this.state.initialized) {
        void this.initialize();
      } else if (this.state.canRequestAds) {
        if (!this.state.interstitialReady) void this.preloadInterstitial();
        if (!this.state.rewardedReady) void this.preloadRewarded();
      }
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
        await this.registerAdListeners();

        // Step 1: Google UMP Consent info request on launch
        let consentInfo: AdmobConsentInfo = await AdMob.requestConsentInfo();

        // Step 2: Present Google UMP consent form when required and available
        if (
          consentInfo.isConsentFormAvailable &&
          consentInfo.status === AdmobConsentStatus.REQUIRED
        ) {
          consentInfo = await AdMob.showConsentForm();
        }

        this.applyConsentInfo(consentInfo);

        // Step 3: Initialize AdMob ONLY when consent permits requesting ads.
        // Age-directed / audience flags (tagForChildDirectedTreatment, tagForUnderAgeOfConsent,
        // maxAdContentRating) are intentionally omitted/pending until Play Console target audience
        // and guardian-managed compliance requirements are confirmed.
        if (consentInfo.canRequestAds) {
          await this.ensureSdkInitializedAndPreload();
        }
      } catch {
        // Non-blocking: reset initPromise so AdMob + UMP can retry when internet returns
        this.initPromise = null;
        this.updateState({
          initialized: false,
          interstitialReady: false,
          rewardedReady: false,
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
      await AdMob.initialize({
        initializeForTesting: true,
      });
      this.updateState({ initialized: true });
    }

    void this.preloadInterstitial();
    void this.preloadRewarded();
  }

  public async syncApplicationMuted(muted: boolean): Promise<void> {
    if (!this.state.isNativeAndroid || !this.state.initialized) return;
    try {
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

      if (
        String(info.privacyOptionsRequirementStatus) === 'REQUIRED'
      ) {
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
    } catch {
      return {
        opened: false,
        message: 'Privacy consent form could not be opened right now.',
      };
    }
  }

  private async registerAdListeners(): Promise<void> {
    if (this.pluginHandles.length > 0) return;

    const handles = await Promise.all([
      AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
        this.preloadInterstitialInFlight = false;
        this.updateState({ interstitialReady: true });
      }),
      AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
        this.preloadInterstitialInFlight = false;
        this.updateState({ interstitialReady: false });
        this.schedulePreloadRetry();
      }),
      AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        this.lastInterstitialShownAt = Date.now();
        const resolver = this.activeInterstitialCloseResolver;
        this.activeInterstitialCloseResolver = null;
        this.updateState({ interstitialReady: false, adShowing: false });
        resolver?.(true);
        void this.preloadInterstitial();
      }),
      AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
        const resolver = this.activeInterstitialCloseResolver;
        this.activeInterstitialCloseResolver = null;
        this.updateState({ interstitialReady: false, adShowing: false });
        resolver?.(false);
        void this.preloadInterstitial();
      }),
      AdMob.addListener(RewardAdPluginEvents.Loaded, () => {
        this.preloadRewardedInFlight = false;
        this.updateState({ rewardedReady: true });
      }),
      AdMob.addListener(RewardAdPluginEvents.FailedToLoad, () => {
        this.preloadRewardedInFlight = false;
        this.updateState({ rewardedReady: false });
        this.schedulePreloadRetry();
      }),
      AdMob.addListener(RewardAdPluginEvents.Rewarded, (reward: AdMobRewardItem) => {
        // Grant reward ONLY when Google confirms via Rewarded callback
        this.activeRewardEarned = true;
        this.activeRewardItem = reward;
      }),
      AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
        const resolver = this.activeRewardCloseResolver;
        const rewarded = this.activeRewardEarned;
        const rewardItem = this.activeRewardItem;
        this.activeRewardCloseResolver = null;
        this.activeRewardEarned = false;
        this.activeRewardItem = undefined;
        this.updateState({ rewardedReady: false, adShowing: false });
        resolver?.({ rewarded, skipped: !rewarded, rewardItem });
        void this.preloadRewarded();
      }),
      AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => {
        const resolver = this.activeRewardCloseResolver;
        this.activeRewardCloseResolver = null;
        this.activeRewardEarned = false;
        this.activeRewardItem = undefined;
        this.updateState({ rewardedReady: false, adShowing: false });
        resolver?.({ rewarded: false, skipped: true });
        void this.preloadRewarded();
      }),
    ]);

    this.pluginHandles.push(...handles);
  }

  private schedulePreloadRetry(): void {
    if (!this.networkOnline || this.preloadRetryTimer !== null || typeof window === 'undefined') return;
    this.preloadRetryTimer = window.setTimeout(() => {
      this.preloadRetryTimer = null;
      if (this.networkOnline && this.state.canRequestAds && this.state.initialized) {
        if (!this.state.interstitialReady) void this.preloadInterstitial();
        if (!this.state.rewardedReady) void this.preloadRewarded();
      }
    }, 25_000);
  }

  public async preloadInterstitial(): Promise<void> {
    if (
      !this.networkOnline ||
      !this.state.isNativeAndroid ||
      !this.state.initialized ||
      !this.state.canRequestAds ||
      this.state.interstitialReady ||
      this.preloadInterstitialInFlight
    ) {
      return;
    }

    this.preloadInterstitialInFlight = true;
    try {
      await AdMob.prepareInterstitial({
        adId: ANDROID_TEST_INTERSTITIAL_ID,
        isTesting: true,
        immersiveMode: true,
      });
      this.updateState({ interstitialReady: true });
    } catch {
      this.updateState({ interstitialReady: false });
      this.schedulePreloadRetry();
    } finally {
      this.preloadInterstitialInFlight = false;
    }
  }

  public async preloadRewarded(): Promise<void> {
    if (
      !this.networkOnline ||
      !this.state.isNativeAndroid ||
      !this.state.initialized ||
      !this.state.canRequestAds ||
      this.state.rewardedReady ||
      this.preloadRewardedInFlight
    ) {
      return;
    }

    this.preloadRewardedInFlight = true;
    try {
      await AdMob.prepareRewardVideoAd({
        adId: ANDROID_TEST_REWARDED_ID,
        isTesting: true,
        immersiveMode: true,
      });
      this.updateState({ rewardedReady: true });
    } catch {
      this.updateState({ rewardedReady: false });
      this.schedulePreloadRetry();
    } finally {
      this.preloadRewardedInFlight = false;
    }
  }

  /**
   * Presents an interstitial ad strictly at natural transition moments
   * (after dungeon completion exit or Game Over recovery).
   * Immediately skips without blocking if not ready, on cooldown, offline, or failed.
   */
  public async showInterstitialAtTransition(
    _reason: 'game_over_recovery' | 'dungeon_completed',
  ): Promise<boolean> {
    if (
      !this.networkOnline ||
      !this.state.isNativeAndroid ||
      !this.state.initialized ||
      !this.state.canRequestAds ||
      this.state.adShowing
    ) {
      return false;
    }

    if (Date.now() - this.lastInterstitialShownAt < INTERSTITIAL_COOLDOWN_MS) {
      return false;
    }

    if (!this.state.interstitialReady) {
      void this.preloadInterstitial();
      return false;
    }

    this.updateState({ adShowing: true });
    this.audioBridge?.onAdWillPresent();

    let timeoutId: number | null = null;
    try {
      const closedPromise = new Promise<boolean>((resolve) => {
        this.activeInterstitialCloseResolver = resolve;
        if (typeof window !== 'undefined') {
          timeoutId = window.setTimeout(() => {
            if (this.activeInterstitialCloseResolver === resolve) {
              this.activeInterstitialCloseResolver = null;
              resolve(false);
            }
          }, AD_SHOW_FAILSAFE_TIMEOUT_MS);
        }
      });

      await AdMob.showInterstitial();
      return await closedPromise;
    } catch {
      this.activeInterstitialCloseResolver = null;
      this.updateState({ interstitialReady: false, adShowing: false });
      void this.preloadInterstitial();
      return false;
    } finally {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
      this.updateState({ adShowing: false });
      this.audioBridge?.onAdDidDismiss();
    }
  }

  /**
   * Presents an optional player-requested rewarded ad.
   * Grants reward ONLY after Google confirms RewardAdPluginEvents.Rewarded.
   * Skips immediately without blocking if unavailable or failed.
   */
  public async showRewardedAdFor(
    kind: 'field_revive' | 'supply_drop',
  ): Promise<RewardedAdResult> {
    if (
      !this.networkOnline ||
      !this.state.isNativeAndroid ||
      !this.state.initialized ||
      !this.state.canRequestAds ||
      this.state.adShowing
    ) {
      return { rewarded: false, skipped: true };
    }

    if (kind === 'supply_drop' && this.getSupplyDropCooldownSec() > 0) {
      return { rewarded: false, skipped: true };
    }

    if (!this.state.rewardedReady) {
      void this.preloadRewarded();
      return { rewarded: false, skipped: true };
    }

    this.activeRewardEarned = false;
    this.activeRewardItem = undefined;
    this.updateState({ adShowing: true });
    this.audioBridge?.onAdWillPresent();

    let timeoutId: number | null = null;
    try {
      const closedPromise = new Promise<RewardedAdResult>((resolve) => {
        this.activeRewardCloseResolver = resolve;
        if (typeof window !== 'undefined') {
          timeoutId = window.setTimeout(() => {
            if (this.activeRewardCloseResolver === resolve) {
              this.activeRewardCloseResolver = null;
              const earned = this.activeRewardEarned;
              const item = this.activeRewardItem;
              this.activeRewardEarned = false;
              this.activeRewardItem = undefined;
              resolve({ rewarded: earned, skipped: !earned, rewardItem: item });
            }
          }, AD_SHOW_FAILSAFE_TIMEOUT_MS);
        }
      });

      await AdMob.showRewardVideoAd();
      const result = await closedPromise;

      if (result.rewarded && kind === 'supply_drop') {
        this.lastSupplyDropAt = Date.now();
        this.startSupplyCooldownTicker();
        this.emit();
      }

      return result;
    } catch {
      // Handles REWARDED_AD_CANCELLED (user dismissed early) or show failure without blocking
      const earned = this.activeRewardEarned;
      const item = this.activeRewardItem;
      this.activeRewardCloseResolver = null;
      this.activeRewardEarned = false;
      this.activeRewardItem = undefined;
      this.updateState({ rewardedReady: false, adShowing: false });
      void this.preloadRewarded();
      return { rewarded: earned, skipped: !earned, rewardItem: item };
    } finally {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
      this.updateState({ adShowing: false });
      this.audioBridge?.onAdDidDismiss();
    }
  }
}

export const adMobService = new AdMobService();
