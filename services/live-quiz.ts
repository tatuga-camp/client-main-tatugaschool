import type { AxiosRequestConfig } from "axios";
import type { LiveFinal, LiveSettings, LiveState } from "../interfaces/LiveQuiz";
import createAxiosInstance from "./api-service";

const axiosInstance = createAxiosInstance();

async function call<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await axiosInstance(config);
    return response.data as T;
  } catch (error: any) {
    throw error?.response?.data;
  }
}

export type LiveQuizHostGame = {
  gameId: string;
  code: string;
  token: string;
  hostTicket: string;
};

export function CreateLiveQuizService(input: {
  assignmentId: string;
  settings: LiveSettings;
}) {
  return call<LiveQuizHostGame>({
    method: "POST",
    url: `/v1/live-quiz`,
    data: input,
  });
}

export async function GetActiveLiveQuizService(assignmentId: string) {
  const data = await call<(LiveQuizHostGame & { state: LiveState }) | null>({
    method: "GET",
    url: `/v1/live-quiz/assignment/${assignmentId}/active`,
  });
  // An empty body (no running game) arrives as "" from the server.
  return data || null;
}

/** Final results of a game that has ended (design 8.1). */
export function GetLiveQuizResultsService(gameId: string) {
  return call<LiveFinal>({
    method: "GET",
    url: `/v1/live-quiz/${gameId}/results`,
  });
}
