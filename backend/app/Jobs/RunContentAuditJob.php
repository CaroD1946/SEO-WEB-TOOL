<?php

namespace App\Jobs;

use App\Models\AuditJob;
use App\Models\CrawledPage;
use App\Services\PythonEngineClient;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class RunContentAuditJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 120;

    /**
     * @param  array<string, mixed>  $payload
     */
    public function __construct(
        public readonly string $auditJobId,
        public readonly array $payload,
    ) {}

    public function handle(PythonEngineClient $client): void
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
            $result = $client->analyzeContent($this->payload);
            $url = (string) ($this->payload['target_url'] ?? $job->website->base_url);

            CrawledPage::create([
                'website_id' => $job->website_id,
                'audit_job_id' => $job->id,
                'url' => $url,
                'url_hash' => hash('sha256', $url),
                'http_status' => 200,
                'title' => $result['title'] ?? null,
                'meta_description' => $result['meta_description'] ?? null,
                'h1' => $result['h1'] ?? null,
                'word_count' => (int) ($result['word_count'] ?? 0),
                'seo_score' => isset($result['seo_score']) ? (int) $result['seo_score'] : null,
                'issues_count' => count($result['issues'] ?? []),
                'is_indexable' => true,
                'audit_data' => $result,
                'crawled_at' => now(),
            ]);

            $job->update([
                'status' => 'completed',
                'progress_pct' => 100,
                'finished_at' => now(),
                'result_summary' => [
                    'seo_score' => $result['seo_score'] ?? null,
                    'word_count' => $result['word_count'] ?? 0,
                    'issues_count' => count($result['issues'] ?? []),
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
