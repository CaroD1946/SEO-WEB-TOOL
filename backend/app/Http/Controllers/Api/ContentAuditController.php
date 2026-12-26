<?php

namespace App\Http\Controllers\Api;

use App\Jobs\RunContentAuditJob;
use App\Models\AuditJob;
use App\Models\CrawledPage;
use App\Rules\SafeExternalUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContentAuditController extends ApiController
{
    public function analyze(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $validated = $request->validate([
            'input_type' => ['required', 'in:url,html,text'],
            'target_url' => ['required_if:input_type,url', 'nullable', 'string', 'max:512', new SafeExternalUrl()],
            'html_content' => ['required_if:input_type,html', 'nullable', 'string'],
            'raw_text' => ['required_if:input_type,text', 'nullable', 'string'],
            'target_keyword' => ['nullable', 'string', 'max:150'],
        ]);

        $job = AuditJob::create([
            'website_id' => $website->id,
            'user_id' => $request->user()->id,
            'job_type' => 'content_audit',
            'status' => 'queued',
            'progress_pct' => 0,
            'payload' => $validated,
        ]);

        RunContentAuditJob::dispatch($job->id, $validated);
        $job->refresh();

        return response()->json([
            'job_id' => $job->id,
            'status' => $job->status,
        ], 202);
    }

    public function index(Request $request, int $id): JsonResponse
    {
        $website = $this->ownedWebsite($request, $id);

        $pages = CrawledPage::query()
            ->where('website_id', $website->id)
            ->latest('crawled_at')
            ->limit(25)
            ->get();

        return response()->json([
            'latest' => $pages->first(),
            'data' => $pages,
        ]);
    }
}
