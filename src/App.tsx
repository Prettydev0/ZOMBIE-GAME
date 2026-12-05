import { useEffect, useMemo, useRef, useState } from 'react';
import { CinematicOverlay } from './components/CinematicOverlay';
import { GameHUD } from './components/GameHUD';
import { HudEditorOverlay } from './components/HudEditorOverlay';
import { MobileControls } from './components/MobileControls';
import { Modals } from './components/Modals';
import { NoInternetScreen } from './components/NoInternetScreen';
import { RareWeaponModal } from './components/RareWeaponModal';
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
  const [connectivity, setConnectivity] = useState<ConnectivitySnapshot>(() =>
    connectionService.getSnapshot(),
  );
  const [hasVerifiedLaunchInternet, setHasVerifiedLaunchInternet] = useState<boolean>(
    () => connectionService.getSnapshot().status === 'online',
  );
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    return window.innerHeight > window.innerWidth && (coarse || window.innerWidth < 640);
  });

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

  useEffect(() => {
    const checkOrientation = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setIsPortraitMobile(window.innerHeight > window.innerWidth && (coarse || window.innerWidth < 640));
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const requestLandscapeLock = () => {
    try {
      const ori = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
      ori?.lock?.('landscape')?.catch(() => undefined);
    } catch {
      // Orientation lock unavailable on non-fullscreen desktop browsers
    }
  };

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
    engine.setDungeonClearedExitHandler(() => {
      void adMobService.showInterstitialAtTransition('dungeon_completed');
    });
    engineRef.current = engine;

    const initialOnline = connectionService.isOnline();
    engine.setConnectionBlocked(!initialOnline);
    adMobService.setNetworkOnline(initialOnline);

    adMobService.setAudioBridge({
      onAdWillPresent: () => engineRef.current?.suspendForExternalOverlay(),
      onAdDidDismiss: () => engineRef.current?.resumeFromExternalOverlay(),
    });
    const unsubscribeAds = adMobService.subscribe((next) => setAdState(next));
    if (initialOnline) {
      void adMobService.initialize();
    }

    const initSave = engine.getSaveSnapshot();
    setAudioSettings(initSave.audio);
    setGraphicsQuality(initSave.graphics);
    setTouchEnabled(initSave.touchControlsEnabled);

    return () => {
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

  const handleFieldReviveAd = async () => {
    if (adActionBusy) return;
    setAdActionBusy(true);
    try {
      const result = await adMobService.showRewardedAdFor('field_revive');
      if (result.rewarded) {
        engineRef.current?.reviveInPlace();
      }
    } finally {
      setAdActionBusy(false);
    }
  };

  const handleSupplyDropAd = async (): Promise<boolean> => {
    if (adActionBusy) return false;
    setAdActionBusy(true);
    try {
      const result = await adMobService.showRewardedAdFor('supply_drop');
      if (result.rewarded) {
        engineRef.current?.grantEmergencySupplyDrop();
        return true;
      }
      return false;
    } finally {
      setAdActionBusy(false);
    }
  };

  const handleOpenPrivacyConsent = async () => {
    return adMobService.openPrivacyOptionsForm();
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#0e1114]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* INITIAL LOADING / LAUNCH CONNECTION CHECK */}
      {(!hud || (!hasVerifiedLaunchInternet && connectivity.status === 'checking')) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e1114]">
          <div className="text-center">
            <div className="text-2xl md:text-3xl font-black uppercase tracking-widest text-zinc-100">
              Zombie Hunters <span className="text-amber-400">Adventure</span>
            </div>
            <div className="mt-2 text-xs font-medium uppercase tracking-widest text-zinc-400">
              {!hasVerifiedLaunchInternet ? 'Checking Internet Connection...' : 'Loading World...'}
            </div>
          </div>
        </div>
      )}

      {/* TITLE SCREEN OVER LIVE 3D WORLD (REQUIRES ACTIVE INTERNET) */}
      {hasVerifiedLaunchInternet && isConnected && hud?.screen === 'title' && activeModal === 'none' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 md:p-10">
          <div className="flex items-start justify-between">
            <div className="pointer-events-auto">
              {/* Bespoke SVG Title Lockup */}
              <svg
                viewBox="0 0 560 120"
                className="w-64 md:w-[440px] drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]"
                aria-label="Zombie Hunters Adventure"
              >
                <rect x="0" y="10" width="6" height="92" fill="#f59e0b" />
                <text
                  x="22"
                  y="54"
                  fill="#f4f4f5"
                  fontSize="40"
                  fontWeight="900"
                  letterSpacing="2.5"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  ZOMBIE HUNTERS
                </text>
                <text
                  x="22"
                  y="96"
                  fill="#f59e0b"
                  fontSize="36"
                  fontWeight="800"
                  letterSpacing="5"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  ADVENTURE
                </text>
              </svg>
              <p className="mt-1.5 max-w-md text-xs md:text-sm font-medium text-zinc-300 drop-shadow">
                Outlast the outbreak. Fortify your shelter, command hired survivors, conquer ten
                progressive dungeons, and release the cure.
              </p>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col items-start gap-2.5">
            <div className="flex flex-wrap gap-2.5">
              {hasSave && (
                <button
                  type="button"
                  onClick={handleContinue}
                  className="rounded-lg border border-amber-400 bg-amber-500 px-6 py-2.5 text-xs md:text-sm font-black uppercase tracking-wider text-zinc-950 shadow-xl hover:bg-amber-400 active:scale-95"
                >
                  Continue Survival
                </button>
              )}
              <button
                type="button"
                onClick={handleNewGame}
                className={`rounded-lg border px-6 py-2.5 text-xs md:text-sm font-black uppercase tracking-wider shadow-xl active:scale-95 ${
                  hasSave
                    ? 'border-[#3a4554] bg-[#161b22]/95 text-zinc-100 hover:border-amber-400'
                    : 'border-amber-400 bg-amber-500 text-zinc-950 hover:bg-amber-400'
                }`}
              >
                New Game
              </button>
              <button
                type="button"
                onClick={() => openModal('settings')}
                className="rounded-lg border border-[#3a4554] bg-[#161b22]/95 px-5 py-2.5 text-xs md:text-sm font-bold uppercase tracking-wider text-zinc-200 hover:border-sky-400"
              >
                Settings
              </button>
            </div>
            <div className="text-[10px] md:text-[11px] font-medium tracking-wide text-zinc-400">
              Landscape Mobile Joystick + Action Pad · Desktop: WASD Move · Click Fire · R Reload · T Torch · E Interact · Esc Pause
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

      {/* LANDSCAPE ORIENTATION PROMPT FOR PORTRAIT MOBILE VIEWPORTS */}
      {isPortraitMobile && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d1116]/96 p-6 text-center">
          <div className="mb-4 flex h-16 w-24 items-center justify-center rounded-xl border-2 border-amber-400/80 bg-[#161c24] shadow-2xl">
            <div className="h-9 w-16 rounded border border-amber-400/50 bg-amber-500/15" />
          </div>
          <h2 className="text-lg font-black uppercase tracking-widest text-amber-400">
            Landscape Orientation Required
          </h2>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-zinc-300">
            Rotate your phone horizontally for full-screen Survival HUD &amp; dual-thumb controls.
          </p>
          <button
            type="button"
            onClick={() => {
              document.documentElement.requestFullscreen?.().catch(() => undefined);
              requestLandscapeLock();
            }}
            className="mt-5 rounded-lg border border-amber-400 bg-amber-500 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-950 shadow-lg active:scale-95"
          >
            Lock Fullscreen Landscape
          </button>
        </div>
      )}

      {/* PAUSE MENU */}
      {hud?.screen === 'paused' && activeModal === 'none' && !adState.adShowing && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-3 sm:p-4">
          <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-[#323b47] bg-[#14181e] p-5 sm:p-6 text-center shadow-2xl">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Zombie Hunters Adventure
            </div>
            <h2 className="text-xl font-black uppercase tracking-widest text-amber-400">
              Game Paused
            </h2>
            <p className="mt-1 text-xs text-zinc-400">Progress is saved automatically.</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('playing')}
                className="rounded-lg bg-amber-500 py-2.5 text-sm font-bold uppercase tracking-wider text-zinc-950 hover:bg-amber-400"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => openModal('settings')}
                className="rounded-lg border border-[#323b47] bg-[#1b212a] py-2.5 text-sm font-bold text-zinc-200 hover:border-sky-400"
              >
                Settings &amp; Optimization
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('title')}
                className="rounded-lg border border-[#323b47] bg-[#1b212a] py-2.5 text-sm font-bold text-zinc-300 hover:border-red-400"
              >
                Return to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEFEATED / RESPAWN OVERLAY */}
      {hud?.screen === 'dead' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-3 sm:p-4">
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-xl border border-red-500/50 bg-[#181214] p-5 sm:p-6 text-center shadow-2xl">
            <h2 className="text-2xl font-black uppercase tracking-widest text-red-400">
              Survivor Downed
            </h2>
            <p className="mt-2 text-xs text-zinc-300">
              Your equipment, level, coins, and base upgrades remain intact. Evacuate back to your
              Survival Base Medical Bay to recover.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              {adState.isNativeAndroid && adState.canRequestAds && adState.rewardedReady && (
                <button
                  type="button"
                  disabled={adActionBusy}
                  onClick={() => void handleFieldReviveAd()}
                  className="w-full rounded-lg border border-emerald-400 bg-emerald-500 py-3 text-sm font-black uppercase tracking-wider text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {adActionBusy ? 'Loading Ad...' : 'Watch Ad · Field Revive (Full HP)'}
                </button>
              )}
              <button
                type="button"
                disabled={adActionBusy}
                onClick={() => void handleRecoverAtBase()}
                className="w-full rounded-lg bg-amber-500 py-3 text-sm font-black uppercase tracking-wider text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
              >
                Recover at Survival Base
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CINEMATIC RESTORED WORLD ENDING OVERLAY */}
      {hud?.screen === 'ending' && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-gradient-to-t from-black/85 via-black/30 to-transparent p-4 sm:p-10">
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-emerald-500/60 bg-[#101c19]/95 p-5 sm:p-6 shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              Campaign Complete · Elixir of Life Dispersed
            </div>
            <h2 className="mt-1 text-2xl sm:text-3xl font-black text-zinc-100">
              The World Has Been Cured
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              As the gaseous Elixir of Life spreads across the atmosphere, the outbreak fades.
              Standing beside your healed friend Marcus, you watch sunlight return to the valley
              around your survival base. Continue conquering Dungeons 8–10 and Milestone Bosses!
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={adActionBusy}
                onClick={async () => {
                  await adMobService.showInterstitialAtTransition('dungeon_completed');
                  engineRef.current?.enterZone('overworld');
                  engineRef.current?.setScreen('playing');
                }}
                className="rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                Explore Restored World
              </button>
              <button
                type="button"
                disabled={adActionBusy}
                onClick={async () => {
                  await adMobService.showInterstitialAtTransition('dungeon_completed');
                  engineRef.current?.setScreen('title');
                }}
                className="rounded-lg border border-[#323b47] bg-[#182220] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 disabled:opacity-50"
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
          onWatchRewardedSupplyDrop={handleSupplyDropAd}
          onOpenPrivacyConsent={handleOpenPrivacyConsent}
        />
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

