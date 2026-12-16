import { useEffect, useMemo } from "react";
import { createLiveSfx } from "./liveSfx";

/** One shared sound player per screen; `enabled` mutes it and stops the music. */
export function useLiveSound(enabled: boolean): ReturnType<typeof createLiveSfx> {
  const sfx = useMemo(() => createLiveSfx(), []);

  useEffect(() => {
    sfx.setEnabled(enabled);
  }, [sfx, enabled]);

  useEffect(() => () => sfx.close(), [sfx]);

  return sfx;
}
