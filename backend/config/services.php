<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'google_psi' => [
        'api_key' => env('GOOGLE_PAGESPEED_API_KEY'),
        'endpoint' => 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed',
    ],

    'google_gsc' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect_uri' => env('GOOGLE_REDIRECT_URI', 'http://localhost:8000/api/auth/gsc/callback'),
        'auth_url' => 'https://accounts.google.com/o/oauth2/v2/auth',
        'token_url' => 'https://oauth2.googleapis.com/token',
        'inspection_url' => 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
        'sites_url' => 'https://www.googleapis.com/webmasters/v3/sites',
        'scope' => 'https://www.googleapis.com/auth/webmasters.readonly',
    ],

    'python_engine' => [
        'url' => rtrim((string) env('PYTHON_ENGINE_URL', 'http://127.0.0.1:8001'), '/'),
        'secret' => env('INTERNAL_ENGINE_SECRET', ''),
        'timeout' => (int) env('PYTHON_ENGINE_TIMEOUT', 60),
    ],

    'serp' => [
        'api_key' => env('SERP_API_KEY', ''),
        'api_url' => env('SERP_API_URL', 'https://google.serper.dev/search'),
    ],

];
