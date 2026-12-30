"use client";

export interface PushPreferences {
  allow_quizzes: boolean;
  quiz_rate: "daily" | "weekly" | "off";
  allow_jobs: boolean;
  job_rate: "daily" | "weekly" | "off";
  preferred_quiz_hour_ist: number;
  preferred_job_hour_ist: number;
}

export const DEFAULT_PUSH_PREFS: PushPreferences = {
  allow_quizzes: true,
  quiz_rate: "daily",
  allow_jobs: false,
  job_rate: "daily",
  preferred_quiz_hour_ist: 17,
  preferred_job_hour_ist: 19,
};

const PREFS_STORAGE_KEY = "ti2a_push_prefs";

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function getSavedPushPrefs(): PushPreferences {
  if (typeof window === "undefined") return DEFAULT_PUSH_PREFS;
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PUSH_PREFS;
    return { ...DEFAULT_PUSH_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PUSH_PREFS;
  }
}

export function savePushPrefsLocal(prefs: Partial<PushPreferences>): PushPreferences {
  const next = { ...getSavedPushPrefs(), ...prefs };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getActivePushEndpoint(): Promise<string | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    const sub = await reg.pushManager.getSubscription();
    return sub?.endpoint || null;
  } catch {
    return null;
  }
}

export async function subscribeToWebPush(
  prefsPatch: Partial<PushPreferences> = {}
): Promise<{ ok: boolean; endpoint?: string; error?: string }> {
  if (!isWebPushSupported()) {
    return { ok: false, error: "Push notifications are not supported in this browser." };
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) {
    return { ok: false, error: "Missing NEXT_PUBLIC_VAPID_PUBLIC_KEY." };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, error: "Notification permission was not granted." };
    }

    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    const subJson = sub.toJSON();
    const mergedPrefs = savePushPrefsLocal(prefsPatch);

    let userId: string | null = null;
    try {
      const userStr = localStorage.getItem("currentUser");
      if (userStr) userId = JSON.parse(userStr)?.id || null;
    } catch {}

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: subJson,
        userId,
        preferences: mergedPrefs,
        userAgent: navigator.userAgent,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      // Even if DB table isn't created yet in Supabase, local subscription & browser test still work
      return { ok: true, endpoint: sub.endpoint, error: errData?.error };
    }

    return { ok: true, endpoint: sub.endpoint };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to subscribe to notifications." };
  }
}

export async function updateWebPushPreferences(
  prefsPatch: Partial<PushPreferences>
): Promise<{ ok: boolean }> {
  const merged = savePushPrefsLocal(prefsPatch);
  const endpoint = await getActivePushEndpoint();
  let userId: string | null = null;
  try {
    const userStr = localStorage.getItem("currentUser");
    if (userStr) userId = JSON.parse(userStr)?.id || null;
  } catch {}

  try {
    await fetch("/api/push/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint, userId, preferences: merged }),
    });
  } catch {}
  return { ok: true };
}

export async function unsubscribeFromWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe();
      await fetch("/api/push/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint,
          unsubscribe: true,
          preferences: savePushPrefsLocal({
            allow_quizzes: false,
            quiz_rate: "off",
            allow_jobs: false,
            job_rate: "off",
          }),
        }),
      }).catch(() => {});
    }
  } catch {}
}
