export const STORAGE_KEY = "tontine_ledger_react_v1";
const LEGACY_STORAGE_KEY = "tontine_ledger_v1";

export function uid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function fisherYatesShuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    let rand;
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      rand = buf[0] / (0xffffffff + 1);
    } else {
      rand = Math.random();
    }
    const j = Math.floor(rand * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function formatMoney(amount, currency = "FCFA") {
  const formatted = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2
  }).format(amount);
  return `${formatted} ${currency}`;
}

export function formatDateTime(iso) {
  return new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

export function parseLocalDate(ymd) {
  if (!ymd || typeof ymd !== "string") return new Date();
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function formatYmd(ymd) {
  if (!ymd) return "—";
  return parseLocalDate(ymd).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

export function toYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getRoundDateYmd(startDateYmd, frequency, roundIndex) {
  const base = parseLocalDate(startDateYmd);
  const target = new Date(base.getTime());

  if (roundIndex === 0) return toYmd(target);

  if (frequency === "Hebdomadaire") {
    target.setDate(target.getDate() + 7 * roundIndex);
  } else if (frequency === "Bimensuelle") {
    target.setDate(target.getDate() + 14 * roundIndex);
  } else if (frequency === "Trimestrielle") {
    addMonthsClamped(target, 3 * roundIndex);
  } else {
    // Mensuelle par défaut
    addMonthsClamped(target, roundIndex);
  }

  return toYmd(target);
}

function addMonthsClamped(date, months) {
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const maxDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, maxDay));
}

export function isDatePast(ymd) {
  const todayYmd = toYmd(new Date());
  return Boolean(ymd && todayYmd > ymd);
}

export function getEntryCategory(entry) {
  if (entry.type === "payment") return "contribution";
  if (entry.type === "penalty_assessed") return "penalty_assessed";
  if (entry.type === "penalty_payment") return "penalty_payment";
  if (entry.type === "correction") return entry.targetType || "contribution";
  return "contribution";
}

export function getEntryTypeLabel(entry) {
  switch (entry.type) {
    case "payment":
      return "Paiement";
    case "penalty_assessed":
      return "Pénalité due";
    case "penalty_payment":
      return "Paiement pénalité";
    case "correction":
      return "Correction";
    default:
      return "Écriture";
  }
}

export function getMemberRoundBalance(tontine, roundIndex, memberId) {
  const entries = tontine.entries.filter(
    (e) => e.roundIndex === roundIndex && e.memberId === memberId
  );

  let contributionPaid = 0;
  let penaltyAssessed = 0;
  let penaltyPaid = 0;

  for (const e of entries) {
    const cat = getEntryCategory(e);
    if (cat === "contribution") {
      contributionPaid += e.amount;
    } else if (cat === "penalty_assessed") {
      penaltyAssessed += e.amount;
    } else if (cat === "penalty_payment") {
      penaltyPaid += e.amount;
    }
  }

  const contributionRemaining = Math.max(0, tontine.contribution - contributionPaid);
  const effectivePenaltyAssessed = Math.max(0, penaltyAssessed);
  const penaltyRemaining = Math.max(0, effectivePenaltyAssessed - penaltyPaid);

  return {
    contributionPaid,
    contributionRemaining,
    penaltyAssessed: effectivePenaltyAssessed,
    penaltyPaid,
    penaltyRemaining,
    totalPaid: contributionPaid + penaltyPaid,
    totalRemaining: contributionRemaining + penaltyRemaining
  };
}

export function getRoundSummary(tontine, roundIndex) {
  const beneficiary = tontine.members[roundIndex] || null;
  const roundDateYmd = getRoundDateYmd(tontine.startDate, tontine.frequency, roundIndex);
  const expectedCotisations = tontine.contribution * tontine.members.length;

  let collectedCotisations = 0;
  let assessedPenalties = 0;
  let collectedPenalties = 0;

  const paidList = [];
  const missingList = [];

  for (const member of tontine.members) {
    const bal = getMemberRoundBalance(tontine, roundIndex, member.id);
    collectedCotisations += bal.contributionPaid;
    assessedPenalties += bal.penaltyAssessed;
    collectedPenalties += bal.penaltyPaid;

    if (bal.totalPaid > 0) {
      paidList.push({
        member,
        ...bal,
        isComplete: bal.totalRemaining === 0
      });
    }

    if (bal.totalRemaining > 0) {
      missingList.push({
        member,
        ...bal
      });
    }
  }

  const totalCollected = collectedCotisations + collectedPenalties;
  const progressPct =
    expectedCotisations > 0
      ? Math.min(100, Math.round((collectedCotisations / expectedCotisations) * 100))
      : 0;

  let status = "pending";
  if (tontine.members.length > 0 && missingList.length === 0) {
    status = "complete";
  } else if (totalCollected > 0 || assessedPenalties > 0) {
    status = "partial";
  }

  const isOverdue = status !== "complete" && isDatePast(roundDateYmd);

  return {
    roundIndex,
    beneficiary,
    roundDateYmd,
    expectedCotisations,
    collectedCotisations,
    assessedPenalties,
    collectedPenalties,
    totalCollected,
    progressPct,
    paidList,
    missingList,
    status,
    isOverdue
  };
}

export function getGlobalTotals(tontine) {
  let totalCotisations = 0;
  let totalPenalties = 0;

  for (const entry of tontine.entries) {
    const cat = getEntryCategory(entry);
    if (cat === "contribution") {
      totalCotisations += entry.amount;
    } else if (cat === "penalty_payment") {
      totalPenalties += entry.amount;
    }
  }

  return {
    totalCotisations,
    totalPenalties,
    grandTotal: totalCotisations + totalPenalties
  };
}

export function loadPersistedState() {
  const defaultState = {
    tontines: [],
    activeTontineId: null,
    activeRoundIndex: 0
  };

  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.tontines)) {
      return {
        tontines: parsed.tontines.map(normalizeTontine),
        activeTontineId: parsed.activeTontineId || (parsed.tontines[0]?.id ?? null),
        activeRoundIndex: Number.isInteger(parsed.activeRoundIndex)
          ? parsed.activeRoundIndex
          : 0
      };
    }
  } catch {
    // Ignore invalid storage
  }
  return defaultState;
}

export function normalizeTontine(t) {
  return {
    id: t.id || uid(),
    name: t.name || "Tontine sans nom",
    contribution: Number(t.contribution) || 0,
    currency: t.currency || "FCFA",
    frequency: t.frequency || "Mensuelle",
    startDate: t.startDate || toYmd(new Date()),
    penaltiesEnabled: Boolean(t.penaltiesEnabled),
    defaultPenaltyAmount: Number(t.defaultPenaltyAmount) || 0,
    drawPerformed: Boolean(t.drawPerformed),
    drawTimestamp: t.drawTimestamp || null,
    members: Array.isArray(t.members) ? t.members : [],
    entries: Array.isArray(t.entries) ? t.entries : []
  };
}
