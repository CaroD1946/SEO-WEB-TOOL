<?php

namespace App\Http\Controllers\Api;

use App\Services\GscInspectionService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Throwable;

class GscAuthController extends ApiController
{
    public function redirect(Request $request, GscInspectionService $gscService): JsonResponse
    {
        $authUrl = $gscService->buildAuthorizationUrl($request->user()->id);

        return response()->json([
            'auth_url' => $authUrl,
        ]);
    }

    public function callback(Request $request, GscInspectionService $gscService): JsonResponse|RedirectResponse
    {
        if ($request->filled('error')) {
            return response()->json([
                'message' => 'Google OAuth authorization was denied or failed.',
                'error' => $request->query('error'),
            ], 400);
        }

        $validated = $request->validate([
            'code' => ['required', 'string'],
            'state' => ['required', 'string'],
        ]);

        try {
            $connection = $gscService->handleCallback($validated['code'], $validated['state']);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'Google Search Console connected successfully.',
                'provider' => $connection->provider,
                'expires_at' => $connection->expires_at?->toIso8601String(),
            ]);
        }

        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/');

        return redirect()->away("{$frontendUrl}/index-checker?gsc=connected");
    }
}
