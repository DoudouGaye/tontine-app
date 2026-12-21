import React, { useEffect, useRef, useState } from "react";
import { fisherYatesShuffle, toYmd, uid } from "../utils/ledger.js";

export default function SetupView({ allowCancel, onCancel, onCreate }) {
  const [name, setName] = useState("");
  const [contribution, setContribution] = useState("");
  const [currency, setCurrency] = useState("FCFA");
  const [frequency, setFrequency] = useState("Mensuelle");
  const [startDate, setStartDate] = useState(() => toYmd(new Date()));

  const [penaltiesEnabled, setPenaltiesEnabled] = useState(false);
  const [defaultPenaltyAmount, setDefaultPenaltyAmount] = useState("1000");

  const [memberInput, setMemberInput] = useState("");
  const [members, setMembers] = useState([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawDone, setDrawDone] = useState(false);
  const [drawTimestamp, setDrawTimestamp] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const drawIntervalRef = useRef(null);

  useEffect(() => {
    return () => {
      if (drawIntervalRef.current) clearInterval(drawIntervalRef.current);
    };
  }, []);

  function handleAddMember() {
    const trimmed = memberInput.trim();
    if (!trimmed) return;
    setMembers((prev) => [...prev, { id: uid(), name: trimmed }]);
    setMemberInput("");
    setDrawDone(false);
    setDrawTimestamp(null);
    setErrorMsg("");
  }

  function handleMemberKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddMember();
    }
  }

  function moveMember(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= members.length) return;
    setMembers((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setDrawDone(false);
    setDrawTimestamp(null);
  }

  function removeMember(index) {
    setMembers((prev) => prev.filter((_, i) => i !== index));
    setDrawDone(false);
    setDrawTimestamp(null);
  }

  function handleRandomDraw() {
    if (members.length < 2 || isDrawing) return;
    setErrorMsg("");
    setIsDrawing(true);
    setDrawDone(false);

    let ticks = 0;
    const totalTicks = 8;
    drawIntervalRef.current = setInterval(() => {
      ticks += 1;
      setMembers((prev) => fisherYatesShuffle(prev));
      if (ticks >= totalTicks) {
        clearInterval(drawIntervalRef.current);
        drawIntervalRef.current = null;
        setMembers((prev) => fisherYatesShuffle(prev));
        setIsDrawing(false);
        setDrawDone(true);
        setDrawTimestamp(new Date().toISOString());
      }
    }, 75);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (isDrawing) return;

    const cleanName = name.trim();
    const amountNum = Number(contribution);
    if (!cleanName) {
      setErrorMsg("Veuillez saisir un nom pour la tontine.");
      return;
    }
    if (!amountNum || amountNum <= 0) {
      setErrorMsg("Le montant de la cotisation doit être supérieur à zéro.");
      return;
    }
    if (members.length < 2) {
      setErrorMsg("Veuillez ajouter au moins 2 membres pour créer une tontine.");
      return;
    }

    const penaltyNum = penaltiesEnabled ? Math.max(0, Number(defaultPenaltyAmount) || 0) : 0;

    onCreate({
      id: uid(),
      name: cleanName,
      contribution: amountNum,
      currency: currency.trim() || "FCFA",
      frequency,
      startDate,
      penaltiesEnabled,
      defaultPenaltyAmount: penaltyNum,
      drawPerformed: drawDone,
      drawTimestamp,
      members,
      entries: []
    });
  }

  return (
    <section className="card setup-card">
      <h2>Configurer une nouvelle tontine</h2>
      <form onSubmit={handleSubmit} className="setup-form">
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="setup-name">Nom de la tontine</label>
            <input
              id="setup-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Tontine des Amis 2026"
            />
          </div>

          <div className="form-group">
            <label htmlFor="setup-amount">Montant de la cotisation</label>
            <div className="input-with-unit">
              <input
                id="setup-amount"
                type="number"
                min="1"
                step="any"
                required
                value={contribution}
                onChange={(e) => setContribution(e.target.value)}
                placeholder="10000"
              />
              <input
                id="setup-currency"
                type="text"
                maxLength="8"
                required
                aria-label="Devise"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="setup-frequency">Fréquence des tours</label>
            <select
              id="setup-frequency"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
            >
              <option value="Hebdomadaire">Hebdomadaire</option>
              <option value="Bimensuelle">Bimensuelle (toutes les 2 semaines)</option>
              <option value="Mensuelle">Mensuelle</option>
              <option value="Trimestrielle">Trimestrielle</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="setup-start-date">Date du premier tour</label>
            <input
              id="setup-start-date"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
        </div>

        {/* Pénalités de retard facultatives */}
        <div className="penalty-config-box">
          <label className="checkbox-label" htmlFor="setup-penalties-enabled">
            <input
              id="setup-penalties-enabled"
              name="penaltiesEnabled"
              type="checkbox"
              checked={penaltiesEnabled}
              onChange={(e) => setPenaltiesEnabled(e.target.checked)}
            />
            <span>Activer les pénalités de retard (facultatif)</span>
          </label>
          <p className="hint">
            Permet d'enregistrer des pénalités en cas de paiement tardif dans le registre.
          </p>

          {penaltiesEnabled && (
            <div className="penalty-amount-row">
              <label htmlFor="setup-penalty-amount">
                Montant de pénalité proposé par défaut ({currency.trim() || "FCFA"})
              </label>
              <input
                id="setup-penalty-amount"
                type="number"
                min="0"
                step="any"
                value={defaultPenaltyAmount}
                onChange={(e) => setDefaultPenaltyAmount(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* Membres & Tirage au sort */}
        <div className="members-setup">
          <div className="members-setup-header">
            <div>
              <h3>Membres &amp; Ordre des tours</h3>
              <p className="hint">
                Ajoutez les membres puis utilisez les flèches ou le tirage au sort pour fixer l'ordre des bénéficiaires.
              </p>
            </div>
            <button
              type="button"
              className={`btn btn-secondary ${isDrawing ? "is-drawing" : ""}`}
              disabled={members.length < 2 || isDrawing}
              onClick={handleRandomDraw}
            >
              🎲 {isDrawing ? "Tirage en cours..." : "Tirer au sort l'ordre"}
            </button>
          </div>

          <div className="add-member-row">
            <input
              id="setup-new-member"
              name="newMember"
              aria-label="Nom du nouveau membre"
              type="text"
              value={memberInput}
              onChange={(e) => setMemberInput(e.target.value)}
              onKeyDown={handleMemberKeyDown}
              placeholder="Nom du membre (ex: Awa Diop)"
            />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleAddMember}
            >
              Ajouter
            </button>
          </div>

          {drawDone && (
            <div className="draw-banner">
              🎲 Tirage au sort effectué ! L'ordre des tours ci-dessous a été déterminé aléatoirement.
            </div>
          )}

          {members.length === 0 ? (
            <p className="hint">Aucun membre ajouté pour le moment (minimum 2).</p>
          ) : (
            <ul className={`members-order-list ${isDrawing ? "shuffling" : ""}`}>
              {members.map((m, idx) => (
                <li key={m.id} className="member-order-item">
                  <span>
                    <strong>Tour {idx + 1}</strong> — {m.name}
                  </span>
                  <div className="member-order-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={idx === 0 || isDrawing}
                      onClick={() => moveMember(idx, -1)}
                      title="Monter"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={idx === members.length - 1 || isDrawing}
                      onClick={() => moveMember(idx, 1)}
                      title="Descendre"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={isDrawing}
                      onClick={() => removeMember(idx)}
                      title="Retirer"
                    >
                      ✕
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {errorMsg && <p className="error-banner">{errorMsg}</p>}

        <div className="form-actions">
          {allowCancel && (
            <button type="button" className="btn btn-outline" onClick={onCancel}>
              Annuler
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={isDrawing}>
            Créer le registre
          </button>
        </div>
      </form>
    </section>
  );
}
