import { subscribeUserToPush } from "../utils/notifications";
import createAxiosInstance from "./api-service";
import { isDemoMode } from "../demo/mode";
import { DEMO_UNAVAILABLE_MESSAGE } from "../demo/server/responses";

const axiosInstance = createAxiosInstance();

export async function SubscribeToPushService(): Promise<any> {
  // pushManager.subscribe talks to the browser's push service, not to the
  // shared instance, so it needs its own demo guard.
  if (isDemoMode()) {
    throw { statusCode: 501, message: DEMO_UNAVAILABLE_MESSAGE };
  }
  try {
    const subscription = await subscribeUserToPush();
    const userAgent = navigator.userAgent;
    if (!subscription) {
      throw new Error("Subscription failed");
    }
    const response = await axiosInstance({
      method: "POST",
      url: `/v1/push/subscribe`,
      data: { payload: subscription, userAgent },
    });
    return response.data;
  } catch (error: any) {
    throw error?.response?.data;
  }
}
