<?php

namespace App\Http\Controllers\Api;

use App\Models\Website;
use App\Rules\SafeExternalUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebsiteController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $websites = Website::query()
            ->where('user_id', $request->user()->id)
            ->latest('id')
            ->get();

        return response()->json([
            'data' => $websites,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'base_url' => ['required', 'string', 'max:512', new SafeExternalUrl()],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        $domain = strtolower((string) parse_url($validated['base_url'], PHP_URL_HOST));
        $normalizedUrl = rtrim($validated['base_url'], '/');

        $exists = Website::query()
            ->where('user_id', $request->user()->id)
            ->where('domain', $domain)
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => 'This domain already exists in your projects.',
            ], 422);
        }

        $website = Website::create([
            'user_id' => $request->user()->id,
            'name' => $validated['name'],
            'domain' => $domain,
            'base_url' => $normalizedUrl,
            'description' => $validated['description'] ?? null,
            'status' => 'active',
        ]);

        return response()->json([
            'data' => $website,
        ], 201);
    }

    public function show(Request $request, int $website): JsonResponse
    {
        return response()->json([
            'data' => $this->ownedWebsite($request, $website),
        ]);
    }

    public function update(Request $request, int $website): JsonResponse
    {
        $websiteModel = $this->ownedWebsite($request, $website);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'base_url' => ['sometimes', 'required', 'string', 'max:512', new SafeExternalUrl()],
            'description' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', 'in:active,paused,archived'],
        ]);

        if (isset($validated['base_url'])) {
            $validated['domain'] = strtolower((string) parse_url($validated['base_url'], PHP_URL_HOST));
            $validated['base_url'] = rtrim($validated['base_url'], '/');
        }

        $websiteModel->update($validated);

        return response()->json([
            'data' => $websiteModel->fresh(),
        ]);
    }

    public function destroy(Request $request, int $website): JsonResponse
    {
        $websiteModel = $this->ownedWebsite($request, $website);
        $websiteModel->delete();

        return response()->json([
            'message' => 'Website deleted successfully.',
        ]);
    }
}
