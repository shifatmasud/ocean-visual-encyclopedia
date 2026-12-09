import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, X } from "@phosphor-icons/react";
import { imageFor, type Card } from "../data";
import { isSoundId } from "../audio";
import { AudioButton } from "./AudioButton";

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
            {isSoundId(card.id) && <AudioButton id={card.id} title={card.title} />}
            <button type="button" className="icon-btn" onClick={onPrev} aria-label="Previous" title="Previous">
              <ArrowLeft size={18} weight="regular" aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" onClick={onNext} aria-label="Next" title="Next">
              <ArrowRight size={18} weight="regular" aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close" title="Close" ref={closeRef}>
              <X size={18} weight="regular" aria-hidden="true" />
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
            {card.note && <p className="card-note">{card.note}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
