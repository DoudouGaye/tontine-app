import React, { useEffect, useState } from "react";
import LedgerView from "./components/LedgerView.jsx";
import SetupView from "./components/SetupView.jsx";
import {
  STORAGE_KEY,
  loadPersistedState,
  normalizeTontine
} from "./utils/ledger.js";

export default function App() {
  const [state, setState] = useState(() => loadPersistedState());
  const [showSetup, setShowSetup] = useState(() => loadPersistedState().tontines.length === 0);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const activeTontine =
    state.tontines.find((t) => t.id === state.activeTontineId) ||
    state.tontines[0] ||
    null;

  function handleCreateTontine(newTontine) {
    setState((prev) => ({
      tontines: [...prev.tontines, newTontine],
      activeTontineId: newTontine.id,
      activeRoundIndex: 0
    }));
    setShowSetup(false);
  }

  function handleSelectTontine(id) {
    setState((prev) => ({
      ...prev,
      activeTontineId: id,
      activeRoundIndex: 0
    }));
    setShowSetup(false);
  }

  function handleSelectRound(roundIndex) {
    setState((prev) => ({
      ...prev,
      activeRoundIndex: roundIndex
    }));
  }

  function handleAppendEntries(newEntries) {
    if (!activeTontine) return;
    setState((prev) => ({
      ...prev,
      tontines: prev.tontines.map((t) =>
        t.id === activeTontine.id
          ? { ...t, entries: [...t.entries, ...newEntries] }
          : t
      )
    }));
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `registre-tontine-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && Array.isArray(parsed.tontines)) {
          const normalized = parsed.tontines.map(normalizeTontine);
          setState({
            tontines: normalized,
            activeTontineId: parsed.activeTontineId || (normalized[0]?.id ?? null),
            activeRoundIndex: Number.isInteger(parsed.activeRoundIndex)
              ? parsed.activeRoundIndex
              : 0
          });
          setShowSetup(normalized.length === 0);
        } else {
          alert("Fichier JSON invalide.");
        }
      } catch {
        alert("Impossible de lire ce fichier JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <>
      <header className="app-header">
        <div className="header-brand">
          <div className="brand-icon" aria-hidden="true">
            📒
          </div>
          <div>
            <h1>Registre de Tontine</h1>
            <p className="disclaimer">
              Registre comptable local uniquement — aucune transaction financière n'est effectuée.
            </p>
          </div>
        </div>

        <div className="header-actions">
          {state.tontines.length > 0 && (
            <select
              id="tontine-selector"
              name="tontineSelector"
              className="select-input"
              aria-label="Sélectionner une tontine"
              value={activeTontine?.id || ""}
              onChange={(e) => handleSelectTontine(e.target.value)}
            >
              {state.tontines.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowSetup(true)}
          >
            + Nouvelle tontine
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleExportJson}
            title="Exporter les données en JSON"
          >
            Exporter
          </button>
          <label className="btn btn-outline file-label" title="Importer un fichier JSON">
            Importer
            <input
              id="import-json-input"
              name="importJson"
              type="file"
              accept=".json"
              hidden
              onChange={handleImportJson}
            />
          </label>
        </div>
      </header>

      <main className="container">
        {showSetup || !activeTontine ? (
          <SetupView
            allowCancel={state.tontines.length > 0}
            onCancel={() => setShowSetup(false)}
            onCreate={handleCreateTontine}
          />
        ) : (
          <LedgerView
            tontine={activeTontine}
            activeRoundIndex={state.activeRoundIndex}
            onSelectRound={handleSelectRound}
            onAppendEntries={handleAppendEntries}
          />
        )}
      </main>
    </>
  );
}
