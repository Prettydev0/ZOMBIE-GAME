import { RefreshCw, WifiOff } from 'lucide-react';

interface NoInternetScreenProps {
  visible: boolean;
  isChecking: boolean;
  pausedDuringSession: boolean;
  onTryAgain: () => void;
}

export function NoInternetScreen({
  visible,
  isChecking,
  pausedDuringSession,
  onTryAgain,
}: NoInternetScreenProps) {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#07090c]/96 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="no-internet-title"
      aria-describedby="no-internet-message"
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-red-500/45 bg-gradient-to-b from-[#171b23] to-[#0c0f14] p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.22em] text-red-400">
          UNDEAD HUNTZ
        </div>

        <div className="mx-auto my-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-red-500/60 bg-gradient-to-br from-red-500/20 to-zinc-900 text-red-400 shadow-[0_0_24px_rgba(239,68,68,0.28)]">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>

        <h2
          id="no-internet-title"
          className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wider text-zinc-50"
        >
          No Internet Connection
        </h2>

        <p
          id="no-internet-message"
          className="mt-2 text-xs sm:text-sm leading-relaxed text-zinc-300"
        >
          Please connect to the internet to play UNDEAD HUNTZ.
        </p>

        {pausedDuringSession && (
          <p className="mt-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300">
            Gameplay has been paused safely. Progress is preserved and will resume once connection returns.
          </p>
        )}

        <div className="mt-5 flex flex-col items-center gap-2.5">
          <button
            type="button"
            disabled={isChecking}
            onClick={onTryAgain}
            className="inline-flex min-h-[44px] w-full sm:w-auto min-w-[190px] items-center justify-center gap-2 rounded-xl border border-emerald-400 bg-gradient-to-r from-emerald-500 to-green-400 px-6 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-zinc-950 shadow-[0_6px_20px_rgba(34,197,94,0.35)] hover:brightness-110 active:scale-95 disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshCw
              className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isChecking ? 'Reconnecting...' : 'Try Again'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
