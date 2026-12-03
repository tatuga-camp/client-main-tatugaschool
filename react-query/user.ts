import {
  useMutation,
  useQuery,
  useQueryClient,
  UseQueryResult,
} from "@tanstack/react-query";
import {
  GetNoVerifyUserService,
  GetUserByEmailService,
  GetUserService,
  RequestUpdateUserService,
  ResendVerifiyEmail,
  UpdateUserService,
} from "../services";
import { User } from "../interfaces";
import { useEffect } from "react";
import { getLocalStorage, setLocalStorage } from "../utils";
import { isDemoMode } from "../demo/mode";

export function useGetUser() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["user"],
    queryFn: () => GetUserService(),
  });

  // Server wins on devices with no explicit local choice: adopt the stored
  // User.language once so the UI matches the emails this user receives.
  useEffect(() => {
    // The demo keeps its own language; the demo user's must not become the
    // visitor's saved preference.
    if (isDemoMode()) return;
    const serverLanguage = query.data?.language;
    if (serverLanguage !== "en" && serverLanguage !== "th") return;
    const stored = getLocalStorage("language");
    if (stored === "en" || stored === "th") return;
    setLocalStorage("language", serverLanguage);
    queryClient.setQueryData(["language"], serverLanguage);
  }, [query.data?.language, queryClient]);

  return query;
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["update-user"],
    mutationFn: (input: RequestUpdateUserService) => UpdateUserService(input),
    onSuccess(data, variables, context) {
      queryClient.setQueryData(["user"], data);
    },
  });
}

export function useGetNoVerifyUser() {
  const query = useQuery({
    queryKey: ["noverify-user"],
    queryFn: () => GetNoVerifyUserService(),
    refetchInterval: 1000 * 3,
  });
  return query;
}

export function useResendVerifyEmail() {
  return useMutation({
    mutationKey: ["resend-verify-email"],
    mutationFn: () => ResendVerifiyEmail(),
  });
}

export function useGetUserByEmail(
  email: string,
): UseQueryResult<User[], Error> {
  return useQuery({
    queryKey: ["users", { email }],
    queryFn: () => GetUserByEmailService({ email }),
  });
}
