import { useEffect, useRef } from "react";
import { imageFor, pad2, stageName, type Card } from "../data";

type Props = {
  card: Card;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
};

export function Lightbox({ card, onClose, onPrev, onNext }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext]);

  return (
    <div
      className="lb-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${card.title} — ${card.definition}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="lb-shell" data-card-id={card.id}>
        <div className="lb-bar">
          <div className="lb-actions">
            <button type="button" className="icon-btn" onClick={onPrev} aria-label="Previous card">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14.5 5.5 8 12l6.5 6.5" />
              </svg>
            </button>
            <button type="button" className="icon-btn" onClick={onNext} aria-label="Next card">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9.5 5.5 16 12l-6.5 6.5" />
              </svg>
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close" ref={closeRef}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>

        <div className="lb-panel">
          <div className="lb-photo">
            <img src={imageFor(card)} alt={`${card.title} — ${card.definition}`} width={640} height={400} />
          </div>
          <div className="lb-content">
            <h2>{card.title}</h2>
            <p>{card.definition}</p>
            <p className="lb-label">
              {card.subsystemName} · stage {pad2(card.stage)} {stageName(card.stage)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
