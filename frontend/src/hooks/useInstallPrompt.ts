import { useEffect, useState } from 'react';

interface BipEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }>; }

export function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState<BipEvent | null>(null);
  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setPromptEvent(e as BipEvent); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);
  const install = async () => { if (promptEvent) { await promptEvent.prompt(); setPromptEvent(null); } };
  return { canInstall: !!promptEvent, install };
}