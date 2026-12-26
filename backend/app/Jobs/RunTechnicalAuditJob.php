<?php

namespace App\Jobs;

use App\Models\AuditJob;
use App\Models\BrokenLink;
use App\Models\CrawledPage;
use App\Services\PythonEngineClient;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Throwable;

class RunTechnicalAuditJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 300;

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
            'progress_pct' => 20,
            'started_at' => now(),
            'error_log' => null,
        ]);

        try {
            $result = $client->crawlTechnical($this->payload);
            $pages = is_array($result['pages'] ?? null) ? $result['pages'] : [];
            $brokenLinks = is_array($result['broken_links'] ?? null) ? $result['broken_links'] : [];
            $summary = is_array($result['summary'] ?? null) ? $result['summary'] : [];

            DB::transaction(function () use ($job, $pages, $brokenLinks, $summary): void {
                foreach ($pages as $page) {
                    $url = (string) ($page['url'] ?? '');
                    if ($url === '') {
                        continue;
                    }
                    CrawledPage::create([
                        'website_id' => $job->website_id,
                        'audit_job_id' => $job->id,
                        'url' => $url,
                        'url_hash' => hash('sha256', $url),
                        'http_status' => $page['http_status'] ?? null,
                        'title' => $page['title'] ?? null,
                        'meta_description' => $page['meta_description'] ?? null,
                        'h1' => $page['h1'] ?? null,
                        'canonical_url' => $page['canonical_url'] ?? null,
                        'word_count' => (int) ($page['word_count'] ?? 0),
                        'seo_score' => isset($page['seo_score']) ? (int) $page['seo_score'] : null,
                        'issues_count' => (int) ($page['issues_count'] ?? 0),
                        'is_indexable' => (bool) ($page['is_indexable'] ?? true),
                        'load_time_ms' => isset($page['load_time_ms']) ? (int) $page['load_time_ms'] : null,
                        'audit_data' => $page['audit_data'] ?? $page,
                        'crawled_at' => now(),
                    ]);
                }

                foreach ($brokenLinks as $link) {
                    BrokenLink::create([
                        'website_id' => $job->website_id,
                        'audit_job_id' => $job->id,
                        'source_url' => (string) ($link['source_url'] ?? ''),
                        'target_url' => (string) ($link['target_url'] ?? ''),
                        'http_status' => $link['http_status'] ?? null,
                        'link_type' => (string) ($link['link_type'] ?? 'internal'),
                        'issue_type' => (string) ($link['issue_type'] ?? 'broken_link'),
                        'severity' => (string) ($link['severity'] ?? 'critical'),
                    ]);
                }

                $avgScore = count($pages) > 0
                    ? (int) round(collect($pages)->avg(fn (array $p): int => (int) ($p['seo_score'] ?? 80)))
                    : ($summary['seo_score'] ?? $job->website->seo_score);

                $job->website->update([
                    'total_pages' => max((int) $job->website->total_pages, count($pages)),
                    'seo_score' => $avgScore,
                    'last_audit_at' => now(),
                ]);
            });

            $job->update([
                'status' => 'completed',
                'progress_pct' => 100,
                'finished_at' => now(),
                'result_summary' => array_merge([
                    'total_urls' => count($pages),
                    'broken_links_count' => count($brokenLinks),
                ], $summary),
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
