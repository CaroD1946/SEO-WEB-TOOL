<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Website;
use Illuminate\Http\Request;

abstract class ApiController extends Controller
{
    protected function ownedWebsite(Request $request, int $websiteId): Website
    {
        $website = Website::findOrFail($websiteId);
        abort_unless($website->user_id === $request->user()->id, 403, 'You do not own this website.');

        return $website;
    }
}
