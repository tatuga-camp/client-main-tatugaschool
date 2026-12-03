import { UploadHttpError, uploadFileToSignURL } from "../utils/uploadWithRetry";
import createAxiosInstance from "./api-service";
import { isDemoMode } from "../demo/mode";
import { DEMO_UNAVAILABLE_MESSAGE } from "../demo/server/responses";

// The uploads below go straight to the storage URL, not through the shared
// instance, so they need their own demo guard.
function rejectInDemo(): void {
  if (isDemoMode()) {
    throw { statusCode: 501, message: DEMO_UNAVAILABLE_MESSAGE };
  }
}

const axiosInstance = createAxiosInstance();

type RequestGetSignedURL = {
  fileName: string;
  fileType: string;
  fileSize: number;
  schoolId?: string;
  purpose?: "quiz-attachment";
};

type ResponseGetSignedURL = {
  signURL: string;
  originalURL: string;
  contentType: string;
  fileName: string;
};

export async function getSignedURLTeacherService(
  input: RequestGetSignedURL,
): Promise<ResponseGetSignedURL> {
  try {
    const response = await axiosInstance({
      method: "GET",
      url: "/v1/google-storage/get-signURL/teacher",
      params: { ...input },
    });

    return response.data;
  } catch (error: any) {
    console.error("Get Signed URL request failed:", error.response.data);
    throw error?.response?.data;
  }
}

export type RequestUploadSignURLService = {
  contentType: string;
  file: Blob;
  signURL: string;
  signal?: AbortSignal;
};
export async function UploadSignURLService(
  input: RequestUploadSignURLService,
): Promise<{
  message: "success" | "error";
}> {
  rejectInDemo();
  const response = await fetch(input.signURL, {
    method: "PUT",
    headers: {
      "Content-Type": `${input.contentType}`,
    },
    body: input.file,
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    console.error("Upload file fail:", response.status, text);
    throw new UploadHttpError(response.status, text);
  }
  return { message: "success" };
}

export async function UploadSignURLWithProgressService(
  input: RequestUploadSignURLService & {
    onProgress?: (progress: number, event: ProgressEvent) => void;
  },
): Promise<{
  message: "success" | "error";
}> {
  rejectInDemo();
  return uploadFileToSignURL(input);
}
