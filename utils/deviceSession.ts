export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "ssr";
  const key = "ti2a_device_id";
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `dev_${Date.now()}`;
  }
}

export function getDeviceMetadata(): {
  deviceId: string;
  browser: string;
  os: string;
  deviceType: "mobile" | "tablet" | "desktop";
  deviceName: string;
} {
  const deviceId = getOrCreateDeviceId();
  if (typeof navigator === "undefined") {
    return {
      deviceId,
      browser: "Unknown",
      os: "Unknown",
      deviceType: "desktop",
      deviceName: "Unknown Device",
    };
  }

  const ua = navigator.userAgent || "";
  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os = "Unknown OS";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let deviceType: "mobile" | "tablet" | "desktop" = "desktop";
  if (/iPad|Tablet/i.test(ua)) deviceType = "tablet";
  else if (/Android|iPhone|iPod|Mobile/i.test(ua)) deviceType = "mobile";

  return {
    deviceId,
    browser,
    os,
    deviceType,
    deviceName: `${browser} on ${os}`,
  };
}
