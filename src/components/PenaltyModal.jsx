import React, { useEffect, useState } from "react";

export default function PenaltyModal({
  isOpen,
  tontine,
  roundIndex,
  preselectedMemberId,
  onClose,
  onSubmit
}) {
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("Retard de paiement");
  const [markPaidNow, setMarkPaidNow] = useState(false);

  useEffect(() => {
    if (!isOpen || !tontine) return;
    setMemberId(preselectedMemberId || tontine.members[0]?.id || "");
    setAmount(String(tontine.defaultPenaltyAmount || 500));
    setReason("Retard de paiement");
    setMarkPaidNow(false);
  }, [isOpen, tontine, preselectedMemberId]);

  if (!isOpen || !tontine) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) return;

    onSubmit({
      memberId,
      amount: numAmount,
      reason: reason.trim() || "Pénalité de retard",
      markPaidNow
    });
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <form onSubmit={handleSubmit} className="modal-form">
          <h3>Appliquer une pénalité de retard (Tour {roundIndex + 1})</h3>

          <div className="form-group">
            <label htmlFor="pen-member">Membre concerné</label>
            <select
              id="pen-member"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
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
            <label htmlFor="pen-amount">Montant de la pénalité ({tontine.currency})</label>
            <input
              id="pen-amount"
              type="number"
              min="1"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="pen-reason">Motif</label>
            <input
              id="pen-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Retard après date limite"
            />
          </div>

          <div className="penalty-inline-box">
            <label className="checkbox-label" htmlFor="pen-mark-paid">
              <input
                id="pen-mark-paid"
                name="markPaidNow"
                type="checkbox"
                checked={markPaidNow}
                onChange={(e) => setMarkPaidNow(e.target.checked)}
              />
              <span>Pénalité déjà payée sur-le-champ</span>
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary">
              Enregistrer la pénalité
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
