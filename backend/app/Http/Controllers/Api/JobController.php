<?php

namespace App\Http\Controllers\Api;

use App\Models\AuditJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JobController extends ApiController
{
    public function show(Request $request, string $jobId): JsonResponse
    {
        $job = AuditJob::findOrFail($jobId);
        abort_unless($job->user_id === $request->user()->id, 403, 'You do not own this audit job.');

        return response()->json([
            'job_id' => $job->id,
            'website_id' => $job->website_id,
            'job_type' => $job->job_type,
            'status' => $job->status,
            'progress_pct' => $job->progress_pct,
            'result_summary' => $job->result_summary,
            'error_log' => $job->error_log,
            'started_at' => $job->started_at?->toIso8601String(),
            'finished_at' => $job->finished_at?->toIso8601String(),
        ]);
    }
}
