<?php

namespace App\Services;

use App\Models\IndexCheck;
use App\Models\OAuthConnection;
use App\Models\Website;
use DomainException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class GscInspectionService
{
    public const DAILY_SITE_QUOTA = 2000;

    public function buildAuthorizationUrl(int $userId): string
    {
        $state = Str::random(40);
        Cache::put("gsc_oauth_state:{$state}", $userId, now()->addMinutes(15));

        $query = http_build_query([
            'client_id' => config('services.google_gsc.client_id'),
            'redirect_uri' => config('services.google_gsc.redirect_uri'),
            'response_type' => 'code',
            'scope' => config('services.google_gsc.scope'),
            'access_type' => 'offline',
            'prompt' => 'consent',
            'state' => $state,
        ]);

        return config('services.google_gsc.auth_url')."?{$query}";
    }

    public function handleCallback(string $code, string $state): OAuthConnection
    {
        $userId = Cache::pull("gsc_oauth_state:{$state}");
        if (! $userId) {
            throw new DomainException('Invalid or expired OAuth state parameter.');
        }

        $response = Http::asForm()->timeout(30)->post((string) config('services.google_gsc.token_url'), [
            'code' => $code,
            'client_id' => config('services.google_gsc.client_id'),
            'client_secret' => config('services.google_gsc.client_secret'),
            'redirect_uri' => config('services.google_gsc.redirect_uri'),
            'grant_type' => 'authorization_code',
        ]);

        if ($response->failed()) {
            throw new RuntimeException('Failed to exchange Google OAuth code: '.$response->body());
        }

        $tokenData = $response->json() ?? [];
        $existing = OAuthConnection::query()
            ->where('user_id', $userId)
            ->where('provider', 'google_search_console')
            ->first();

        return OAuthConnection::updateOrCreate(
            [
                'user_id' => $userId,
                'provider' => 'google_search_console',
            ],
            [
                'access_token' => (string) ($tokenData['access_token'] ?? ''),
                'refresh_token' => $tokenData['refresh_token'] ?? $existing?->refresh_token,
                'expires_at' => now()->addSeconds((int) ($tokenData['expires_in'] ?? 3600)),
                'scopes' => explode(' ', (string) ($tokenData['scope'] ?? config('services.google_gsc.scope'))),
            ]
        );
    }

    public function remainingDailyQuota(Website $website): int
    {
        $usedToday = IndexCheck::query()
            ->where('website_id', $website->id)
            ->whereDate('checked_date', now()->toDateString())
            ->count();

        return max(0, self::DAILY_SITE_QUOTA - $usedToday);
    }

    /**
     * Inspect up to N URLs against Google Search Console URL Inspection API with 2,000/day/site guard.
     *
     * @param  list<string>  $urls
     * @return array{results: list<IndexCheck>, daily_quota_remaining: int}
     */
    public function inspectUrls(Website $website, OAuthConnection $connection, array $urls, ?string $siteUrlOverride = null): array
    {
        $remaining = $this->remainingDailyQuota($website);
        if (count($urls) > $remaining) {
            throw new DomainException(
                "Daily Google Search Console URL Inspection quota exceeded. Remaining today: {$remaining} of ".self::DAILY_SITE_QUOTA.'.'
            );
        }

        $accessToken = $this->ensureValidAccessToken($connection);
        $siteUrl = $siteUrlOverride ?: rtrim($website->base_url, '/').'/';
        $endpoint = (string) config('services.google_gsc.inspection_url');
        $today = now()->toDateString();

        $results = [];
        foreach ($urls as $url) {
            $response = Http::withToken($accessToken)
                ->timeout(30)
                ->post($endpoint, [
                    'inspectionUrl' => $url,
                    'siteUrl' => $siteUrl,
                    'languageCode' => 'vi-VN',
                ]);

            if ($response->failed()) {
                $statusCode = $response->status();
                $message = $response->json('error.message') ?? $response->body();
                throw new RuntimeException("Google Search Console API error ({$statusCode}): {$message}");
            }

            $payload = $response->json() ?? [];
            $indexStatus = $payload['inspectionResult']['indexStatusResult'] ?? [];
            $verdict = $this->mapVerdict($indexStatus);

            $results[] = IndexCheck::create([
                'website_id' => $website->id,
                'checked_url' => $url,
                'url_hash' => hash('sha256', $url),
                'verdict' => $verdict,
                'coverage_state' => $indexStatus['coverageState'] ?? null,
                'indexing_state' => $indexStatus['indexingState'] ?? null,
                'robots_txt_state' => $indexStatus['robotsTxtState'] ?? null,
                'page_fetch_state' => $indexStatus['pageFetchState'] ?? null,
                'http_status' => $this->inferHttpStatus($indexStatus['pageFetchState'] ?? null),
                'last_crawl_time' => $indexStatus['lastCrawlTime'] ?? null,
                'issue_detail' => $verdict === 'Indexed' ? null : ($indexStatus['coverageState'] ?? $indexStatus['verdict'] ?? null),
                'raw_payload' => $payload,
                'checked_date' => $today,
            ]);
        }

        $indexedCount = IndexCheck::query()
            ->where('website_id', $website->id)
            ->where('verdict', 'Indexed')
            ->distinct('url_hash')
            ->count('url_hash');

        if ($indexedCount > 0) {
            $website->update(['indexed_pages' => $indexedCount]);
        }

        return [
            'results' => $results,
            'daily_quota_remaining' => $this->remainingDailyQuota($website),
        ];
    }

    protected function ensureValidAccessToken(OAuthConnection $connection): string
    {
        if ($connection->expires_at && $connection->expires_at->isFuture()) {
            return (string) $connection->access_token;
        }

        if (! $connection->refresh_token) {
            return (string) $connection->access_token;
        }

        $response = Http::asForm()->timeout(30)->post((string) config('services.google_gsc.token_url'), [
            'client_id' => config('services.google_gsc.client_id'),
            'client_secret' => config('services.google_gsc.client_secret'),
            'refresh_token' => $connection->refresh_token,
            'grant_type' => 'refresh_token',
        ]);

        if ($response->failed()) {
            throw new RuntimeException('Failed to refresh Google OAuth token.');
        }

        $data = $response->json() ?? [];
        $connection->update([
            'access_token' => (string) ($data['access_token'] ?? $connection->access_token),
            'expires_at' => now()->addSeconds((int) ($data['expires_in'] ?? 3600)),
        ]);

        return (string) $connection->access_token;
    }

    /**
     * @param  array<string, mixed>  $indexStatus
     */
    protected function mapVerdict(array $indexStatus): string
    {
        $rawVerdict = strtoupper((string) ($indexStatus['verdict'] ?? 'VERDICT_UNSPECIFIED'));
        $robots = strtoupper((string) ($indexStatus['robotsTxtState'] ?? ''));
        $indexing = strtoupper((string) ($indexStatus['indexingState'] ?? ''));
        $coverage = (string) ($indexStatus['coverageState'] ?? '');

        if ($rawVerdict === 'PASS') {
            return 'Indexed';
        }
        if ($robots === 'DISALLOWED') {
            return 'Blocked by Robots.txt';
        }
        if (str_contains($indexing, 'NOINDEX') || str_contains(strtolower($coverage), 'noindex')) {
            return 'Noindex';
        }
        if ($rawVerdict === 'FAIL') {
            return 'Error';
        }
        if ($rawVerdict === 'NEUTRAL' || $rawVerdict === 'PARTIAL') {
            return $coverage !== '' ? $coverage : 'Not Indexed';
        }

        return 'Unknown';
    }

    protected function inferHttpStatus(?string $pageFetchState): ?int
    {
        return match ($pageFetchState) {
            'SUCCESSFUL' => 200,
            'SOFT_404', 'NOT_FOUND' => 404,
            'BLOCKED_ROBOTS_TXT', 'ACCESS_DENIED' => 403,
            'SERVER_ERROR' => 500,
            'REDIRECT_ERROR' => 301,
            default => null,
        };
    }

    /**
     * Fetch real Search Analytics (clicks, impressions, CTR, position, top queries) from Google Search Console.
     *
     * @return array<string, mixed>
     */
    public function fetchSearchAnalytics(Website $website, OAuthConnection $connection, int $days = 30): array
    {
        $days = max(7, min($days, 365));
        $cacheKey = sprintf('gsc_analytics:%d:%d', $website->id, $days);

        return Cache::remember($cacheKey, 1800, function () use ($website, $connection, $days): array {
            $accessToken = $this->ensureValidAccessToken($connection);
            $endDate = now()->subDays(2)->toDateString();
            $startDate = now()->subDays($days + 2)->toDateString();

            $candidateSiteUrls = array_values(array_unique([
                rtrim($website->base_url, '/').'/',
                'sc-domain:'.preg_replace('/^www\./', '', strtolower($website->domain)),
            ]));

            $endpointFor = static fn (string $siteUrl): string => sprintf(
                'https://www.googleapis.com/webmasters/v3/sites/%s/searchAnalytics/query',
                rawurlencode($siteUrl)
            );

            $dailyRows = [];
            $matchedSiteUrl = null;
            $lastError = null;

            foreach ($candidateSiteUrls as $siteUrl) {
                $resp = Http::withToken($accessToken)
                    ->timeout(20)
                    ->post($endpointFor($siteUrl), [
                        'startDate' => $startDate,
                        'endDate' => $endDate,
                        'dimensions' => ['date'],
                        'rowLimit' => $days,
                    ]);

                if ($resp->successful()) {
                    $matchedSiteUrl = $siteUrl;
                    $dailyRows = is_array($resp->json('rows')) ? $resp->json('rows') : [];
                    break;
                }
                $lastError = $resp->json('error.message') ?? "HTTP {$resp->status()}";
            }

            if ($matchedSiteUrl === null) {
                return [
                    'connected' => true,
                    'has_data' => false,
                    'error' => $lastError ?: 'Không tìm thấy Property đã xác minh trên Google Search Console.',
                    'timeseries' => [],
                    'top_queries' => [],
                ];
            }

            $queriesResp = Http::withToken($accessToken)
                ->timeout(20)
                ->post($endpointFor($matchedSiteUrl), [
                    'startDate' => $startDate,
                    'endDate' => $endDate,
                    'dimensions' => ['query'],
                    'rowLimit' => 10,
                ]);
            $queryRows = $queriesResp->successful() && is_array($queriesResp->json('rows'))
                ? $queriesResp->json('rows')
                : [];

            $timeseries = array_map(static fn (array $r): array => [
                'date' => (string) ($r['keys'][0] ?? ''),
                'clicks' => (int) ($r['clicks'] ?? 0),
                'impressions' => (int) ($r['impressions'] ?? 0),
                'ctr' => round(((float) ($r['ctr'] ?? 0)) * 100, 2),
                'position' => round((float) ($r['position'] ?? 0), 1),
            ], $dailyRows);

            $clicksTotal = array_sum(array_column($timeseries, 'clicks'));
            $impressionsTotal = array_sum(array_column($timeseries, 'impressions'));
            $avgPos = count($timeseries) > 0
                ? round(array_sum(array_column($timeseries, 'position')) / count($timeseries), 1)
                : null;
            $avgCtr = $impressionsTotal > 0 ? round(($clicksTotal / $impressionsTotal) * 100, 2) : 0.0;

            $topQueries = array_map(static fn (array $r): array => [
                'query' => (string) ($r['keys'][0] ?? ''),
                'clicks' => (int) ($r['clicks'] ?? 0),
                'impressions' => (int) ($r['impressions'] ?? 0),
                'ctr' => round(((float) ($r['ctr'] ?? 0)) * 100, 2),
                'position' => round((float) ($r['position'] ?? 0), 1),
            ], $queryRows);

            return [
                'connected' => true,
                'has_data' => count($timeseries) > 0,
                'site_url' => $matchedSiteUrl,
                'clicks_total' => $clicksTotal,
                'impressions_total' => $impressionsTotal,
                'avg_ctr' => $avgCtr,
                'avg_position' => $avgPos,
                'timeseries' => $timeseries,
                'top_queries' => $topQueries,
            ];
        });
    }
}
