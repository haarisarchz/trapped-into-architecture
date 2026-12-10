export interface ScorecardInput {
  quizTitle: string;
  playerTag: string;
  correctCount: number;
  totalQuestions: number;
  accuracyPercentage: number;
  totalPoints: number;
  totalTimeElapsed: number;
  difficulty: string;
}

export interface ScorecardCaptionInput {
  quizTitle: string;
  difficulty: string;
  totalPoints: number;
  accuracyPercentage: number;
  challengeUrl: string;
}

export function formatScorecardTime(secs: number): string {
  const safe = Math.max(0, Math.round(secs || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function buildScorecardChallengeUrl(params: {
  origin: string;
  slug: string;
  username?: string | null;
  totalPoints: number;
  difficulty: string;
  accuracyPercentage: number;
}): string {
  const name = encodeURIComponent(params.username || "Architect");
  const diff = params.difficulty || "medium";
  return `${params.origin}/quizzes/${params.slug}?challenger=${name}&score=${params.totalPoints || 0}&difficulty=${diff}&accuracy=${params.accuracyPercentage || 0}`;
}

export function buildScorecardCaption(input: ScorecardCaptionInput): string {
  const diffLabel = (input.difficulty || "medium").toUpperCase();
  return `🏛️ I scored *${input.totalPoints} Points (${input.accuracyPercentage}% Accuracy)* in *${input.quizTitle || "Architecture Quiz"}* (${diffLabel} mode)!\n\nDo you think you can beat me? Test your architecture knowledge:\n${input.challengeUrl}`;
}

export function getWhatsAppShareUrlFromCaption(caption: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(caption)}`;
}

export async function shareScorecardViaWebOrWhatsApp(params: {
  dataUrl: string | null;
  quizTitle: string;
  difficulty: string;
  caption: string;
}): Promise<void> {
  try {
    if (
      params.dataUrl &&
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      const res = await fetch(params.dataUrl);
      const blob = await res.blob();
      const file = new File(
        [blob],
        `ti2a-scorecard-${params.difficulty || "medium"}.png`,
        { type: "image/png" }
      );
      if (
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `${params.quizTitle || "Architecture Quiz"} Scorecard`,
          text: params.caption,
        });
        return;
      }
    }
  } catch (err: any) {
    if (err?.name === "AbortError") return;
  }
  window.open(getWhatsAppShareUrlFromCaption(params.caption), "_blank", "noopener,noreferrer");
}

export async function generateScorecardPng(
  input: ScorecardInput,
  existingCanvas?: HTMLCanvasElement | null
): Promise<string | null> {
  const canvas = existingCanvas || document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const roundRect = (
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill?: string | CanvasGradient,
    stroke?: string,
    lineWidth: number = 1.5
  ) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lineWidth;
      c.stroke();
    }
  };

  // 1. Deep Architectural Blueprint Background
  const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1920);
  bgGrad.addColorStop(0, "#030812");
  bgGrad.addColorStop(0.5, "#07152B");
  bgGrad.addColorStop(1, "#02050B");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 1920);

  // Subtle blueprint grid
  ctx.strokeStyle = "rgba(56, 189, 248, 0.045)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1080; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1920);
    ctx.stroke();
  }
  for (let y = 0; y <= 1920; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1080, y);
    ctx.stroke();
  }

  // Subtle architectural skyline silhouette at bottom outer band
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  const skylineBars: [number, number, number, number][] = [
    [0, 1790, 90, 130], [90, 1745, 75, 175], [165, 1810, 110, 110],
    [275, 1730, 85, 190], [360, 1775, 120, 145], [480, 1715, 95, 205],
    [575, 1765, 115, 155], [690, 1735, 80, 185], [770, 1795, 110, 125],
    [880, 1750, 95, 170], [975, 1805, 105, 115],
  ];
  skylineBars.forEach(([bx, by, bw, bh]) => ctx.fillRect(bx, by, bw, bh));

  // 2. Pixel-Centered Real TI2A Brand Logo + Centered Title
  const logoCenterY = 346;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(540, logoCenterY, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(245, 158, 11, 0.75)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  await new Promise<void>((resolve) => {
    const logoImg = new Image();
    logoImg.onload = () => {
      try {
        const off = document.createElement("canvas");
        const cw = logoImg.width;
        const ch = Math.round(logoImg.height * 0.60);
        off.width = cw;
        off.height = ch;
        const octx = off.getContext("2d");
        if (octx) {
          octx.drawImage(logoImg, 0, 0, cw, ch, 0, 0, cw, ch);
          const imgData = octx.getImageData(0, 0, cw, ch);
          const d = imgData.data;
          let minX = cw, minY = ch, maxX = -1, maxY = -1;
          for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
              const i = (y * cw + x) * 4;
              const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
              const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
              if (r > 220 && g > 220 && b > 220 && maxC - minC < 32) {
                d[i + 3] = 0;
              } else if (a > 20) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          octx.putImageData(imgData, 0, 0);
          if (maxX >= minX && maxY >= minY) {
            const bw = maxX - minX + 1;
            const bh = maxY - minY + 1;
            const maxDraw = 48;
            const scale = Math.min(maxDraw / bw, maxDraw / bh);
            const dw = bw * scale;
            const dh = bh * scale;
            ctx.drawImage(off, minX, minY, bw, bh, 540 - dw / 2, logoCenterY - dh / 2, dw, dh);
          }
        }
      } catch {
        // Ignore pixel-extraction error if any
      }
      resolve();
    };
    logoImg.onerror = () => resolve();
    logoImg.src = "/icon.png";
    setTimeout(resolve, 800);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 28px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("TRAPPED INTO ARCHITECTURE", 540, 414);

  // 3. Challenge Hook
  const hookY = 458;
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "700 25px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Think you know architecture?", 540, hookY);

  const titleGrad = ctx.createLinearGradient(280, 0, 800, 0);
  titleGrad.addColorStop(0, "#FBBF24");
  titleGrad.addColorStop(0.5, "#F59E0B");
  titleGrad.addColorStop(1, "#EA580C");
  ctx.fillStyle = titleGrad;
  ctx.font = "italic 900 70px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("BEAT MY SCORE!", 540, hookY + 68);

  // Highlighted Quiz Title Banner
  const rawTitle = input.quizTitle || "Famous Buildings & Architects Quiz";
  const pillY = hookY + 88;
  const quizGrad = ctx.createLinearGradient(100, pillY, 980, pillY);
  quizGrad.addColorStop(0, "rgba(245, 158, 11, 0.24)");
  quizGrad.addColorStop(0.5, "rgba(234, 88, 12, 0.28)");
  quizGrad.addColorStop(1, "rgba(245, 158, 11, 0.24)");
  roundRect(ctx, 90, pillY, 900, 54, 27, quizGrad, "rgba(251, 191, 36, 0.85)", 2);
  ctx.fillStyle = "#FEF3C7";
  const quizFontSize = rawTitle.length > 52 ? 19 : rawTitle.length > 42 ? 21 : 23;
  ctx.font = `900 ${quizFontSize}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`;
  ctx.fillText(rawTitle, 540, pillY + 35);

  // Prominent Player @username Badge
  const userY = pillY + 68;
  ctx.font = "900 25px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  const safeTag = (input.playerTag || "Guest Architect").slice(0, 28);
  const measuredUserW = ctx.measureText(safeTag).width;
  const userPillW = Math.min(620, Math.max(300, measuredUserW + 96));
  roundRect(ctx, 540 - userPillW / 2, userY, userPillW, 48, 24, "rgba(56, 189, 248, 0.16)", "rgba(56, 189, 248, 0.72)", 1.8);
  ctx.fillStyle = "#E0F2FE";
  ctx.fillText(safeTag, 540, userY + 32);

  // 4. Dominant Score Hero Ring
  const centerY = userY + 230;
  const ringR = 166;
  const correctCount = input.correctCount || 0;
  const totalQuestions = input.totalQuestions || 10;
  const accPct = input.accuracyPercentage || 0;
  const totalPoints = (input.totalPoints || 0).toLocaleString();
  const timeStr = formatScorecardTime(input.totalTimeElapsed || 0);
  const diffLower = (input.difficulty || "medium").toLowerCase();
  const displayTier =
    diffLower === "hard" || diffLower === "master"
      ? "HARD"
      : diffLower === "easy" || diffLower === "popular"
      ? "EASY"
      : "MEDIUM";

  const glow = ctx.createRadialGradient(540, centerY, 50, 540, centerY, ringR + 100);
  glow.addColorStop(0, "rgba(245, 158, 11, 0.45)");
  glow.addColorStop(0.6, "rgba(234, 88, 12, 0.14)");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(540, centerY, ringR + 100, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#071122";
  ctx.beginPath();
  ctx.arc(540, centerY, ringR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(540, centerY, ringR, 0, Math.PI * 2);
  ctx.stroke();

  const arcGrad = ctx.createLinearGradient(540 - ringR, centerY - ringR, 540 + ringR, centerY + ringR);
  arcGrad.addColorStop(0, "#34D399");
  arcGrad.addColorStop(0.5, "#FBBF24");
  arcGrad.addColorStop(1, "#F97316");
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(
    540,
    centerY,
    ringR,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * (Math.max(0, Math.min(100, accPct)) / 100)
  );
  ctx.stroke();

  roundRect(ctx, 455, centerY - ringR + 30, 170, 30, 15, "rgba(245, 158, 11, 0.2)", "rgba(245, 158, 11, 0.6)", 1);
  ctx.fillStyle = "#FCD34D";
  ctx.font = "900 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`${displayTier} MODE`, 540, centerY - ringR + 50);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 76px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`${correctCount} / ${totalQuestions}`, 540, centerY + 14);

  ctx.fillStyle = "#34D399";
  ctx.font = "900 35px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`${accPct}% ACCURACY`, 540, centerY + 66);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "700 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("CORRECT ANSWERS", 540, centerY + 95);

  // 3 Clean Real Stat Cards
  const statsY = centerY + ringR + 32;
  const statCards = [
    { label: "POINTS EARNED", value: `${totalPoints} PTS`, color: "#38BDF8", x: 75 },
    { label: "TIME TAKEN", value: timeStr, color: "#FBBF24", x: 390 },
    { label: "DIFFICULTY", value: displayTier, color: "#34D399", x: 705 },
  ];
  statCards.forEach((c) => {
    roundRect(ctx, c.x, statsY, 300, 100, 22, "rgba(15, 23, 42, 0.92)", "rgba(56, 189, 248, 0.3)", 1.5);
    ctx.fillStyle = "#94A3B8";
    ctx.font = "800 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(c.label, c.x + 150, statsY + 34);
    ctx.fillStyle = c.color;
    ctx.font = "900 34px 'JetBrains Mono', monospace";
    ctx.fillText(c.value, c.x + 150, statsY + 75);
  });

  // Challenge Callout Pill
  const quoteY = statsY + 116;
  roundRect(ctx, 110, quoteY, 860, 50, 25, "rgba(234, 88, 12, 0.16)", "rgba(245, 158, 11, 0.5)", 1.5);
  ctx.fillStyle = "#FEF3C7";
  ctx.font = "800 20px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText(`I scored ${correctCount} of ${totalQuestions} (${accPct}%) — can your Arch IQ beat mine?`, 540, quoteY + 32);

  // 5. Other Features Bar
  const footerStart = quoteY + 72;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(85, footerStart);
  ctx.lineTo(995, footerStart);
  ctx.stroke();

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "800 15px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("OTHER FEATURES  •  VISIT TRAPPED INTO ARCHITECTURE FOR MORE", 540, footerStart + 28);

  const miniCols = [
    { icon: "🏢", title: "Design Firms", sub: "Verified Studios across India", x: 85, y: footerStart + 46 },
    { icon: "🎓", title: "College Compare", sub: "CoA Fees, Seats & Rankings", x: 550, y: footerStart + 46 },
    { icon: "💼", title: "Jobs & Internships", sub: "1-Click Studio Apply", x: 85, y: footerStart + 112 },
    { icon: "🎯", title: "Architecture Quizzes", sub: "Visual Challenges & Rankings", x: 550, y: footerStart + 112 },
  ];
  miniCols.forEach((m) => {
    roundRect(ctx, m.x, m.y, 445, 56, 16, "rgba(15, 23, 42, 0.72)", "rgba(148, 163, 184, 0.22)", 1);
    ctx.textAlign = "left";
    ctx.font = "24px sans-serif";
    ctx.fillText(m.icon, m.x + 18, m.y + 37);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 17px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(m.title, m.x + 56, m.y + 25);
    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(m.sub, m.x + 56, m.y + 45);
  });

  // 6. Clean Centered CTA & URL
  const ctaY = footerStart + 184;
  ctx.textAlign = "center";
  const ctaGrad = ctx.createLinearGradient(160, 0, 920, 0);
  ctaGrad.addColorStop(0, "#F59E0B");
  ctaGrad.addColorStop(1, "#EA580C");
  roundRect(ctx, 170, ctaY, 740, 56, 28, ctaGrad);
  ctx.fillStyle = "#050B14";
  ctx.font = "900 21px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("PLAY & CHALLENGE: trappedintoarchitecture.com/quizzes", 540, ctaY + 36);

  ctx.fillStyle = "#34D399";
  ctx.font = "700 16px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  ctx.fillText("Join 15,000+ Architects & Students across India", 540, ctaY + 84);

  return canvas.toDataURL("image/png");
}
