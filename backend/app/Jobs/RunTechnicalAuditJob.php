<?php

namespace App\Jobs;

use App\Models\AuditJob;
use App\Models\BrokenLink;
use App\Models\CrawledPage;
use App\Services\PythonEngineClient;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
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
            $technicalChecks = is_array($result['technical_checks'] ?? null) ? $result['technical_checks'] : [];

            DB::transaction(function () use ($job, $pages, $brokenLinks, $summary): void {
                foreach ($pages as $page) {
                    $url = (string) ($page['url'] ?? '');
                    if ($url === '') {
                        continue;
                    }
                    $httpStatus = $page['http_status'] ?? $page['status_code'] ?? null;
                    $metaRobots = strtolower((string) ($page['meta_robots'] ?? ''));
                    $isIndexable = isset($page['is_indexable'])
                        ? (bool) $page['is_indexable']
                        : (! str_contains($metaRobots, 'noindex') && ($httpStatus === null || (int) $httpStatus < 400));
                    $rawTitle = is_array($page['title'] ?? null) ? ($page['title']['text'] ?? null) : ($page['title'] ?? null);
                    $rawDesc = is_array($page['meta_description'] ?? null) ? ($page['meta_description']['text'] ?? null) : ($page['meta_description'] ?? null);

                    CrawledPage::create([
                        'website_id' => $job->website_id,
                        'audit_job_id' => $job->id,
                        'url' => $url,
                        'url_hash' => hash('sha256', $url),
                        'http_status' => $httpStatus !== null ? (int) $httpStatus : null,
                        'title' => $rawTitle !== null ? Str::limit((string) $rawTitle, 512, '') : null,
                        'meta_description' => $rawDesc !== null ? (string) $rawDesc : null,
                        'h1' => isset($page['h1']) ? Str::limit((string) $page['h1'], 512, '') : null,
                        'canonical_url' => $page['canonical_url'] ?? $page['canonical'] ?? null,
                        'word_count' => (int) ($page['word_count'] ?? 0),
                        'seo_score' => isset($page['seo_score']) ? (int) $page['seo_score'] : null,
                        'issues_count' => (int) ($page['issues_count'] ?? (($httpStatus !== null && (int) $httpStatus >= 400) ? 1 : 0)),
                        'is_indexable' => $isIndexable,
                        'load_time_ms' => isset($page['load_time_ms']) ? (int) $page['load_time_ms'] : null,
                        'audit_data' => $page['audit_data'] ?? $page,
                        'crawled_at' => now(),
                    ]);
                }

                foreach ($brokenLinks as $link) {
                    $httpStatus = $link['http_status'] ?? $link['status_code'] ?? null;
                    BrokenLink::create([
                        'website_id' => $job->website_id,
                        'audit_job_id' => $job->id,
                        'source_url' => (string) ($link['source_url'] ?? $job->website->base_url),
                        'target_url' => (string) ($link['target_url'] ?? $link['url'] ?? ''),
                        'http_status' => $httpStatus !== null ? (int) $httpStatus : null,
                        'link_type' => (string) ($link['link_type'] ?? 'internal'),
                        'issue_type' => (string) ($link['issue_type'] ?? $link['reason'] ?? 'broken_link'),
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
                    'technical_checks' => $technicalChecks,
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
