<?php

namespace App\Jobs;

use App\Models\AuditJob;
use App\Models\PageSpeedReport;
use App\Services\PageSpeedService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class RunPageSpeedJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 120;

    public function __construct(
        public readonly string $auditJobId,
        public readonly string $targetUrl,
        public readonly string $strategy = 'mobile',
        public readonly bool $forceRefresh = false,
    ) {}

    public function handle(PageSpeedService $pageSpeedService): void
    {
        $job = AuditJob::find($this->auditJobId);
        if (! $job) {
            return;
        }

        $job->update([
            'status' => 'running',
            'progress_pct' => 25,
            'started_at' => now(),
            'error_log' => null,
        ]);

        try {
            $metrics = $pageSpeedService->analyze($this->targetUrl, $this->strategy, $this->forceRefresh);

            $report = PageSpeedReport::create([
                'website_id' => $job->website_id,
                'audit_job_id' => $job->id,
                'target_url' => $metrics['target_url'],
                'strategy' => $metrics['strategy'],
                'performance_score' => $metrics['performance_score'],
                'accessibility_score' => $metrics['accessibility_score'],
                'best_practices_score' => $metrics['best_practices_score'],
                'seo_score' => $metrics['seo_score'],
                'lcp_ms' => $metrics['lcp_ms'],
                'inp_ms' => $metrics['inp_ms'],
                'cls' => $metrics['cls'],
                'fcp_ms' => $metrics['fcp_ms'],
                'ttfb_ms' => $metrics['ttfb_ms'],
                'opportunities' => $metrics['opportunities'],
                'diagnostics' => $metrics['diagnostics'],
                'measured_at' => now(),
            ]);

            $job->update([
                'status' => 'completed',
                'progress_pct' => 100,
                'finished_at' => now(),
                'result_summary' => [
                    'report_id' => $report->id,
                    'performance_score' => $report->performance_score,
                    'seo_score' => $report->seo_score,
                    'strategy' => $report->strategy,
                ],
            ]);
        } catch (Throwable $e) {
            $job->update([
                'status' => 'failed',
                'progress_pct' => 100,
                'finished_at' => now(),
                'error_log' => $e->getMessage(),
            ]);
        }
    }
}
