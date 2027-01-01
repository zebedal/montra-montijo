"use client";

import { useEffect, useState } from "react";

import { type DotLottie, DotLottieReact } from "@lottiefiles/dotlottie-react";

type Props = {
  src: string;
  /** A animação corre enquanto for verdadeiro e fica parada no resto do tempo. */
  isPlaying: boolean;
  className?: string;
};

/** O `autoplay` do DotLottieReact só conta ao criar: mudá-lo depois não faz nada. */
export default function LottieAnimation({ src, isPlaying, className }: Props) {
  const [player, setPlayer] = useState<DotLottie | null>(null);

  useEffect(() => {
    if (!player) return;

    const update = () => (isPlaying ? player.play() : player.pause());

    if (player.isLoaded) update();
    player.addEventListener("load", update);

    return () => player.removeEventListener("load", update);
  }, [player, isPlaying]);

  return (
    <DotLottieReact
      src={src}
      loop
      dotLottieRefCallback={setPlayer}
      className={className}
    />
  );
}
