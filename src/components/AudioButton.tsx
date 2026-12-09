import { useEffect, useRef, useSyncExternalStore } from "react";
import { Pause, Play } from "@phosphor-icons/react";
import {
  getPlayingId,
  getServerPlayingId,
  stopSound,
  subscribe,
  toggleSound,
  type SoundId,
} from "../audio";

type Props = {
  id: SoundId;
  title: string;
};

// Plays one card's ambience. The play control lives inside a clickable card, so
// it must never let the click through to the card that would open the lightbox.
export function AudioButton({ id, title }: Props) {
  const playingId = useSyncExternalStore(subscribe, getPlayingId, getServerPlayingId);
  const playing = playingId === id;
  const owner = useRef(false);

  // Only the button that started the sound stops it on unmount, so opening or
  // closing the lightbox over a playing card never cuts its sound.
  useEffect(
    () => () => {
      if (owner.current) stopSound(id);
    },
    [id],
  );

  return (
    <button
      type="button"
      className={`icon-btn audio-btn${playing ? " is-playing" : ""}`}
      aria-label={`${playing ? "Pause" : "Play"} ${title}`}
      aria-pressed={playing}
      title={playing ? `Pause ${title}` : `Play ${title}`}
      onClick={(event) => {
        event.stopPropagation();
        owner.current = !playing;
        toggleSound(id);
      }}
      onKeyDown={(event) => {
        // only the keys that would open the card are swallowed, so Escape still
        // closes the lightbox while the play control has focus
        if (event.key === "Enter" || event.key === " ") event.stopPropagation();
      }}
    >
      {playing ? (
        <Pause size={18} weight="regular" aria-hidden="true" />
      ) : (
        <Play size={18} weight="regular" aria-hidden="true" />
      )}
    </button>
  );
}
