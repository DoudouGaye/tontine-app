import React, { useEffect, useState } from "react";
import {
  generateRoundShareImage,
  generateRoundTextSummary
} from "../utils/shareImage.js";

export default function ShareImageModal({ isOpen, tontine, summary, onClose }) {
  const [imageResult, setImageResult] = useState(null);
  const [statusFeedback, setStatusFeedback] = useState("");
  const [canWebShareFile, setCanWebShareFile] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isOpen || !tontine || !summary) {
      setImageResult(null);
      setStatusFeedback("");
      return undefined;
    }

    generateRoundShareImage(tontine, summary).then((res) => {
      if (!active) return;
      setImageResult(res);

      if (typeof navigator !== "undefined" && navigator.canShare && res.blob) {
        try {
          const testFile = new File([res.blob], res.fileName, { type: "image/png" });
          setCanWebShareFile(navigator.canShare({ files: [testFile] }));
        } catch {
          setCanWebShareFile(false);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [isOpen, tontine, summary]);

  if (!isOpen || !tontine || !summary) return null;

  async function handleCopyImage() {
    if (!imageResult?.blob) return;
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": imageResult.blob })
        ]);
        setStatusFeedback("Image copiée dans le presse-papiers !");
      } else {
        setStatusFeedback("Copie directe non supportée par ce navigateur — utilisez Télécharger PNG.");
      }
    } catch {
      setStatusFeedback("Impossible de copier l'image ici — utilisez Télécharger PNG.");
    }
  }

  async function handleCopyText() {
    try {
      const text = generateRoundTextSummary(tontine, summary);
      await navigator.clipboard.writeText(text);
      setStatusFeedback("Résumé texte copié !");
    } catch {
      setStatusFeedback("Impossible de copier le texte.");
    }
  }

  async function handleNativeShare() {
    if (!imageResult?.blob || !navigator.share) return;
    try {
      const file = new File([imageResult.blob], imageResult.fileName, { type: "image/png" });
      await navigator.share({
        title: `${tontine.name} — Tour ${summary.roundIndex + 1}`,
        files: [file]
      });
    } catch {
      // L'utilisateur a annulé le partage
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card modal-card-wide">
        <div className="modal-form">
          <div className="share-modal-header">
            <h3>Résumé du Tour {summary.roundIndex + 1} en image</h3>
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              Fermer
            </button>
          </div>
          <p className="hint" style={{ marginBottom: "0.9rem" }}>
            Téléchargez ou copiez cette image pour la partager directement dans votre groupe (WhatsApp, Telegram, etc.).
          </p>

          <div className="share-preview-box">
            {imageResult ? (
              <img
                src={imageResult.dataUrl}
                alt={`Résumé du tour ${summary.roundIndex + 1}`}
                className="share-preview-img"
              />
            ) : (
              <p className="hint">Génération de l'image en cours...</p>
            )}
          </div>

          {statusFeedback && <p className="feedback-banner">{statusFeedback}</p>}

          <div className="share-actions">
            {imageResult && (
              <a
                href={imageResult.dataUrl}
                download={imageResult.fileName}
                className="btn btn-primary"
              >
                ⬇ Télécharger PNG
              </a>
            )}
            <button type="button" className="btn btn-secondary" onClick={handleCopyImage}>
              📋 Copier l'image
            </button>
            <button type="button" className="btn btn-outline" onClick={handleCopyText}>
              📝 Copier en texte
            </button>
            {canWebShareFile && (
              <button type="button" className="btn btn-secondary" onClick={handleNativeShare}>
                📤 Partager
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
