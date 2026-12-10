import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw, Settings, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import menuBackdropImg from './assets/images/undead_huntz_menu_backdrop_1796621988257.jpg';
import undeadLogoImg from './assets/images/undead_huntz_logo_icon_1796621987261.jpg';
import { CinematicOverlay } from './components/CinematicOverlay';
import { GameHUD } from './components/GameHUD';
import { HudEditorOverlay } from './components/HudEditorOverlay';
import { MobileControls } from './components/MobileControls';
import { Modals } from './components/Modals';
import { NoInternetScreen } from './components/NoInternetScreen';
import { RareWeaponModal } from './components/RareWeaponModal';
import { SpinWheelModal } from './components/SpinWheelModal';
import { TutorialOverlay } from './components/TutorialOverlay';
import { adMobService, type AdServiceState } from './ads/adMobService';
import { connectionService, type ConnectivitySnapshot } from './network/connectionService';
import { GameEngine } from './game/GameEngine';
import { createInitialSaveData } from './game/catalog';
import { hasSavedGame } from './game/saveSystem';
import {
  CustomHudLayout,
  GameSettings,
  createDefaultGameSettings,
  createDefaultHudLayout,
  resolveEffectiveGraphicsQuality,
} from './game/settings';
import {
  LoadedSpriteBank,
  getCachedSpriteBank,
  loadSpriteBank,
} from './game/spriteAssets';
import {
  ActiveModal,
  AudioSettings,
  GraphicsQuality,
  HudSnapshot,
} from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [hudEditorOpen, setHudEditorOpen] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [hasSave, setHasSave] = useState<boolean>(() => hasSavedGame());
  const [sprites, setSprites] = useState<LoadedSpriteBank>(() => getCachedSpriteBank());
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(
    () => createInitialSaveData().audio,
  );
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('medium');
  const [touchEnabled, setTouchEnabled] = useState<boolean>(true);
  const [adState, setAdState] = useState<AdServiceState>(() => adMobService.getState());
  const [adActionBusy, setAdActionBusy] = useState<boolean>(false);
  const [logoImgFailed, setLogoImgFailed] = useState<boolean>(false);
  const [backdropImgFailed, setBackdropImgFailed] = useState<boolean>(false);
  const [connectivity, setConnectivity] = useState<ConnectivitySnapshot>(() =>
    connectionService.getSnapshot(),
  );
  const [hasVerifiedLaunchInternet, setHasVerifiedLaunchInternet] = useState<boolean>(
    () => connectionService.getSnapshot().status === 'online',
  );

  const isConnected = connectivity.status === 'online';
  const isConnectionBlocked = !hasVerifiedLaunchInternet || !isConnected;

  const fallbackSettings = useMemo(
    () => createDefaultGameSettings(graphicsQuality, touchEnabled),
    [graphicsQuality, touchEnabled],
  );
  const fallbackLayout = useMemo(() => createDefaultHudLayout(), []);

  const activeSettings: GameSettings = hud?.settings ?? fallbackSettings;
  const activeLayout: CustomHudLayout = hud?.hudLayout ?? fallbackLayout;
  const activeAudio: AudioSettings = hud?.audioSettings ?? audioSettings;

  const requestLandscapeLock = () => {
    try {
      const ori = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
      ori?.lock?.('landscape')?.catch(() => undefined);
    } catch {
      // Orientation lock unavailable on desktop browsers; Android enforces sensorLandscape natively
    }
  };

  useEffect(() => {
    requestLandscapeLock();
  }, []);

  useEffect(() => {
    let active = true;
    loadSpriteBank().then((bank) => {
      if (active) setSprites(bank);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    connectionService.start();
    const unsubscribeConn = connectionService.subscribe((next) => {
      setConnectivity(next);
      if (next.status === 'online') {
        setHasVerifiedLaunchInternet(true);
      }
    });
    return () => {
      unsubscribeConn();
      connectionService.stop();
    };
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, (snapshot) => {
      setHud(snapshot);
    });
    engine.setContextLostHandler((lost) => setContextLost(lost));
    engine.setSectionTransitionHandler((reason) => {
      void adMobService.showInterstitialAtTransition(reason);
    });
    engineRef.current = engine;

    const initialOnline = connectionService.isOnline();
    engine.setConnectionBlocked(!initialOnline);
    adMobService.setNetworkOnline(initialOnline);

    adMobService.setAudioBridge({
      onAdWillPresent: () => engineRef.current?.suspendForExternalOverlay(),
      onAdDidDismiss: () => engineRef.current?.resumeFromExternalOverlay(),
      isGameplayActive: () => engineRef.current?.getScreen() === 'playing',
    });
    const unsubscribeAds = adMobService.subscribe((next) => setAdState(next));
    if (initialOnline) {
      void adMobService.initialize();
    }

    const onVisibilityResume = () => {
      if (!document.hidden) {
        adMobService.notifyAppResumed();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityResume);
    window.addEventListener('focus', onVisibilityResume);

    const initSave = engine.getSaveSnapshot();
    setAudioSettings(initSave.audio);
    setGraphicsQuality(initSave.graphics);
    setTouchEnabled(initSave.touchControlsEnabled);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityResume);
      window.removeEventListener('focus', onVisibilityResume);
      unsubscribeAds();
      adMobService.setAudioBridge(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    adMobService.setNetworkOnline(isConnected);
    engineRef.current?.setConnectionBlocked(isConnectionBlocked);
  }, [isConnected, isConnectionBlocked]);

  useEffect(() => {
    void adMobService.syncApplicationMuted(activeAudio.muted);
  }, [activeAudio.muted]);

  const openModal = (m: ActiveModal) => {
    setActiveModal(m);
    if (m !== 'none') {
      engineRef.current?.notifyTutorialModalOpened(m);
    }
  };

  // Global keyboard shortcuts for UI / Pause / Interact / Intro Skip
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine || !hud || isConnectionBlocked) return;

      if (hud.screen === 'playing' && hud.introActive && (e.code === 'Space' || e.code === 'Escape')) {
        e.preventDefault();
        engine.skipCinematicIntro();
        return;
      }

      if (hudEditorOpen) {
        if (e.code === 'Escape') {
          setHudEditorOpen(false);
        }
        return;
      }

      if (e.code === 'Escape') {
        if (activeModal !== 'none') {
          setActiveModal('none');
        } else if (hud.screen === 'playing') {
          engine.setScreen('paused');
        } else if (hud.screen === 'paused') {
          engine.setScreen('playing');
        }
      } else if (hud.screen === 'playing') {
        if (e.code === 'KeyI') {
          const next: ActiveModal = activeModal === 'inventory' ? 'none' : 'inventory';
          openModal(next);
        } else if (e.code === 'Tab') {
          e.preventDefault();
          const next: ActiveModal = activeModal === 'quests' ? 'none' : 'quests';
          openModal(next);
        } else if (e.code === 'KeyE') {
          engine.triggerInteract((m) => openModal(m));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, hud, hudEditorOpen, isConnectionBlocked]);

  const handleNewGame = () => {
    if (isConnectionBlocked) return;
    requestLandscapeLock();
    setActiveModal('none');
    engineRef.current?.startNewGame();
    setHasSave(true);
  };

  const handleContinue = () => {
    if (isConnectionBlocked) return;
    requestLandscapeLock();
    setActiveModal('none');
    engineRef.current?.continueGame();
  };

  const handleInteract = () => {
    engineRef.current?.triggerInteract((m) => openModal(m));
  };

  const handleUpdateAudio = (next: AudioSettings) => {
    setAudioSettings(next);
    engineRef.current?.updateAudioSettings(next);
  };

  const handleUpdateGraphics = (q: GraphicsQuality) => {
    setGraphicsQuality(q);
    engineRef.current?.updateGraphicsQuality(q);
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setTouchEnabled(next.controls.touchControlsEnabled);
    setGraphicsQuality(resolveEffectiveGraphicsQuality(next));
    engineRef.current?.updateGameSettings(next);
  };

  const handleRecoverAtBase = async () => {
    if (adActionBusy) return;
    setAdActionBusy(true);
    try {
      await adMobService.showInterstitialAtTransition('game_over_recovery');
    } finally {
      setAdActionBusy(false);
      engineRef.current?.respawnAtBase();
    }
  };

  const handleReturnToTitleFromPause = async () => {
    if (adActionBusy) return;
    setAdActionBusy(true);
    try {
      await adMobService.showInterstitialAtTransition('section_transition');
    } finally {
      setAdActionBusy(false);
      engineRef.current?.setScreen('title');
    }
  };

  const handleFieldReviveAd = async () => {
    if (adActionBusy) return;
    setAdActionBusy(true);
    try {
      const result = await adMobService.showRewardedAdFor('field_revive', {
        resumeCountdown: true,
        countdownLabel: 'REVIVING IN FIELD — GET READY',
      });
      if (result.rewarded) {
        engineRef.current?.reviveInPlace();
      }
    } finally {
      setAdActionBusy(false);
    }
  };

  const handleRewardedPlacement = async (
    kind: 'health_boost' | 'bonus_coins' | 'weapon_bonus' | 'supply_drop',
  ): Promise<boolean> => {
    if (adActionBusy) return false;
    setAdActionBusy(true);
    const shouldResumeCountdown = hud?.screen === 'playing' || hud?.screen === 'paused';
    const labelMap: Record<typeof kind, string> = {
      health_boost: 'HEALTH BOOST APPLIED — RESUMING',
      bonus_coins: 'BONUS COINS CREDITED — RESUMING',
      weapon_bonus: 'WEAPON OVERDRIVE ACTIVE — RESUMING',
      supply_drop: 'SUPPLY DROP SECURED — RESUMING',
    };
    try {
      const result = await adMobService.showRewardedAdFor(kind, {
        resumeCountdown: shouldResumeCountdown,
        countdownLabel: labelMap[kind],
      });
      if (!result.rewarded) return false;

      if (kind === 'health_boost') {
        engineRef.current?.grantAdHealthBoost();
      } else if (kind === 'bonus_coins') {
        engineRef.current?.grantAdBonusCoins();
      } else if (kind === 'weapon_bonus') {
        engineRef.current?.grantAdWeaponBonus();
      } else {
        engineRef.current?.grantEmergencySupplyDrop();
      }
      return true;
    } finally {
      setAdActionBusy(false);
    }
  };

  const handleOpenPrivacyConsent = async () => {
    return adMobService.openPrivacyOptionsForm();
  };

  const handleUnlockSpinWheelAd = async (dropId: string): Promise<boolean> => {
    if (adActionBusy) return false;
    setAdActionBusy(true);
    try {
      const result = await adMobService.showRewardedAdFor('spin_wheel', {
        resumeCountdown: false,
      });
      if (!result.rewarded) return false;
      return engineRef.current?.markCashDropAdUnlocked(dropId) ?? false;
    } finally {
      setAdActionBusy(false);
    }
  };

  const handleClaimSpinReward = async (dropId: string, segmentId: string) => {
    // Attempt server single-use token ledger confirmation when online/Express reachable
    try {
      const resp = await fetch('/api/spin-wheel/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tokenId: dropId, segmentId }),
      });
      if (resp.status === 409) {
        return null;
      }
    } catch {
      // Offline/Capacitor native fallback relies on local save claimedSpinTokens deduplication
    }
    return engineRef.current?.claimCashDropSpinReward(dropId, segmentId) ?? null;
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#090b0f]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* INITIAL LOADING / LAUNCH CONNECTION CHECK */}
      {(!hud || (!hasVerifiedLaunchInternet && connectivity.status === 'checking')) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#090b0f]">
          {!backdropImgFailed && (
            <img
              src={menuBackdropImg}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setBackdropImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#090b0f] via-[#090b0f]/75 to-[#090b0f]/90" />
          <div className="relative z-10 flex flex-col items-center px-6 text-center">
            {!logoImgFailed && (
              <div className="mb-4 h-24 w-24 overflow-hidden rounded-2xl border-2 border-emerald-400/60 bg-[#0d1117] shadow-[0_0_32px_rgba(34,197,94,0.3)]">
                <img
                  src={undeadLogoImg}
                  alt="UNDEAD HUNTZ"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-[0.18em] text-zinc-50 drop-shadow">
              UNDEAD <span className="text-red-500">HUNTZ</span>
            </div>
            <div className="mt-3 h-1.5 w-52 overflow-hidden rounded-full border border-emerald-500/30 bg-zinc-900">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400" />
            </div>
            <div className="mt-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-300/90">
              {!hasVerifiedLaunchInternet
                ? 'Verifying Network Connection...'
                : 'Deploying Tactical Sector...'}
            </div>
          </div>
        </div>
      )}

      {/* REDESIGNED COMMERCIAL MAIN MENU SCREEN (LANDSCAPE ACTION SURVIVAL) */}
      {hasVerifiedLaunchInternet && isConnected && hud?.screen === 'title' && activeModal === 'none' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden px-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
          {/* Cinematic Ruined City & Military Outpost Key Art Layer */}
          <div className="pointer-events-none absolute inset-0">
            {!backdropImgFailed && (
              <img
                src={menuBackdropImg}
                alt="UNDEAD HUNTZ ruined military sector"
                referrerPolicy="no-referrer"
                onError={() => setBackdropImgFailed(true)}
                className="h-full w-full object-cover object-center opacity-70"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#080a0e]/95 via-[#090c11]/72 to-[#090b0f]/45" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080a0e]/95 via-transparent to-[#080a0e]/65" />

            {/* Subtle drifting bio-spores & crimson embers (GPU-lightweight) */}
            <div className="hidden sm:block">
              <span className="animate-ember absolute bottom-12 left-[18%] h-1.5 w-1.5 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" style={{ animationDelay: '0s' }} />
              <span className="animate-ember absolute bottom-8 left-[42%] h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#22c55e]" style={{ animationDelay: '1.4s' }} />
              <span className="animate-ember absolute bottom-14 left-[64%] h-1.5 w-1.5 rounded-full bg-red-400 shadow-[0_0_8px_#ef4444]" style={{ animationDelay: '2.7s' }} />
              <span className="animate-ember absolute bottom-10 left-[80%] h-2 w-2 rounded-full bg-lime-400 shadow-[0_0_10px_#84cc16]" style={{ animationDelay: '3.6s' }} />
            </div>
          </div>

          {/* Top Bar: Emblem + Official UNDEAD HUNTZ Branding + Save Badge */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 sm:gap-5">
              {!logoImgFailed ? (
                <div className="h-20 w-20 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-emerald-400/75 bg-[#0c1016] shadow-[0_0_30px_rgba(34,197,94,0.28)]">
                  <img
                    src={undeadLogoImg}
                    alt="UNDEAD HUNTZ Emblem"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-20 w-20 sm:h-28 sm:w-28 shrink-0 items-center justify-center rounded-2xl border-2 border-red-500 bg-[#140c10]">
                  <Skull className="h-10 w-10 text-red-500" />
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center gap-2">
                  <span className="h-1.5 w-8 rounded-full bg-gradient-to-r from-red-500 to-emerald-400" />
                  <span className="font-display text-[10px] sm:text-xs font-bold uppercase tracking-[0.28em] text-emerald-400">
                    Tactical Biohazard Survival
                  </span>
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-[0.06em] text-zinc-50 drop-shadow-[0_6px_20px_rgba(0,0,0,0.95)] leading-none">
                  UNDEAD{' '}
                  <span className="bg-gradient-to-r from-red-500 via-orange-400 to-red-500 bg-clip-text text-transparent">
                    HUNTZ
                  </span>
                </h1>
                <p className="mt-1.5 max-w-lg text-[11px] sm:text-sm font-medium leading-snug text-zinc-300 drop-shadow">
                  Hold the ruined sector. Upgrade military fortifications, command AI squads, conquer
                  ten infected dungeons, and unleash the cure.
                </p>
              </div>
            </div>

            {hasSave && (
              <div className="hidden sm:flex shrink-0 flex-col items-end rounded-xl border border-emerald-500/40 bg-[#0d1318]/88 px-3.5 py-2 text-right shadow-lg">
                <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                  Active Profile
                </span>
                <span className="font-display text-base font-bold text-zinc-100 tabular-nums">
                  LV {hud.playerLevel} · {hud.coins.toLocaleString()} COINS
                </span>
                <span className="text-[10px] text-zinc-400">{hud.zoneName}</span>
              </div>
            )}
          </div>

          {/* Bottom Bar: High-Impact Action Buttons */}
          <div className="relative z-10 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              {hasSave && (
                <button
                  type="button"
                  onClick={handleContinue}
                  className="toxic-glow-pulse flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-500 via-green-400 to-lime-400 px-6 py-2.5 font-display text-sm sm:text-base font-bold uppercase tracking-wider text-zinc-950 shadow-2xl transition-transform hover:brightness-110 active:scale-95"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Continue Hunt</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleNewGame}
                className={`flex min-h-[48px] items-center gap-2 rounded-xl border-2 px-6 py-2.5 font-display text-sm sm:text-base font-bold uppercase tracking-wider shadow-xl transition-transform active:scale-95 ${
                  hasSave
                    ? 'border-red-500/75 bg-gradient-to-b from-[#231216]/95 to-[#120b0e]/98 text-red-200 hover:border-red-400 hover:text-white'
                    : 'border-red-400 bg-gradient-to-r from-red-600 via-red-500 to-orange-500 text-white shadow-[0_8px_24px_rgba(239,68,68,0.4)] hover:brightness-110'
                }`}
              >
                {hasSave ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                <span>{hasSave ? 'New Campaign' : 'Start Survival'}</span>
              </button>

              <button
                type="button"
                onClick={() => openModal('settings')}
                className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[#425266] bg-gradient-to-b from-[#1a222d]/95 to-[#10151c]/98 px-5 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-zinc-100 shadow-lg transition-colors hover:border-sky-400 hover:text-sky-200 active:scale-95"
              >
                <Settings className="h-4 w-4 text-sky-400" />
                <span>Settings</span>
              </button>
            </div>

            <div className="hidden lg:block text-[11px] font-medium tracking-wide text-zinc-400">
              Desktop Controls: WASD Move · Click Fire · Right-Click Aim · R Reload · Space Jump · C Dash · G Gadget · E Interact · Esc Pause
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD, CINEMATIC INTRO, TUTORIAL & MOBILE CONTROLS */}
      {hud && hud.screen === 'playing' && (
        <>
          <CinematicOverlay
            visible={hud.introActive}
            caption={hud.introCaption}
            onSkip={() => engineRef.current?.skipCinematicIntro()}
          />
          {!hudEditorOpen && (
            <GameHUD
              hud={hud}
              touchControlsEnabled={touchEnabled}
              onOpenModal={(m) => openModal(m)}
              onPause={() => engineRef.current?.setScreen('paused')}
              onInteract={handleInteract}
              onToggleSquadMode={(mode) => engineRef.current?.setAllAlliesMode(mode)}
              onDismissBossWarning={() => engineRef.current?.dismissBossWarning()}
              onDismountBike={() => engineRef.current?.dismountBike()}
            />
          )}
          {activeModal === 'none' && !hud.introActive && !hudEditorOpen && (
            <>
              <MobileControls
                visible={touchEnabled}
                isAiming={hud.isAiming}
                isSprinting={hud.isSprinting}
                torchOn={hud.torchOn}
                medkits={hud.medkits}
                adrenalineShots={hud.adrenalineShots}
                dashCooldown={hud.dashCooldown}
                dashMaxCooldown={hud.dashMaxCooldown}
                throwables={hud.throwables}
                equippedThrowable={hud.equippedThrowable}
                interactPrompt={hud.interactPrompt}
                hudLayout={activeLayout}
                joystickSensitivity={activeSettings.controls.joystickSensitivity}
                highContrast={activeSettings.accessibility.highContrast}
                onJoystick={(x, y) => engineRef.current?.setTouchJoystick(x, y)}
                onAction={(a, active) => engineRef.current?.setTouchAction(a, active)}
                onJump={() => engineRef.current?.triggerJump()}
                onReload={() => engineRef.current?.triggerReload()}
                onSwitchWeapon={() => engineRef.current?.triggerSwitchWeapon()}
                onToggleTorch={() => engineRef.current?.toggleTorch()}
                onInteract={handleInteract}
                onMedkit={() => engineRef.current?.useMedkit()}
                onAdrenaline={() => engineRef.current?.useAdrenaline()}
                onDash={() => engineRef.current?.triggerDash()}
                onThrowGadget={() => engineRef.current?.triggerThrowGadget()}
                onCycleThrowable={() => engineRef.current?.cycleThrowable()}
              />
              <TutorialOverlay
                tutorial={hud.tutorial}
                onSkip={() => engineRef.current?.skipTutorial()}
              />
            </>
          )}
        </>
      )}

      {/* CUSTOM HUD LAYOUT EDITOR */}
      <HudEditorOverlay
        visible={hudEditorOpen}
        initialLayout={activeLayout}
        onSave={(next) => {
          engineRef.current?.updateHudLayout(next);
          setHudEditorOpen(false);
        }}
        onCancel={() => setHudEditorOpen(false)}
      />

      {/* RARE WEAPON DISCOVERY MODAL */}
      <RareWeaponModal
        discovery={hud?.rareWeaponDiscovery ?? null}
        sprites={sprites}
        onDecision={(equipNow) => engineRef.current?.dismissRareWeaponModal(equipNow)}
      />

      {/* WEBGL CONTEXT RECOVERY BANNER */}
      {contextLost && (
        <div className="fixed inset-x-0 top-3 z-50 mx-auto w-fit rounded-lg border border-amber-400 bg-[#1a1610]/95 px-4 py-2 text-xs font-bold text-amber-300 shadow-2xl">
          Restoring 3D graphics context...
        </div>
      )}

      {/* CASH DROP REWARDED SPIN WHEEL MODAL */}
      <SpinWheelModal
        pendingDrop={hud?.pendingCashDrop ?? null}
        adState={adState}
        adActionBusy={adActionBusy}
        onWatchRewardedAd={handleUnlockSpinWheelAd}
        onClaimSpinReward={handleClaimSpinReward}
        onDismiss={() => engineRef.current?.dismissCashDropModal()}
      />

      {/* PAUSE MENU */}
      {hud?.screen === 'paused' &&
        !hud?.pendingCashDrop &&
        activeModal === 'none' &&
        adState.adOverlayPhase === 'none' &&
        !adState.adShowing && (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-3 sm:p-4">
            <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-emerald-500/40 bg-gradient-to-b from-[#161c24] to-[#0c1015] p-5 sm:p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
              <div className="mb-1 font-display text-[10px] font-bold uppercase tracking-[0.26em] text-red-400">
                UNDEAD HUNTZ
              </div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-widest text-zinc-50">
                Mission Paused
              </h2>
              <p className="mt-1 text-xs text-zinc-400">Sector progress is saved automatically.</p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.setScreen('playing')}
                  className="min-h-[44px] rounded-xl border border-emerald-300 bg-gradient-to-r from-emerald-500 to-green-400 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-zinc-950 shadow-lg hover:brightness-110 active:scale-95"
                >
                  Resume Hunt
                </button>
                <button
                  type="button"
                  onClick={() => openModal('settings')}
                  className="min-h-[44px] rounded-xl border border-[#3a4758] bg-[#19202a] py-2.5 font-display text-sm font-bold uppercase tracking-wide text-zinc-100 hover:border-sky-400"
                >
                  Settings &amp; Optimization
                </button>
                <button
                  type="button"
                  disabled={adActionBusy}
                  onClick={() => void handleReturnToTitleFromPause()}
                  className="min-h-[44px] rounded-xl border border-red-500/40 bg-[#1d1418] py-2.5 font-display text-sm font-bold uppercase tracking-wide text-red-200 hover:border-red-400 disabled:opacity-50"
                >
                  Return to Main Menu
                </button>
              </div>
            </div>
          </div>
        )}

      {/* DEFEATED / RESPAWN OVERLAY */}
      {hud?.screen === 'dead' && adState.adOverlayPhase === 'none' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-3 sm:p-4">
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border-2 border-red-500/60 bg-gradient-to-b from-[#1e1216] to-[#100a0d] p-5 sm:p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.9)]">
            <div className="mb-1 font-display text-[10px] font-bold uppercase tracking-[0.26em] text-red-400">
              UNDEAD HUNTZ · CRITICAL TRAUMA
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-red-400">
              Hunter Downed
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-300">
              Your weapons, level, coins, and fortifications stay intact. Revive immediately in
              the field or evacuate back to your Survival Base Medical Bay.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              {adState.isNativeAndroid && adState.canRequestAds && (
                <button
                  type="button"
                  disabled={adActionBusy}
                  onClick={() => void handleFieldReviveAd()}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-500 to-lime-400 py-3 font-display text-sm font-bold uppercase tracking-wider text-zinc-950 shadow-[0_0_20px_rgba(34,197,94,0.35)] hover:brightness-110 active:scale-95 disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {adActionBusy
                      ? 'Preparing Ad...'
                      : 'Watch Ad — Revive (Full HP)'}
                  </span>
                </button>
              )}
              <button
                type="button"
                disabled={adActionBusy}
                onClick={() => void handleRecoverAtBase()}
                className="min-h-[46px] w-full rounded-xl border border-amber-400/70 bg-gradient-to-r from-amber-500 to-orange-500 py-3 font-display text-sm font-bold uppercase tracking-wider text-zinc-950 hover:brightness-110 active:scale-95 disabled:opacity-50"
              >
                Recover at Survival Base
              </button>
              <button
                type="button"
                disabled={adActionBusy}
                onClick={async () => {
                  if (adActionBusy) return;
                  setAdActionBusy(true);
                  try {
                    await adMobService.showInterstitialAtTransition('game_over_recovery');
                  } finally {
                    setAdActionBusy(false);
                    engineRef.current?.respawnAtBase();
                    engineRef.current?.setScreen('title');
                  }
                }}
                className="min-h-[42px] w-full rounded-xl border border-red-500/45 bg-[#1b1216] py-2.5 font-display text-xs font-bold uppercase tracking-wider text-red-200 hover:border-red-400 disabled:opacity-50"
              >
                Return to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CINEMATIC RESTORED WORLD ENDING OVERLAY */}
      {hud?.screen === 'ending' && adState.adOverlayPhase === 'none' && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-gradient-to-t from-black/88 via-black/35 to-transparent p-4 sm:p-10">
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-emerald-500/60 bg-[#0f1a17]/96 p-5 sm:p-6 shadow-2xl">
            <div className="font-display text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">
              UNDEAD HUNTZ · Campaign Complete · Cure Dispersed
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-zinc-50">
              The Sector Has Been Reclaimed
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              As the gaseous Elixir of Life spreads across the skyline, the infection recedes.
              Standing beside Marcus, you watch sunlight break over your fortified outpost. Continue
              conquering high-tier dungeons and Milestone Bosses!
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={adActionBusy}
                onClick={async () => {
                  setAdActionBusy(true);
                  try {
                    await adMobService.showInterstitialAtTransition('dungeon_completed');
                  } finally {
                    setAdActionBusy(false);
                    engineRef.current?.enterZone('overworld', { suppressTransitionAd: true });
                    engineRef.current?.setScreen('playing');
                  }
                }}
                className="min-h-[44px] rounded-xl bg-emerald-500 px-5 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                Explore Restored World
              </button>
              <button
                type="button"
                disabled={adActionBusy}
                onClick={async () => {
                  setAdActionBusy(true);
                  try {
                    await adMobService.showInterstitialAtTransition('dungeon_completed');
                  } finally {
                    setAdActionBusy(false);
                    engineRef.current?.setScreen('title');
                  }
                }}
                className="min-h-[44px] rounded-xl border border-[#323b47] bg-[#182220] px-5 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-zinc-200 hover:border-emerald-400 disabled:opacity-50"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-GAME MODALS */}
      {hud && (
        <Modals
          modal={activeModal}
          hud={hud}
          sprites={sprites}
          audio={activeAudio}
          graphics={graphicsQuality}
          touchControlsEnabled={touchEnabled}
          settings={activeSettings}
          hudLayout={activeLayout}
          onClose={() => setActiveModal('none')}
          onSwitchModal={(m) => openModal(m)}
          onEquipWeapon={(id) => engineRef.current?.equipWeapon(id)}
          onEquipArmour={(id) => engineRef.current?.equipArmour(id)}
          onUseMedkit={() => engineRef.current?.useMedkit()}
          onUseAdrenaline={() => engineRef.current?.useAdrenaline()}
          onBuyShop={(kind, id) => engineRef.current?.buyShopItem(kind, id)}
          onBuyThrowable={(id) => engineRef.current?.buyThrowable(id)}
          onCraftAmmoPress={(kind) => engineRef.current?.craftAmmoPress(kind)}
          onInstallWeaponMod={(wId, slot, modId) => engineRef.current?.installWeaponMod(wId, slot, modId)}
          onCraftTrap={(trapKey) => engineRef.current?.craftTrap(trapKey)}
          onToggleNightmareMode={() => engineRef.current?.toggleNightmareMode()}
          onEnterArena={() => {
            engineRef.current?.enterArena();
            setActiveModal('none');
          }}
          onSellResource={(key, qty) => engineRef.current?.sellResource(key, qty)}
          onUpgradeBase={(key) => engineRef.current?.upgradeBaseModule(key)}
          onHireAlly={(id) => engineRef.current?.hireAlly(id)}
          onToggleAllyMode={(id) => engineRef.current?.toggleAllyMode(id)}
          onEnterZone={(zone) => engineRef.current?.enterZone(zone)}
          onClaimQuest={(id) => engineRef.current?.claimQuestReward(id)}
          onUpdateAudio={handleUpdateAudio}
          onUpdateGraphics={handleUpdateGraphics}
          onToggleTouchControls={(v) => setTouchEnabled(v)}
          onUpdateSettings={handleUpdateSettings}
          onOpenHudEditor={() => setHudEditorOpen(true)}
          onResetHudLayout={() => engineRef.current?.resetHudLayout()}
          onReplayIntro={() => engineRef.current?.replayCinematicIntro()}
          onReplayTutorial={() => engineRef.current?.replayTutorial()}
          onDevTriggerWorldEvent={(id) => engineRef.current?.triggerWorldEvent(id)}
          onDevFastForwardEvents={(secs) => engineRef.current?.devFastForwardEvents(secs)}
          adState={adState}
          adActionBusy={adActionBusy}
          onWatchRewardedSupplyDrop={() => handleRewardedPlacement('supply_drop')}
          onWatchRewardedHealthBoost={() => handleRewardedPlacement('health_boost')}
          onWatchRewardedBonusCoins={() => handleRewardedPlacement('bonus_coins')}
          onWatchRewardedWeaponBonus={() => handleRewardedPlacement('weapon_bonus')}
          onOpenPrivacyConsent={handleOpenPrivacyConsent}
          onBuyPet={(petId) => engineRef.current?.buyPet(petId)}
          onEquipPet={(petId) => engineRef.current?.equipPet(petId)}
          onBuyPetFood={(foodId, qty) => engineRef.current?.buyPetFood(foodId, qty)}
          onFeedPet={(petId, foodId) => engineRef.current?.feedPet(petId, foodId)}
          onTogglePetRest={(petId) => engineRef.current?.togglePetRest(petId)}
        />
      )}

      {/* AD LOADING TRANSITION & 3-SECOND POST-REWARDED RESUME COUNTDOWN */}
      {adState.adOverlayPhase !== 'none' && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-[#07090d]/92 p-4">
          {adState.adOverlayPhase === 'countdown' ? (
            <div
              key={adState.countdownSec}
              className="animate-countdown-beat flex flex-col items-center rounded-2xl border-2 border-emerald-400/75 bg-gradient-to-b from-[#121c18] to-[#0a0e12] px-8 py-6 text-center shadow-[0_0_50px_rgba(34,197,94,0.3)]"
            >
              <div className="font-display text-[11px] font-bold uppercase tracking-[0.26em] text-emerald-400">
                {adState.countdownLabel || 'RESUMING COMBAT'}
              </div>
              <div className="my-3 flex h-24 w-24 items-center justify-center rounded-full border-4 border-emerald-400 bg-emerald-500/15 font-display text-5xl font-bold tabular-nums text-emerald-300 shadow-[0_0_30px_rgba(34,197,94,0.4)]">
                {adState.countdownSec}
              </div>
              <p className="text-xs text-zinc-300">
                Controls &amp; audio restore automatically...
              </p>
              <button
                type="button"
                onClick={() => adMobService.skipCountdownNow()}
                className="mt-4 rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-4 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-emerald-200 hover:bg-emerald-500 hover:text-zinc-950"
              >
                Resume Now
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center rounded-2xl border border-[#364252] bg-[#10151d] px-7 py-6 text-center shadow-2xl">
              <div className="mb-3 h-10 w-10 animate-spin rounded-full border-4 border-emerald-400/30 border-t-emerald-400" />
              <div className="font-display text-sm font-bold uppercase tracking-[0.2em] text-zinc-100">
                {adState.adOverlayPhase === 'preparing_rewarded'
                  ? 'Loading Rewarded Supply Video...'
                  : 'Loading Transition...'}
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                Game paused safely · UNDEAD HUNTZ
              </div>
            </div>
          )}
        </div>
      )}

      {/* NON-BLOCKING AD STATUS / ERROR NOTICE */}
      {adState.lastAdNotice && (
        <div
          className={`fixed bottom-4 left-1/2 z-[66] flex -translate-x-1/2 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold shadow-2xl ${
            adState.lastAdNotice.tone === 'error'
              ? 'border-red-400/70 bg-[#231015]/96 text-red-200'
              : adState.lastAdNotice.tone === 'success'
              ? 'border-emerald-400/70 bg-[#0f2419]/96 text-emerald-200'
              : 'border-sky-400/70 bg-[#101b27]/96 text-sky-200'
          }`}
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{adState.lastAdNotice.text}</span>
        </div>
      )}

      {/* MANDATORY INTERNET CONNECTION GATE */}
      <NoInternetScreen
        visible={connectivity.status === 'offline'}
        isChecking={connectivity.isChecking}
        pausedDuringSession={hasVerifiedLaunchInternet && Boolean(hud && hud.screen !== 'title')}
        onTryAgain={() => {
          void connectionService.retryNow();
        }}
      />
    </div>
  );
}
