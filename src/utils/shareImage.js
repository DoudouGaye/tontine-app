import { formatMoney, formatYmd } from "./ledger.js";

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

export function generateRoundTextSummary(tontine, summary) {
  const statusLabel =
    summary.status === "complete"
      ? "Complet"
      : summary.status === "partial"
      ? "En cours"
      : "En attente";

  const lines = [
    `📒 *${tontine.name}* — Tour ${summary.roundIndex + 1}/${tontine.members.length} (${statusLabel})`,
    `📅 Date prévue : ${formatYmd(summary.roundDateYmd)} (${tontine.frequency})`,
    `🎁 Bénéficiaire : *${summary.beneficiary?.name || "—"}*`,
    `💰 Cotisations : *${formatMoney(summary.collectedCotisations, tontine.currency)}* / ${formatMoney(summary.expectedCotisations, tontine.currency)}`
  ];

  if (tontine.penaltiesEnabled && (summary.collectedPenalties > 0 || summary.assessedPenalties > 0)) {
    lines.push(
      `⚠️ Pénalités collectées : ${formatMoney(summary.collectedPenalties, tontine.currency)} (appliquées : ${formatMoney(summary.assessedPenalties, tontine.currency)})`
    );
  }

  lines.push("");
  lines.push(`✅ Ont payé (${summary.paidList.length}) :`);
  if (summary.paidList.length === 0) {
    lines.push("  — Aucun paiement");
  } else {
    summary.paidList.forEach((item) => {
      const extra = item.penaltyPaid > 0 ? ` (+ ${formatMoney(item.penaltyPaid, tontine.currency)} pén.)` : "";
      const partial = item.isComplete ? "" : " [partiel]";
      lines.push(`  • ${item.member.name} : ${formatMoney(item.contributionPaid, tontine.currency)}${extra}${partial}`);
    });
  }

  lines.push("");
  lines.push(`⏳ Manquent (${summary.missingList.length}) :`);
  if (summary.missingList.length === 0) {
    lines.push("  — Tout le monde est à jour !");
  } else {
    summary.missingList.forEach((item) => {
      const parts = [];
      if (item.contributionRemaining > 0) {
        parts.push(`cotisation ${formatMoney(item.contributionRemaining, tontine.currency)}`);
      }
      if (item.penaltyRemaining > 0) {
        parts.push(`pénalité ${formatMoney(item.penaltyRemaining, tontine.currency)}`);
      }
      lines.push(`  • ${item.member.name} : reste ${parts.join(" + ")}`);
    });
  }

  lines.push("");
  lines.push("_Registre comptable local uniquement — aucune transaction financière effectuée._");
  return lines.join("\n");
}

export async function generateRoundShareImage(tontine, summary) {
  const W = 1080;
  const PAD = 48;
  const INNER_W = W - PAD * 2;
  const ROW_H = 56;
  const ROW_GAP = 10;

  const paidRows = Math.max(1, summary.paidList.length);
  const missingRows = Math.max(1, summary.missingList.length);

  const headerH = 190;
  const kpiH = 180;
  const paidSectionH = 64 + paidRows * (ROW_H + ROW_GAP) + 18;
  const missingSectionH = 64 + missingRows * (ROW_H + ROW_GAP) + 18;
  const footerH = 76;
  const gaps = 26 * 4;

  const H = PAD * 2 + headerH + kpiH + paidSectionH + missingSectionH + footerH + gaps;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const font = (weight, size) =>
    `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  // Background
  ctx.fillStyle = "#f4f3ee";
  ctx.fillRect(0, 0, W, H);

  let y = PAD;

  // --- Header Banner ---
  drawRoundedRect(ctx, PAD, y, INNER_W, headerH, 20);
  ctx.fillStyle = "#1b5e42";
  ctx.fill();

  ctx.fillStyle = "#cde5d7";
  ctx.font = font("600", 20);
  ctx.fillText("REGISTRE DE TONTINE — RÉSUMÉ DU TOUR", PAD + 34, y + 48);

  ctx.fillStyle = "#ffffff";
  ctx.font = font("700", 40);
  ctx.fillText(fitText(ctx, tontine.name, INNER_W - 280), PAD + 34, y + 102);

  ctx.fillStyle = "#e3f1e8";
  ctx.font = font("500", 23);
  const metaText = `Tour ${summary.roundIndex + 1} sur ${tontine.members.length}  •  ${formatYmd(summary.roundDateYmd)}  •  ${tontine.frequency}`;
  ctx.fillText(fitText(ctx, metaText, INNER_W - 68), PAD + 34, y + 148);

  // Status Pill
  const statusMap = {
    complete: { label: "COMPLET", bg: "#dcfce7", fg: "#166534" },
    partial: { label: "EN COURS", bg: "#fef3c7", fg: "#92400e" },
    pending: { label: "EN ATTENTE", bg: "#e5e7eb", fg: "#374151" }
  };
  const st = statusMap[summary.status] || statusMap.pending;
  ctx.font = font("700", 20);
  const pillW = ctx.measureText(st.label).width + 40;
  const pillH = 42;
  drawRoundedRect(ctx, W - PAD - 34 - pillW, y + 36, pillW, pillH, 21);
  ctx.fillStyle = st.bg;
  ctx.fill();
  ctx.fillStyle = st.fg;
  ctx.fillText(st.label, W - PAD - 34 - pillW + 20, y + 64);

  y += headerH + 26;

  // --- KPI Row (Beneficiary + Collected) ---
  const cardGap = 24;
  const halfW = (INNER_W - cardGap) / 2;

  // Beneficiary Card
  drawRoundedRect(ctx, PAD, y, halfW, kpiH, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#dfd9ce";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#666b68";
  ctx.font = font("600", 19);
  ctx.fillText("BÉNÉFICIAIRE DU TOUR", PAD + 28, y + 48);

  ctx.fillStyle = "#1b5e42";
  ctx.font = font("700", 34);
  ctx.fillText(fitText(ctx, summary.beneficiary?.name || "—", halfW - 56), PAD + 28, y + 102);

  ctx.fillStyle = "#666b68";
  ctx.font = font("500", 20);
  ctx.fillText(
    `Cotisation : ${formatMoney(tontine.contribution, tontine.currency)} / membre`,
    PAD + 28,
    y + 144
  );

  // Collected Card
  const rightX = PAD + halfW + cardGap;
  drawRoundedRect(ctx, rightX, y, halfW, kpiH, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#dfd9ce";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#666b68";
  ctx.font = font("600", 19);
  ctx.fillText("SOMME COLLECTÉE", rightX + 28, y + 48);

  ctx.fillStyle = "#1f2421";
  ctx.font = font("700", 32);
  ctx.fillText(
    fitText(ctx, formatMoney(summary.collectedCotisations, tontine.currency), halfW - 56),
    rightX + 28,
    y + 96
  );

  // Progress bar
  const barX = rightX + 28;
  const barY = y + 114;
  const barW = halfW - 56;
  const barH = 14;
  drawRoundedRect(ctx, barX, barY, barW, barH, 7);
  ctx.fillStyle = "#e7e4dc";
  ctx.fill();

  if (summary.progressPct > 0) {
    drawRoundedRect(ctx, barX, barY, Math.max(14, (barW * summary.progressPct) / 100), barH, 7);
    ctx.fillStyle = "#1b5e42";
    ctx.fill();
  }

  ctx.fillStyle = "#666b68";
  ctx.font = font("500", 18);
  const subTotal =
    tontine.penaltiesEnabled && summary.collectedPenalties > 0
      ? `Attendu : ${formatMoney(summary.expectedCotisations, tontine.currency)}  •  +${formatMoney(summary.collectedPenalties, tontine.currency)} pén.`
      : `Sur ${formatMoney(summary.expectedCotisations, tontine.currency)} attendus (${summary.progressPct}%)`;
  ctx.fillText(fitText(ctx, subTotal, halfW - 56), rightX + 28, y + 156);

  y += kpiH + 26;

  // --- Section 1: Ont payé ---
  drawRoundedRect(ctx, PAD, y, INNER_W, paidSectionH, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#dfd9ce";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#1b7a46";
  ctx.font = font("700", 24);
  ctx.fillText(`✓  Ont payé (${summary.paidList.length})`, PAD + 28, y + 44);

  let rowY = y + 66;
  if (summary.paidList.length === 0) {
    drawRoundedRect(ctx, PAD + 24, rowY, INNER_W - 48, ROW_H, 10);
    ctx.fillStyle = "#f7f6f2";
    ctx.fill();
    ctx.fillStyle = "#666b68";
    ctx.font = font("500", 21);
    ctx.fillText("Aucun paiement enregistré pour ce tour.", PAD + 44, rowY + 35);
  } else {
    summary.paidList.forEach((item) => {
      drawRoundedRect(ctx, PAD + 24, rowY, INNER_W - 48, ROW_H, 10);
      ctx.fillStyle = "#f0f9f4";
      ctx.fill();

      ctx.fillStyle = "#1b7a46";
      ctx.font = font("700", 22);
      ctx.fillText("●", PAD + 42, rowY + 35);

      ctx.fillStyle = "#1f2421";
      ctx.font = font("600", 22);
      const nameLabel = item.isComplete
        ? item.member.name
        : `${item.member.name} (partiel)`;
      ctx.fillText(fitText(ctx, nameLabel, INNER_W - 380), PAD + 74, rowY + 35);

      const amountLabel =
        item.penaltyPaid > 0
          ? `${formatMoney(item.contributionPaid, tontine.currency)}  (+${formatMoney(item.penaltyPaid, tontine.currency)} pén.)`
          : formatMoney(item.contributionPaid, tontine.currency);
      ctx.font = font("700", 22);
      ctx.fillStyle = "#1b7a46";
      const amtW = ctx.measureText(amountLabel).width;
      ctx.fillText(amountLabel, W - PAD - 44 - amtW, rowY + 35);

      rowY += ROW_H + ROW_GAP;
    });
  }

  y += paidSectionH + 26;

  // --- Section 2: Manquent ---
  drawRoundedRect(ctx, PAD, y, INNER_W, missingSectionH, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#dfd9ce";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = summary.missingList.length === 0 ? "#1b7a46" : "#b91c1c";
  ctx.font = font("700", 24);
  ctx.fillText(`⏳  Manquent (${summary.missingList.length})`, PAD + 28, y + 44);

  rowY = y + 66;
  if (summary.missingList.length === 0) {
    drawRoundedRect(ctx, PAD + 24, rowY, INNER_W - 48, ROW_H, 10);
    ctx.fillStyle = "#f0f9f4";
    ctx.fill();
    ctx.fillStyle = "#1b7a46";
    ctx.font = font("600", 21);
    ctx.fillText("Tout le monde est à jour pour ce tour !", PAD + 44, rowY + 35);
  } else {
    summary.missingList.forEach((item) => {
      drawRoundedRect(ctx, PAD + 24, rowY, INNER_W - 48, ROW_H, 10);
      ctx.fillStyle = "#fef2f2";
      ctx.fill();

      ctx.fillStyle = "#b91c1c";
      ctx.font = font("700", 22);
      ctx.fillText("●", PAD + 42, rowY + 35);

      ctx.fillStyle = "#1f2421";
      ctx.font = font("600", 22);
      ctx.fillText(fitText(ctx, item.member.name, INNER_W - 430), PAD + 74, rowY + 35);

      const dueParts = [];
      if (item.contributionRemaining > 0) {
        dueParts.push(formatMoney(item.contributionRemaining, tontine.currency));
      }
      if (item.penaltyRemaining > 0) {
        dueParts.push(`+${formatMoney(item.penaltyRemaining, tontine.currency)} pén.`);
      }
      const dueLabel = `Reste ${dueParts.join("  ")}`;
      ctx.font = font("700", 21);
      ctx.fillStyle = "#b91c1c";
      const dueW = ctx.measureText(dueLabel).width;
      ctx.fillText(dueLabel, W - PAD - 44 - dueW, rowY + 35);

      rowY += ROW_H + ROW_GAP;
    });
  }

  y += missingSectionH + 26;

  // --- Footer ---
  ctx.fillStyle = "#666b68";
  ctx.font = font("500", 19);
  const generatedStr = `Généré le ${new Date().toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short"
  })}`;
  ctx.fillText(generatedStr, PAD + 6, y + 36);

  const disclaimer = "Registre comptable local — aucune transaction financière";
  const discW = ctx.measureText(disclaimer).width;
  ctx.fillText(disclaimer, W - PAD - 6 - discW, y + 36);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  const dataUrl = canvas.toDataURL("image/png");
  const safeName = tontine.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-").replace(/(^-|-$)/g, "");
  const fileName = `tontine-${safeName || "tour"}-tour-${summary.roundIndex + 1}.png`;

  return { blob, dataUrl, fileName };
}
