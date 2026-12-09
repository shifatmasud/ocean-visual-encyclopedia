import { memo } from "react";
import { imageFor, type Card } from "../data";
import { isSoundId } from "../audio";
import { AudioButton } from "./AudioButton";

type Props = {
  card: Card;
  onOpen: (card: Card) => void;
};

export const CardTile = memo(function CardTile({ card, onOpen }: Props) {
  return (
    <article
      className="card"
      id={card.id}
      role="button"
      tabIndex={0}
      data-card-id={card.id}
      data-subsystem={card.subsystem}
      data-category={card.category}
      data-stage={card.stage}
      aria-label={`${card.title}. ${card.definition}`}
      onClick={() => onOpen(card)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(card);
        }
      }}
    >
      <div className="thumb">
        <img
          src={imageFor(card)}
          alt={`${card.title} — ${card.definition}`}
          width={640}
          height={400}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="card-body">
        <div className="card-head">
          <h3>{card.title}</h3>
          {isSoundId(card.id) && <AudioButton id={card.id} title={card.title} />}
        </div>
        <p>{card.definition}</p>
        {card.note && <p className="card-note">{card.note}</p>}
      </div>
    </article>
  );
});
