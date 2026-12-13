import { mascotAvatarUrl } from "../utils/mascot";

/** The built-in avatars a teacher can pick: one per mascot, in mascot order. */
export const studentAvatars = Array.from({ length: 20 }, (_, index) =>
  mascotAvatarUrl(index + 1),
);
