import Image from "next/image";
import { useReducedMotion } from "framer-motion";
import React from "react";
import { mascotForPhoto } from "../../utils/mascot";
import MascotAvatar from "../student/MascotAvatar";

type Props = {
  photo: string;
  name: string;
  id: string;
  mood?: "happy" | "sad";
  size: number;
};

/**
 * A player's picture. Mascots get their animated clip (happy/sad on mount);
 * photo students stay still.
 */
export default function LiveAvatar({ photo, name, id, mood, size }: Props) {
  const reduceMotion = useReducedMotion();
  const clips = mascotForPhoto(photo);
  return (
    <span
      className="relative block shrink-0 overflow-hidden rounded-full border-2 border-white bg-background-color"
      style={{ width: size, height: size }}
    >
      {clips ? (
        <MascotAvatar
          clips={clips}
          alt={name}
          id={id}
          reactOnMount={reduceMotion ? undefined : mood}
          sizes={`${size}px`}
        />
      ) : photo ? (
        <Image
          src={photo}
          alt={name}
          fill
          sizes={`${size}px`}
          className="object-cover object-top"
        />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center font-bold text-icon-color"
          style={{ fontSize: size * 0.42 }}
        >
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  );
}
