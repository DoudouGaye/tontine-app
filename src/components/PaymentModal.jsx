import React, { useEffect, useState } from "react";
import { formatMoney, getMemberRoundBalance } from "../utils/ledger.js";

export default function PaymentModal({
  isOpen,
  tontine,
  roundIndex,
  preselectedMemberId,
  onClose,
  onSubmit
}) {
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [includePenalty, setIncludePenalty] = useState(false);
  const [penaltyAmount, setPenaltyAmount] = useState("");

  useEffect(() => {
    if (!isOpen || !tontine) return;
    const initialMember = preselectedMemberId || tontine.members[0]?.id || "";
    setMemberId(initialMember);
    setNote("");
    syncSuggestedAmounts(initialMember);
  }, [isOpen, tontine, roundIndex, preselectedMemberId]);

  function syncSuggestedAmounts(mId) {
    if (!tontine || !mId) return;
    const bal = getMemberRoundBalance(tontine, roundIndex, mId);
    const suggested = bal.contributionRemaining > 0 ? bal.contributionRemaining : tontine.contribution;
    setAmount(String(suggested));

    if (tontine.penaltiesEnabled) {
      if (bal.penaltyRemaining > 0) {
        setIncludePenalty(true);
        setPenaltyAmount(String(bal.penaltyRemaining));
      } else {
        setIncludePenalty(false);
        setPenaltyAmount(String(tontine.defaultPenaltyAmount || 0));
      }
    } else {
      setIncludePenalty(false);
      setPenaltyAmount("0");
    }
  }

  function handleMemberChange(newId) {
    setMemberId(newId);
    syncSuggestedAmounts(newId);
  }

  if (!isOpen || !tontine) return null;

  const bal = memberId ? getMemberRoundBalance(tontine, roundIndex, memberId) : null;

  function handleFormSubmit(e) {
    e.preventDefault();
    const numAmount = Number(amount);
    const numPenalty = includePenalty ? Math.max(0, Number(penaltyAmount) || 0) : 0;

    if ((!numAmount || numAmount <= 0) && (!includePenalty || numPenalty <= 0)) return;

    onSubmit({
      memberId,
      amount: numAmount > 0 ? numAmount : 0,
      note: note.trim(),
      includePenalty: includePenalty && numPenalty > 0,
      penaltyAmount: numPenalty,
      hasExistingPenaltyDue: Boolean(bal && bal.penaltyRemaining > 0)
    });
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <form onSubmit={handleFormSubmit} className="modal-form">
          <h3>Enregistrer un paiement (Tour {roundIndex + 1})</h3>

          <div className="form-group">
            <label htmlFor="pay-member">Membre</label>
            <select
              id="pay-member"
              value={memberId}
              onChange={(e) => handleMemberChange(e.target.value)}
              required
            >
              {tontine.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="pay-amount">
              Cotisation reçue ({tontine.currency})
            </label>
            <input
              id="pay-amount"
              type="number"
              min="0"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required={!includePenalty}
            />
          </div>

          {tontine.penaltiesEnabled && (
            <div className="penalty-inline-box">
              <label className="checkbox-label" htmlFor="pay-include-penalty">
                <input
                  id="pay-include-penalty"
                  name="includePenalty"
                  type="checkbox"
                  checked={includePenalty}
                  onChange={(e) => setIncludePenalty(e.target.checked)}
                />
                <span>
                  {bal && bal.penaltyRemaining > 0
                    ? `Régler la pénalité due (${formatMoney(bal.penaltyRemaining, tontine.currency)})`
                    : "Paiement en retard : inclure une pénalité"}
                </span>
              </label>

              {includePenalty && (
                <div className="form-group" style={{ marginTop: "0.6rem", marginBottom: 0 }}>
                  <label htmlFor="pay-penalty-amount">
                    Montant de la pénalité ({tontine.currency})
                  </label>
                  <input
                    id="pay-penalty-amount"
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={penaltyAmount}
                    onChange={(e) => setPenaltyAmount(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="pay-note">Note (optionnel)</label>
            <input
              id="pay-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex: Espèces, Mobile Money, virement..."
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary">
              Enregistrer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
