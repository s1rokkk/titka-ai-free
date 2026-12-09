// The only place the offline worker (/sw.js, generated at build time) is registered.
// Editor previews, embedded frames and dev never get one, and ?sw=off removes it.
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_HOSTS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const PROJECT_ID = "6260c5e5-c9fc-4298-917e-129dba1ff396";

const isPreviewHost = (hostname: string) => {
  const label = hostname.split(".")[0] ?? "";
  if (LOVABLE_HOSTS.some((suffix) => hostname.endsWith(suffix))) {
    if (PREVIEW_LABEL.test(label) || label === `project--${PROJECT_ID}-dev`) return true;
  }
  return ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
  );
};

const inFrame = () => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

const unregisterAppWorkers = async () => {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter((registration) => {
        const url =
          registration.active?.scriptURL ??
          registration.waiting?.scriptURL ??
          registration.installing?.scriptURL ??
          "";
        return url.endsWith("/sw.js");
      })
      .map((registration) => registration.unregister()),
  );
};

export async function registerAppServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const hostname = window.location.hostname.toLowerCase();
  const refused =
    !import.meta.env.PROD ||
    inFrame() ||
    isPreviewHost(hostname) ||
    new URLSearchParams(window.location.search).get("sw") === "off";
  try {
    if (refused) {
      await unregisterAppWorkers();
      return;
    }
    const registration = await navigator.serviceWorker.register("/sw.js");
    // The worker only caches pages opened after it took control: remember this one too.
    try {
      const cache = await caches.open(`workbox-runtime-${registration.scope}`);
      if (!(await cache.match(window.location.pathname))) {
        await cache.add(window.location.pathname);
      }
    } catch {
      // offline shell is best-effort
    }
  } catch (error) {
    console.error("offline support could not start", error);
  }
}
