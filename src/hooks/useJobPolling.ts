import { api, type ApiAuditJob } from "@/services/api";

export interface PollJobOptions {
  intervalMs?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (job: ApiAuditJob) => void;
}

export async function pollAuditJob(
  jobId: string,
  options: PollJobOptions = {}
): Promise<ApiAuditJob> {
  const intervalMs = options.intervalMs ?? 1200;
  const timeoutMs = options.timeoutMs ?? 120000;
  const startedAt = Date.now();

  while (true) {
    if (options.signal?.aborted) {
      throw new Error("Đã hủy theo dõi tiến trình.");
    }

    const job = await api.jobs.get(jobId);
    options.onProgress?.(job);

    if (job.status === "completed") {
      return job;
    }

    if (job.status === "failed") {
      throw new Error(job.error_log || "Tác vụ nền xử lý thất bại.");
    }

    if (Date.now() - startedAt >= timeoutMs) {
      throw new Error("Quá thời gian chờ tác vụ nền (timeout).");
    }

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        options.signal?.removeEventListener("abort", onAbort);
        resolve();
      }, intervalMs);
      const onAbort = () => {
        clearTimeout(timer);
        reject(new Error("Đã hủy theo dõi tiến trình."));
      };
      options.signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}
