export function registerPwa(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const register = () => {
    void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('VELYQUA offline shell is unavailable:', error instanceof Error ? error.message : String(error));
    });
  };
  // React effects can run after the load event has already fired.
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
