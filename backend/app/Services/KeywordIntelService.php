<?php

namespace App\Services;

use DomainException;
use Illuminate\Http\Client\Pool;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class KeywordIntelService
{
    public const GOOGLE_SUGGEST_ENDPOINT = 'https://suggestqueries.google.com/complete/search';

    public function isSerpConfigured(): bool
    {
        return trim((string) config('services.serp.api_key', '')) !== '';
    }

    /**
     * Query real keyword autocomplete suggestions from Google Suggest (no fake volume/CPC).
     *
     * @return array<string, mixed>
     */
    public function googleSuggest(
        string $seed,
        string $country = 'VN',
        string $language = 'vi',
        int $limit = 25
    ): array {
        $base = trim($seed);
        $gl = strtolower(trim($country) ?: 'vn');
        $hl = strtolower(trim($language) ?: 'vi');

        $queries = $hl === 'vi'
            ? [$base, "{$base} là gì", "cách {$base}", "dịch vụ {$base}", "công cụ {$base}"]
            : [$base, "what is {$base}", "how to {$base}", "best {$base}", "{$base} tools"];

        $responses = Http::pool(fn (Pool $pool) => array_map(
            fn (string $q) => $pool->timeout(8)
                ->withHeaders(['User-Agent' => 'Mozilla/5.0'])
                ->get(self::GOOGLE_SUGGEST_ENDPOINT, [
                    'client' => 'firefox',
                    'hl' => $hl,
                    'gl' => $gl,
                    'q' => $q,
                ]),
            $queries
        ));

        $seen = [];
        $suggestions = [];
        $maxItems = max(1, min($limit, 50));

        foreach ($responses as $resp) {
            if (! $resp instanceof \Illuminate\Http\Client\Response || $resp->failed()) {
                continue;
            }
            $json = $resp->json();
            if (! is_array($json) || ! isset($json[1]) || ! is_array($json[1])) {
                continue;
            }
            foreach ($json[1] as $rawTerm) {
                $term = trim((string) $rawTerm);
                if ($term === '') {
                    continue;
                }
                $key = mb_strtolower($term);
                if (isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;
                $suggestions[] = [
                    'keyword' => $term,
                    'search_intent' => $this->classifyIntent($term),
                    'search_volume' => null,
                    'keyword_difficulty' => null,
                    'cpc' => null,
                    'competition' => null,
                    'source' => 'google_suggest',
                ];
                if (count($suggestions) >= $maxItems) {
                    break 2;
                }
            }
        }

        return [
            'seed' => $base,
            'country' => strtoupper($gl),
            'language' => $hl,
            'source' => 'google_suggest',
            'metrics_available' => false,
            'has_data' => count($suggestions) > 0,
            'data' => $suggestions,
        ];
    }

    /**
     * Check live Google SERP ranking via Serper.dev (Top 100).
     *
     * @return array<string, mixed>
     */
    public function checkSerpRank(
        string $keyword,
        string $domain,
        string $country = 'VN',
        string $language = 'vi'
    ): array {
        $apiKey = trim((string) config('services.serp.api_key', ''));
        $apiUrl = trim((string) config('services.serp.api_url', 'https://google.serper.dev/search'));

        if ($apiKey === '') {
            throw new DomainException(
                'SERP_API_KEY (Serper.dev) chưa được cấu hình trên server để kiểm tra thứ hạng Google thật.'
            );
        }

        $gl = strtolower(trim($country) ?: 'vn');
        $hl = strtolower(trim($language) ?: 'vi');
        $targetHost = $this->normalizeHost($domain);

        $response = Http::withHeaders([
            'X-API-KEY' => $apiKey,
            'Content-Type' => 'application/json',
        ])->timeout(20)->post($apiUrl, [
            'q' => trim($keyword),
            'gl' => $gl,
            'hl' => $hl,
            'num' => 100,
        ]);

        if ($response->failed()) {
            $message = $response->json('message') ?? $response->body();
            throw new RuntimeException("Serper API error ({$response->status()}): {$message}");
        }

        $data = $response->json() ?? [];
        $organic = is_array($data['organic'] ?? null) ? $data['organic'] : [];

        $position = null;
        $matchedUrl = null;
        $topResults = [];

        foreach ($organic as $idx => $item) {
            if (! is_array($item)) {
                continue;
            }
            $link = (string) ($item['link'] ?? '');
            $pos = (int) ($item['position'] ?? ($idx + 1));
            $itemHost = $this->normalizeHost((string) (parse_url($link, PHP_URL_HOST) ?? ''));

            if ($position === null && $itemHost !== '' && $this->hostMatches($itemHost, $targetHost)) {
                $position = ($pos >= 1 && $pos <= 100) ? $pos : ($idx + 1);
                $matchedUrl = $link;
            }

            if (count($topResults) < 10) {
                $topResults[] = [
                    'position' => $pos,
                    'domain' => $itemHost,
                    'title' => (string) ($item['title'] ?? ''),
                    'url' => $link,
                    'snippet' => (string) ($item['snippet'] ?? ''),
                ];
            }
        }

        $related = array_values(array_filter(array_map(
            static fn ($r) => is_array($r) ? trim((string) ($r['query'] ?? '')) : '',
            is_array($data['relatedSearches'] ?? null) ? $data['relatedSearches'] : []
        )));

        return [
            'provider' => 'serper.dev',
            'keyword' => trim($keyword),
            'domain' => $targetHost,
            'country' => strtoupper($gl),
            'language' => $hl,
            'position' => $position,
            'in_top_100' => $position !== null,
            'matched_url' => $matchedUrl,
            'top_results' => $topResults,
            'related_searches' => $related,
            'checked_at' => now()->toIso8601String(),
        ];
    }

    /**
     * Check whether Google Search indexes a public URL using Serper.dev `site:` query.
     *
     * @return array<string, mixed>
     */
    public function checkPublicGoogleIndex(string $url): array
    {
        if (! $this->isSerpConfigured()) {
            return [
                'serp_checked' => false,
                'indexed_on_google' => null,
                'message' => 'SERP_API_KEY (Serper.dev) chưa được cấu hình để kiểm tra site: trên Google.',
                'matches' => [],
            ];
        }

        $apiKey = trim((string) config('services.serp.api_key', ''));
        $apiUrl = trim((string) config('services.serp.api_url', 'https://google.serper.dev/search'));

        $parsed = parse_url(trim($url));
        $host = strtolower((string) ($parsed['host'] ?? ''));
        $path = rtrim((string) ($parsed['path'] ?? ''), '/');
        $siteQuery = 'site:'.$host.$path;

        $response = Http::withHeaders([
            'X-API-KEY' => $apiKey,
            'Content-Type' => 'application/json',
        ])->timeout(15)->post($apiUrl, [
            'q' => $siteQuery,
            'num' => 10,
        ]);

        if ($response->failed()) {
            return [
                'serp_checked' => false,
                'indexed_on_google' => null,
                'message' => "Serper API error ({$response->status()})",
                'matches' => [],
            ];
        }

        $organic = $response->json('organic');
        $items = is_array($organic) ? $organic : [];

        return [
            'serp_checked' => true,
            'query' => $siteQuery,
            'indexed_on_google' => count($items) > 0,
            'results_count' => count($items),
            'matches' => array_slice(array_map(static fn ($item) => [
                'title' => (string) ($item['title'] ?? ''),
                'url' => (string) ($item['link'] ?? ''),
                'snippet' => (string) ($item['snippet'] ?? ''),
            ], $items), 0, 5),
        ];
    }

    protected function normalizeHost(string $raw): string
    {
        $clean = strtolower(trim($raw));
        $clean = preg_replace('#^https?://#', '', $clean) ?? $clean;
        $host = explode('/', explode(':', $clean)[0])[0];

        return str_starts_with($host, 'www.') ? substr($host, 4) : $host;
    }

    protected function hostMatches(string $candidateHost, string $targetHost): bool
    {
        return $candidateHost === $targetHost || str_ends_with($candidateHost, ".{$targetHost}");
    }

    protected function classifyIntent(string $keyword): string
    {
        $lower = mb_strtolower($keyword);
        foreach (['mua', 'giá', 'báo giá', 'thuê', 'đăng ký', 'buy', 'price', 'pricing'] as $word) {
            if (str_contains($lower, $word)) {
                return 'transactional';
            }
        }
        foreach (['tốt nhất', 'review', 'so sánh', 'top ', 'dịch vụ', 'công cụ', 'best', 'vs ', 'tool'] as $word) {
            if (str_contains($lower, $word)) {
                return 'commercial';
            }
        }
        foreach (['đăng nhập', 'login', 'trang chủ', 'official'] as $word) {
            if (str_contains($lower, $word)) {
                return 'navigational';
            }
        }

        return 'informational';
    }
}
