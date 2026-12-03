import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getLocalStorage, getRefetchtoken, setLocalStorage } from "../utils";
import { Language } from "../interfaces";
import { UpdateUserService } from "../services";
import { getDemoLanguage, isDemoMode, setDemoLanguage } from "../demo/mode";

function detectInitialLanguage(): Language {
  if (typeof window === "undefined") return "en";
  // The demo keeps its own language for this tab. When none was chosen it
  // starts from the normal detection below, which only reads.
  if (isDemoMode()) {
    const demoLanguage = getDemoLanguage();
    if (demoLanguage) return demoLanguage;
  }
  const stored = getLocalStorage("language") as Language | null;
  if (stored === "en" || stored === "th") return stored;
  const browser = (window.navigator?.language ?? "").toLowerCase();
  return browser.startsWith("th") ? "th" : "en";
}

export function useGetLanguage() {
  return useQuery({
    queryKey: ["language"],
    queryFn: () => detectInitialLanguage(),
  });
}

export function useUpdateLanguage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["language"],
    mutationFn: async (request: Language) => {
      if (isDemoMode()) {
        // Demo: the choice stays in this tab. The teacher's saved preference
        // (localStorage.language) and the server are left alone.
        setDemoLanguage(request);
        queryClient.setQueryData(["language"], request);
        return request;
      }
      setLocalStorage("language", request);
      queryClient.setQueryData(["language"], request);
      // Best-effort server sync so emails follow the preference. Skip it when
      // signed out (auth pages): the axios request interceptor redirects to
      // sign-in on a missing refresh token before any catch here can help.
      const { refresh_token } = getRefetchtoken();
      if (!refresh_token || !queryClient.getQueryData(["user"])) {
        return request;
      }
      try {
        const user = await UpdateUserService({ language: request });
        queryClient.setQueryData(["user"], user);
      } catch {
        // not signed in / offline — ignore
      }
      return request;
    },
  });
}
