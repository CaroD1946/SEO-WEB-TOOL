<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class PageSpeedService
{
    public const CACHE_TTL_SECONDS = 21600; // 6 hours

    /**
     * Analyze URL via Google PageSpeed Insights v5 with Redis/Cache deduplication.
     *
     * @return array<string, mixed>
     */
    public function analyze(string $url, string $strategy = 'mobile', bool $forceRefresh = false): array
    {
        $strategy = in_array($strategy, ['mobile', 'desktop'], true) ? $strategy : 'mobile';
        $cacheKey = sprintf('psi:%s:%s', md5($url), $strategy);

        if (! $forceRefresh && Cache::has($cacheKey)) {
            return Cache::get($cacheKey);
        }

        $endpoint = (string) config('services.google_psi.endpoint');
        $apiKey = (string) config('services.google_psi.api_key');

        $query = [
            'url' => $url,
            'strategy' => $strategy,
            'category' => ['performance', 'accessibility', 'best-practices', 'seo'],
        ];

        if ($apiKey !== '') {
            $query['key'] = $apiKey;
        }

        // Build query string supporting repeated `category=` params as required by Google PSI v5
        $queryString = $this->buildQueryString($query);
        $response = Http::timeout(60)->get("{$endpoint}?{$queryString}");

        if ($response->failed()) {
            $message = $response->json('error.message') ?? $response->body();
            throw new RuntimeException("PageSpeed Insights API error ({$response->status()}): {$message}");
        }

        $normalized = $this->normalizeResponse($response->json() ?? [], $url, $strategy);
        Cache::put($cacheKey, $normalized, self::CACHE_TTL_SECONDS);

        return $normalized;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    protected function normalizeResponse(array $payload, string $url, string $strategy): array
    {
        $lighthouse = $payload['lighthouseResult'] ?? [];
        $categories = $lighthouse['categories'] ?? [];
        $audits = $lighthouse['audits'] ?? [];

        $score = static fn (string $key): int => (int) round(((float) ($categories[$key]['score'] ?? 0)) * 100);

        $lcp = $this->numericAudit($audits, 'largest-contentful-paint');
        $inp = $this->numericAudit($audits, 'interaction-to-next-paint')
            ?? $this->numericAudit($audits, 'experimental-interaction-to-next-paint')
            ?? $this->numericAudit($audits, 'max-potential-fid');
        $cls = $this->numericAudit($audits, 'cumulative-layout-shift');
        $fcp = $this->numericAudit($audits, 'first-contentful-paint');
        $ttfb = $this->numericAudit($audits, 'server-response-time');

        $opportunities = [];
        foreach ($audits as $id => $audit) {
            if (! is_array($audit)) {
                continue;
            }
            $details = $audit['details'] ?? [];
            if (($details['type'] ?? null) !== 'opportunity') {
                continue;
            }
            $auditScore = $audit['score'] ?? null;
            if ($auditScore !== null && (float) $auditScore >= 0.9) {
                continue;
            }

            $opportunities[] = [
                'id' => (string) $id,
                'title' => (string) ($audit['title'] ?? $id),
                'description' => (string) ($audit['description'] ?? ''),
                'savings_ms' => (int) round((float) ($details['overallSavingsMs'] ?? 0)),
                'savings_bytes' => (int) round((float) ($details['overallSavingsBytes'] ?? 0)),
                'score' => $auditScore !== null ? (int) round((float) $auditScore * 100) : null,
            ];
        }

        usort($opportunities, static fn (array $a, array $b): int => $b['savings_ms'] <=> $a['savings_ms']);

        $seoAudits = $this->extractCategoryAudits($categories['seo']['auditRefs'] ?? [], $audits);

        return [
            'target_url' => $url,
            'strategy' => $strategy,
            'performance_score' => $score('performance'),
            'accessibility_score' => $score('accessibility'),
            'best_practices_score' => $score('best-practices'),
            'seo_score' => $score('seo'),
            'lcp_ms' => $lcp,
            'inp_ms' => $inp,
            'cls' => $cls,
            'fcp_ms' => $fcp,
            'ttfb_ms' => $ttfb,
            'opportunities' => array_slice($opportunities, 0, 10),
            'diagnostics' => [
                'lighthouse_version' => $lighthouse['lighthouseVersion'] ?? null,
                'fetch_time' => $lighthouse['fetchTime'] ?? null,
                'final_url' => $lighthouse['finalUrl'] ?? $url,
                'seo_audits' => $seoAudits,
            ],
            'measured_at' => now()->toIso8601String(),
        ];
    }

    /**
     * Extract individual Lighthouse SEO audit checks (Title, Meta, Canonical, Robots, etc.).
     *
     * @param  array<int, mixed>  $auditRefs
     * @param  array<string, mixed>  $audits
     * @return array<int, array<string, mixed>>
     */
    protected function extractCategoryAudits(array $auditRefs, array $audits): array
    {
        $items = [];
        $seen = [];

        foreach ($auditRefs as $ref) {
            if (! is_array($ref) || empty($ref['id'])) {
                continue;
            }
            $id = (string) $ref['id'];
            if (isset($seen[$id]) || ! isset($audits[$id]) || ! is_array($audits[$id])) {
                continue;
            }
            $seen[$id] = true;

            $audit = $audits[$id];
            $mode = (string) ($audit['scoreDisplayMode'] ?? '');
            if ($mode === 'notApplicable') {
                continue;
            }

            $rawScore = $audit['score'] ?? null;
            $status = 'info';
            if ($rawScore !== null) {
                $numScore = (float) $rawScore;
                $status = $numScore >= 0.9 ? 'pass' : ($numScore >= 0.5 ? 'warning' : 'fail');
            }

            $items[] = [
                'id' => $id,
                'title' => (string) ($audit['title'] ?? $id),
                'description' => (string) ($audit['description'] ?? ''),
                'display_value' => isset($audit['displayValue']) ? (string) $audit['displayValue'] : null,
                'score' => $rawScore !== null ? (int) round((float) $rawScore * 100) : null,
                'status' => $status,
            ];
        }

        return $items;
    }

    /**
     * @param  array<string, mixed>  $audits
     */
    protected function numericAudit(array $audits, string $auditId): ?float
    {
        if (! isset($audits[$auditId]['numericValue'])) {
            return null;
        }

        return round((float) $audits[$auditId]['numericValue'], 3);
    }

    /**
     * @param  array<string, mixed>  $params
     */
    protected function buildQueryString(array $params): string
    {
        $parts = [];
        foreach ($params as $key => $value) {
            if (is_array($value)) {
                foreach ($value as $item) {
                    $parts[] = rawurlencode((string) $key).'='.rawurlencode((string) $item);
                }
            } else {
                $parts[] = rawurlencode((string) $key).'='.rawurlencode((string) $value);
            }
        }

        return implode('&', $parts);
    }
}
