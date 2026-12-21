import React, { useEffect, useState } from "react";
import { formatDateTime, formatMoney, getEntryTypeLabel } from "../utils/ledger.js";

export default function CorrectionModal({
  isOpen,
  tontine,
  entry,
  memberName,
  onClose,
  onSubmit
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen || !entry) return;
    setAmount(String(-entry.amount));
    setReason("");
    setErrorMsg("");
  }, [isOpen, entry]);

  if (!isOpen || !tontine || !entry) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const num = Number(amount);
    const trimmedReason = reason.trim();

    if (!num || num === 0) {
      setErrorMsg("Le montant de correction ne peut pas être zéro.");
      return;
    }
    if (!trimmedReason) {
      setErrorMsg("Un motif est obligatoire pour enregistrer une correction.");
      return;
    }

    onSubmit({
      refEntry: entry,
      amount: num,
      reason: trimmedReason
    });
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <form onSubmit={handleSubmit} className="modal-form">
          <h3>Corriger une écriture</h3>
          <p className="correction-ref">
            <strong>{getEntryTypeLabel(entry)}</strong> du {formatDateTime(entry.createdAt)} —{" "}
            {memberName} ({entry.amount > 0 ? "+" : ""}
            {formatMoney(entry.amount, tontine.currency)})
          </p>

          <div className="form-group">
            <label htmlFor="corr-amount">Montant de correction (positif ou négatif)</label>
            <input
              id="corr-amount"
              type="number"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <small className="hint">
              Nombre négatif pour annuler/réduire, positif pour compléter. La ligne d'origine reste intacte.
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="corr-reason">Motif de la correction (obligatoire)</label>
            <input
              id="corr-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Erreur de saisie, doublon, remise..."
            />
          </div>

          {errorMsg && <p className="error-banner">{errorMsg}</p>}

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary">
              Ajouter la correction
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
