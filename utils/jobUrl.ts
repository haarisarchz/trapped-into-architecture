// @ts-nocheck
const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const encodeUuid = (uuid: string): string => {
  const hex = uuid.replace(/-/g, "");
  let num = BigInt("0x" + hex);
  let encoded = "";
  while (num > 0n) {
    const rem = num % 62n;
    encoded = BASE62[Number(rem)] + encoded;
    num = num / 62n;
  }
  return encoded.padStart(22, "0");
};

export const decodeUuid = (shortId: string): string | null => {
  try {
    let num = 0n;
    for (let i = 0; i < shortId.length; i++) {
      const char = shortId[i];
      const val = BASE62.indexOf(char);
      if (val === -1) return null;
      num = num * 62n + BigInt(val);
    }
    let hex = num.toString(16).padStart(32, "0");
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  } catch (e) {
    return null;
  }
};

export const encodeShortUuid = (uuid: string): string => {
  const hex10 = uuid.replace(/-/g, "").slice(0, 10);
  let num = BigInt("0x" + hex10);
  let encoded = "";
  while (num > 0n) {
    const rem = num % 62n;
    encoded = BASE62[Number(rem)] + encoded;
    num = num / 62n;
  }
  return encoded.padStart(7, "0");
};

export const decodeShortUuidPrefix = (
  shortCode: string
): { minUuid: string; maxUuid: string } | null => {
  try {
    if (!shortCode || shortCode.length !== 7) return null;
    let num = 0n;
    for (let i = 0; i < shortCode.length; i++) {
      const val = BASE62.indexOf(shortCode[i]);
      if (val === -1) return null;
      num = num * 62n + BigInt(val);
    }
    const hex10 = num.toString(16).padStart(10, "0");
    if (hex10.length !== 10) return null;
    return {
      minUuid: `${hex10.slice(0, 8)}-${hex10.slice(8, 10)}00-0000-0000-000000000000`,
      maxUuid: `${hex10.slice(0, 8)}-${hex10.slice(8, 10)}ff-ffff-ffff-ffffffffffff`,
    };
  } catch (e) {
    return null;
  }
};

export const generateCompanySlug = (name: string) => {
  if (!name) return "company";
  return name.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^\w-]+/g, "");
};

export const generateJobUrl = (job: any) => {
  if (!job || !job.id) return '#';
  return `/jobs/${encodeUuid(job.id)}`;
};
