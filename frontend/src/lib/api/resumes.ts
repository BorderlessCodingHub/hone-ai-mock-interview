import { env } from "@/config/env";
import { ApiError, honeLocaleHeader } from "./client";

export type ResumeStatus = "processing" | "ready" | "failed";

export type ResumeFailureReason =
  | "quota_exceeded"
  | "storage_failed"
  | "queue_unavailable"
  | "unreadable_file"
  | "extraction_failed"
  | "unknown";

export type ResumePreview = {
  id: string;
  name: string;
  status: ResumeStatus;
  createdAt: string;
  /** Present only when status is "failed". */
  failureReason?: ResumeFailureReason;
};

export type StructuredSummary = {
  personal_info: { name: string; title: string; about: string };
  skills: string[];
  experiences: Array<{
    company: string;
    role: string;
    highlights: string[];
  }>;
  projects: Array<{
    name: string;
    description: string;
    technologies: string[];
    highlights: string[];
  }>;
  certifications: string[];
};

export type ResumeDetail = ResumePreview & {
  structuredSummary?: StructuredSummary;
};

export async function uploadResume(
  file: File,
  token: string,
): Promise<ResumePreview> {
  const form = new FormData();
  form.append("file", file);

  const url = `${env.NEXT_PUBLIC_SERVER_URL}/api/resumes/`;
  const res = await fetch(url, {
    method: "POST",
    headers: { ...honeLocaleHeader(url), Authorization: `Bearer ${token}` },
    body: form,
    credentials: "include",
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      typeof data === "object" && data && "message" in data
        ? String((data as { message: unknown }).message)
        : res.statusText;
    throw new ApiError(message, res.status, data);
  }

  return data as ResumePreview;
}

export async function getResume(
  id: string,
  token: string,
): Promise<ResumeDetail> {
  const url = `${env.NEXT_PUBLIC_SERVER_URL}/api/resumes/${id}`;
  const res = await fetch(url, {
    headers: { ...honeLocaleHeader(url), Authorization: `Bearer ${token}` },
    credentials: "include",
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      typeof data === "object" && data && "message" in data
        ? String((data as { message: unknown }).message)
        : res.statusText;
    throw new ApiError(message, res.status, data);
  }

  return data as ResumeDetail;
}

export async function getResumeFile(id: string, token: string): Promise<Blob> {
  const url = `${env.NEXT_PUBLIC_SERVER_URL}/api/resumes/${id}/file`;
  const res = await fetch(url, {
    headers: { ...honeLocaleHeader(url), Authorization: `Bearer ${token}` },
    credentials: "include",
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message =
      typeof data === "object" && data && "message" in data
        ? String((data as { message: unknown }).message)
        : res.statusText;
    throw new ApiError(message, res.status, data);
  }

  return await res.blob();
}

export async function listResumes(
  token: string,
): Promise<{ resumes: ResumePreview[] }> {
  const url = `${env.NEXT_PUBLIC_SERVER_URL}/api/resumes/`;
  const res = await fetch(url, {
    headers: { ...honeLocaleHeader(url), Authorization: `Bearer ${token}` },
    credentials: "include",
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      typeof data === "object" && data && "message" in data
        ? String((data as { message: unknown }).message)
        : res.statusText;
    throw new ApiError(message, res.status, data);
  }

  return data as { resumes: ResumePreview[] };
}

export async function deleteResume(id: string, token: string): Promise<void> {
  const url = `${env.NEXT_PUBLIC_SERVER_URL}/api/resumes/${id}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: { ...honeLocaleHeader(url), Authorization: `Bearer ${token}` },
    credentials: "include",
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message =
      typeof data === "object" && data && "message" in data
        ? String((data as { message: unknown }).message)
        : res.statusText;
    throw new ApiError(message, res.status, data);
  }
}
