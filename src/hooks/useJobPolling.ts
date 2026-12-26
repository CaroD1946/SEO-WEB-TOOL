import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, jobsApi } from "@/services/api";
import type { JobStatusResponse } from "@/types/api";

interface UseJobPollingOptions {
  intervalMs?: number;
  timeoutMs?: number;
  onComplete?: (job: JobStatusResponse) => void;
  onError?: (message: string, job?: JobStatusResponse) => void;
}

const TERMINAL_SUCCESS = new Set(["done", "completed"]);
const TERMINAL_FAILURE = new Set(["failed"]);

export function useJobPolling(options: UseJobPollingOptions = {}) {
  const { intervalMs = 2000, timeoutMs = 120000, onComplete, onError } = options;

  const [job, setJob] = useState<JobStatusResponse | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);

  onCompleteRef.current = onComplete;
  onErrorRef.current = onError;

  const stopPolling = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsPolling(false);
  }, []);

  const pollOnce = useCallback(
    async (jobId: string) => {
      if (Date.now() - startedAtRef.current > timeoutMs) {
        stopPolling();
        const timeoutMsg = "Tác vụ xử lý quá thời gian chờ (timeout).";
        setError(timeoutMsg);
        onErrorRef.current?.(timeoutMsg);
        return;
      }

      try {
        const res = await jobsApi.get(jobId);
        setJob(res);

        if (TERMINAL_SUCCESS.has(res.status)) {
          stopPolling();
          onCompleteRef.current?.(res);
        } else if (TERMINAL_FAILURE.has(res.status)) {
          stopPolling();
          const failMsg = res.error_log || "Tác vụ thất bại trên máy chủ.";
          setError(failMsg);
          onErrorRef.current?.(failMsg, res);
        }
      } catch (err) {
        stopPolling();
        const msg =
          err instanceof ApiError
            ? err.message
            : "Không thể kiểm tra tiến trình job.";
        setError(msg);
        onErrorRef.current?.(msg);
      }
    },
    [stopPolling, timeoutMs]
  );

  const startPolling = useCallback(
    (jobId: string) => {
      stopPolling();
      setError(null);
      setJob({
        job_id: jobId,
        website_id: 0,
        job_type: "",
        status: "queued",
        progress_pct: 0,
      });
      startedAtRef.current = Date.now();
      setIsPolling(true);

      void pollOnce(jobId);
      timerRef.current = window.setInterval(() => {
        void pollOnce(jobId);
      }, intervalMs);
    },
    [intervalMs, pollOnce, stopPolling]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  return {
    job,
    isPolling,
    error,
    startPolling,
    stopPolling,
  };
}
