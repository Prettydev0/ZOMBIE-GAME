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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0d1116]/96 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="no-internet-title"
      aria-describedby="no-internet-message"
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-xl border border-[#323b47] bg-[#14181e] p-5 sm:p-7 text-center shadow-2xl">
        <div className="mb-3 text-[10px] font-bold uppercase tracking-widest text-amber-400/90">
          Zombie Hunters Adventure
        </div>

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-400 shadow-lg">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>

        <h2
          id="no-internet-title"
          className="text-xl sm:text-2xl font-black uppercase tracking-wider text-zinc-100"
        >
          No Internet Connection
        </h2>

        <p
          id="no-internet-message"
          className="mt-2.5 text-xs sm:text-sm leading-relaxed text-zinc-300"
        >
          Please connect to the internet to play Zombie Hunters Adventure.
        </p>

        {pausedDuringSession && (
          <p className="mt-2 text-[11px] font-medium text-zinc-400">
            Gameplay has been paused safely. Connection will resume automatically once restored.
          </p>
        )}

        <div className="mt-5 flex flex-col items-center gap-2.5">
          <button
            type="button"
            disabled={isChecking}
            onClick={onTryAgain}
            className="inline-flex w-full sm:w-auto min-w-[180px] items-center justify-center gap-2 rounded-lg border border-amber-400 bg-amber-500 px-6 py-2.5 text-xs sm:text-sm font-black uppercase tracking-wider text-zinc-950 shadow-xl hover:bg-amber-400 active:scale-95 disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshCw
              className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isChecking ? 'Checking...' : 'Try Again'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
