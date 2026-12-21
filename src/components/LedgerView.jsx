import React, { useMemo, useState } from "react";
import {
  formatDateTime,
  formatMoney,
  formatYmd,
  getEntryCategory,
  getEntryTypeLabel,
  getGlobalTotals,
  getRoundDateYmd,
  getRoundSummary,
  uid
} from "../utils/ledger.js";
import CorrectionModal from "./CorrectionModal.jsx";
import PaymentModal from "./PaymentModal.jsx";
import PenaltyModal from "./PenaltyModal.jsx";
import ShareImageModal from "./ShareImageModal.jsx";

export default function LedgerView({
  tontine,
  activeRoundIndex,
  onSelectRound,
  onAppendEntries
}) {
  const [paymentModal, setPaymentModal] = useState({ open: false, memberId: null });
  const [penaltyModal, setPenaltyModal] = useState({ open: false, memberId: null });
  const [correctionEntry, setCorrectionEntry] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);

  const safeRoundIndex = Math.min(
    Math.max(0, activeRoundIndex),
    Math.max(0, tontine.members.length - 1)
  );

  const globalTotals = useMemo(() => getGlobalTotals(tontine), [tontine]);

  const roundSummaries = useMemo(
    () => tontine.members.map((_, idx) => getRoundSummary(tontine, idx)),
    [tontine]
  );

  const summary = roundSummaries[safeRoundIndex] || getRoundSummary(tontine, 0);

  const roundEntries = useMemo(() => {
    return tontine.entries
      .filter((e) => e.roundIndex === safeRoundIndex)
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [tontine.entries, safeRoundIndex]);

  function getMemberName(memberId) {
    return tontine.members.find((m) => m.id === memberId)?.name || "Inconnu";
  }

  function handleRecordPayment({
    memberId,
    amount,
    note,
    includePenalty,
    penaltyAmount,
    hasExistingPenaltyDue
  }) {
    const now = new Date().toISOString();
    const newEntries = [];

    if (amount > 0) {
      newEntries.push({
        id: uid(),
        roundIndex: safeRoundIndex,
        memberId,
        type: "payment",
        targetType: "contribution",
        amount,
        reason: note || "Cotisation",
        refEntryId: null,
        createdAt: now
      });
    }

    if (includePenalty && penaltyAmount > 0) {
      if (!hasExistingPenaltyDue) {
        newEntries.push({
          id: uid(),
          roundIndex: safeRoundIndex,
          memberId,
          type: "penalty_assessed",
          targetType: "penalty_assessed",
          amount: penaltyAmount,
          reason: note ? `Pénalité de retard (${note})` : "Pénalité de retard",
          refEntryId: null,
          createdAt: now
        });
      }
      newEntries.push({
        id: uid(),
        roundIndex: safeRoundIndex,
        memberId,
        type: "penalty_payment",
        targetType: "penalty_payment",
        amount: penaltyAmount,
        reason: note ? `Paiement pénalité (${note})` : "Paiement pénalité de retard",
        refEntryId: null,
        createdAt: now
      });
    }

    if (newEntries.length > 0) {
      onAppendEntries(newEntries);
    }
    setPaymentModal({ open: false, memberId: null });
  }

  function handleRecordPenalty({ memberId, amount, reason, markPaidNow }) {
    const now = new Date().toISOString();
    const newEntries = [
      {
        id: uid(),
        roundIndex: safeRoundIndex,
        memberId,
        type: "penalty_assessed",
        targetType: "penalty_assessed",
        amount,
        reason,
        refEntryId: null,
        createdAt: now
      }
    ];

    if (markPaidNow) {
      newEntries.push({
        id: uid(),
        roundIndex: safeRoundIndex,
        memberId,
        type: "penalty_payment",
        targetType: "penalty_payment",
        amount,
        reason: `Paiement pénalité — ${reason}`,
        refEntryId: null,
        createdAt: now
      });
    }

    onAppendEntries(newEntries);
    setPenaltyModal({ open: false, memberId: null });
  }

  function handleRecordCorrection({ refEntry, amount, reason }) {
    onAppendEntries([
      {
        id: uid(),
        roundIndex: refEntry.roundIndex,
        memberId: refEntry.memberId,
        type: "correction",
        targetType: getEntryCategory(refEntry),
        amount,
        reason,
        refEntryId: refEntry.id,
        createdAt: new Date().toISOString()
      }
    ]);
    setCorrectionEntry(null);
  }

  function getTypeBadgeClass(type) {
    if (type === "payment") return "type-badge type-payment";
    if (type === "penalty_assessed") return "type-badge type-penalty-due";
    if (type === "penalty_payment") return "type-badge type-penalty-paid";
    return "type-badge type-correction";
  }

  return (
    <section>
      {/* Bannière Tontine */}
      <div className="tontine-banner card">
        <div>
          <h2>{tontine.name}</h2>
          <p className="meta-text">
            Fréquence : {tontine.frequency} • {tontine.members.length} membres • Début :{" "}
            {formatYmd(tontine.startDate)}
          </p>
          <div className="meta-badges">
            {tontine.drawPerformed && (
              <span className="pill-info">🎲 Ordre tiré au sort</span>
            )}
            {tontine.penaltiesEnabled && (
              <span className="pill-warning">
                ⚠️ Pénalités actives ({formatMoney(tontine.defaultPenaltyAmount, tontine.currency)} par défaut)
              </span>
            )}
          </div>
        </div>

        <div className="banner-stats">
          <div className="stat-box">
            <span className="stat-label">Cotisation / tour</span>
            <strong className="stat-value">
              {formatMoney(tontine.contribution, tontine.currency)}
            </strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Total collecté (global)</span>
            <strong className="stat-value">
              {formatMoney(globalTotals.grandTotal, tontine.currency)}
            </strong>
            {tontine.penaltiesEnabled && globalTotals.totalPenalties > 0 && (
              <span className="hint">
                dont {formatMoney(globalTotals.totalPenalties, tontine.currency)} de pénalités
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Navigation des tours */}
      <div className="rounds-nav card">
        <div className="rounds-header">
          <h3>Tours</h3>
          <span className="hint">Cliquez sur un tour pour consulter ses comptes</span>
        </div>
        <div className="rounds-tabs" role="tablist">
          {tontine.members.map((beneficiary, idx) => {
            const rs = roundSummaries[idx];
            const dateStr = formatYmd(getRoundDateYmd(tontine.startDate, tontine.frequency, idx));
            return (
              <button
                key={beneficiary.id}
                type="button"
                role="tab"
                aria-selected={idx === safeRoundIndex}
                className={`round-tab ${idx === safeRoundIndex ? "active" : ""} ${rs.status}`}
                onClick={() => onSelectRound(idx)}
              >
                <span className="dot" />
                <span>
                  Tour {idx + 1} ({beneficiary.name})
                </span>
                <small className="tab-date">{dateStr}</small>
              </button>
            );
          })}
        </div>
      </div>

      {/* Détail du tour sélectionné */}
      <div className="round-detail-grid">
        <div className="card round-summary-card">
          <div className="round-summary-header">
            <div>
              <div className="badge-row">
                <span className={`badge badge-${summary.status}`}>
                  {summary.status === "complete"
                    ? "Complet"
                    : summary.status === "partial"
                    ? "En cours"
                    : "En attente"}
                </span>
                {summary.isOverdue && (
                  <span className="badge badge-overdue">Échéance dépassée</span>
                )}
              </div>
              <h3>
                Tour {safeRoundIndex + 1} sur {tontine.members.length}
              </h3>
              <p className="hint">Date prévue : {formatYmd(summary.roundDateYmd)}</p>
            </div>

            <div className="beneficiary-box">
              <span className="stat-label">Bénéficiaire du tour</span>
              <strong className="beneficiary-name">
                {summary.beneficiary ? summary.beneficiary.name : "—"}
              </strong>
            </div>
          </div>

          <div className="round-toolbar">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setPaymentModal({ open: true, memberId: null })}
            >
              + Enregistrer un paiement
            </button>
            {tontine.penaltiesEnabled && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPenaltyModal({ open: true, memberId: null })}
              >
                ⚠️ Appliquer une pénalité
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setShareOpen(true)}
            >
              🖼️ Résumé en image (partager)
            </button>
          </div>

          <div className="progress-section">
            <div className="progress-labels">
              <span>
                Cotisations collectées :{" "}
                <strong>{formatMoney(summary.collectedCotisations, tontine.currency)}</strong>
              </span>
              <span>
                Attendu :{" "}
                <strong>{formatMoney(summary.expectedCotisations, tontine.currency)}</strong> (
                {summary.progressPct}%)
              </span>
            </div>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${summary.progressPct}%` }}
              />
            </div>
            {tontine.penaltiesEnabled &&
              (summary.assessedPenalties > 0 || summary.collectedPenalties > 0) && (
                <p className="penalty-summary-line">
                  Pénalités de retard sur ce tour :{" "}
                  <strong>{formatMoney(summary.collectedPenalties, tontine.currency)}</strong>{" "}
                  collectées sur{" "}
                  <strong>{formatMoney(summary.assessedPenalties, tontine.currency)}</strong>{" "}
                  appliquées • Total global du tour :{" "}
                  <strong>{formatMoney(summary.totalCollected, tontine.currency)}</strong>
                </p>
              )}
          </div>

          <div className="payment-columns">
            <div className="payment-col">
              <h4 className="col-title col-paid">
                Ont payé ({summary.paidList.length})
              </h4>
              <ul className="status-list">
                {summary.paidList.length === 0 ? (
                  <li className="hint">Aucun paiement enregistré pour ce tour.</li>
                ) : (
                  summary.paidList.map((item) => (
                    <li key={item.member.id} className="status-item">
                      <span>
                        {item.member.name} {item.isComplete ? "✓" : "(partiel)"}
                        {item.penaltyPaid > 0 && (
                          <small className="penalty-tag">
                            +{formatMoney(item.penaltyPaid, tontine.currency)} pén.
                          </small>
                        )}
                      </span>
                      <span className="amount">
                        {formatMoney(item.contributionPaid, tontine.currency)}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="payment-col">
              <h4 className="col-title col-missing">
                Manquent ({summary.missingList.length})
              </h4>
              <ul className="status-list">
                {summary.missingList.length === 0 ? (
                  <li className="hint">Tout le monde est à jour pour ce tour !</li>
                ) : (
                  summary.missingList.map((item) => (
                    <li key={item.member.id} className="status-item">
                      <div>
                        <div>{item.member.name}</div>
                        <small className="missing-detail">
                          {item.contributionRemaining > 0 &&
                            `Reste ${formatMoney(item.contributionRemaining, tontine.currency)}`}
                          {item.contributionRemaining > 0 && item.penaltyRemaining > 0 && " • "}
                          {item.penaltyRemaining > 0 &&
                            `Pénalité due : ${formatMoney(item.penaltyRemaining, tontine.currency)}`}
                        </small>
                      </div>
                      <div className="missing-actions">
                        {tontine.penaltiesEnabled && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            title="Appliquer une pénalité de retard"
                            onClick={() =>
                              setPenaltyModal({ open: true, memberId: item.member.id })
                            }
                          >
                            Pénalité
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setPaymentModal({ open: true, memberId: item.member.id })
                          }
                        >
                          Payer
                        </button>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        </div>

        {/* Journal comptable immuable */}
        <div className="card journal-card">
          <div className="journal-header">
            <div>
              <h3>Journal des écritures du tour</h3>
              <p className="hint">
                Les écritures sont immuables : aucune suppression possible. Toute erreur se corrige par une nouvelle ligne avec motif.
              </p>
            </div>
          </div>

          <div className="table-wrapper">
            <table className="journal-table">
              <thead>
                <tr>
                  <th>Date &amp; Heure</th>
                  <th>Membre</th>
                  <th>Type</th>
                  <th className="num">Montant</th>
                  <th>Motif / Note</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {roundEntries.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="hint" style={{ textAlign: "center", padding: "1.5rem" }}>
                      Aucune écriture enregistrée pour ce tour.
                    </td>
                  </tr>
                ) : (
                  roundEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatDateTime(entry.createdAt)}</td>
                      <td>{getMemberName(entry.memberId)}</td>
                      <td>
                        <span className={getTypeBadgeClass(entry.type)}>
                          {getEntryTypeLabel(entry)}
                        </span>
                      </td>
                      <td className={`num ${entry.amount < 0 ? "amount-neg" : "amount-pos"}`}>
                        {entry.amount > 0 ? "+" : ""}
                        {formatMoney(entry.amount, tontine.currency)}
                      </td>
                      <td>{entry.reason || "—"}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setCorrectionEntry(entry)}
                        >
                          Corriger
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <PaymentModal
        isOpen={paymentModal.open}
        tontine={tontine}
        roundIndex={safeRoundIndex}
        preselectedMemberId={paymentModal.memberId}
        onClose={() => setPaymentModal({ open: false, memberId: null })}
        onSubmit={handleRecordPayment}
      />

      <PenaltyModal
        isOpen={penaltyModal.open}
        tontine={tontine}
        roundIndex={safeRoundIndex}
        preselectedMemberId={penaltyModal.memberId}
        onClose={() => setPenaltyModal({ open: false, memberId: null })}
        onSubmit={handleRecordPenalty}
      />

      <CorrectionModal
        isOpen={Boolean(correctionEntry)}
        tontine={tontine}
        entry={correctionEntry}
        memberName={correctionEntry ? getMemberName(correctionEntry.memberId) : ""}
        onClose={() => setCorrectionEntry(null)}
        onSubmit={handleRecordCorrection}
      />

      <ShareImageModal
        isOpen={shareOpen}
        tontine={tontine}
        summary={summary}
        onClose={() => setShareOpen(false)}
      />
    </section>
  );
}
