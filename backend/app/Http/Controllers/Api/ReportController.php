<?php

namespace App\Http\Controllers\Api;

use App\Models\BrokenLink;
use App\Models\CrawledPage;
use App\Models\IndexCheck;
use App\Models\Keyword;
use App\Models\PageSpeedReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends ApiController
{
    public function show(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);
        $type = $request->query('type', 'overview');

        $payload = match ($type) {
            'technical' => [
                'crawled_pages' => CrawledPage::where('website_id', $website->id)->latest('crawled_at')->get(),
                'broken_links' => BrokenLink::where('website_id', $website->id)->latest('id')->get(),
            ],
            'keywords' => [
                'keywords' => Keyword::where('website_id', $website->id)->get(),
            ],
            'pagespeed' => [
                'reports' => PageSpeedReport::where('website_id', $website->id)->latest('measured_at')->get(),
            ],
            'content' => [
                'pages' => CrawledPage::where('website_id', $website->id)->latest('crawled_at')->get(),
            ],
            default => [
                'website' => $website,
                'keywords_count' => Keyword::where('website_id', $website->id)->count(),
                'crawled_pages_count' => CrawledPage::where('website_id', $website->id)->count(),
                'broken_links_count' => BrokenLink::where('website_id', $website->id)->count(),
                'index_checks_count' => IndexCheck::where('website_id', $website->id)->count(),
                'latest_pagespeed' => PageSpeedReport::where('website_id', $website->id)->latest('measured_at')->first(),
            ],
        };

        return response()->json([
            'report_type' => $type,
            'generated_at' => now()->toIso8601String(),
            'website' => [
                'id' => $website->id,
                'name' => $website->name,
                'domain' => $website->domain,
            ],
            'data' => $payload,
        ]);
    }
}
