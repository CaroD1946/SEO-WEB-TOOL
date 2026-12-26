<?php

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', 'http://localhost:5173,https://carodlibrary.id.vn,https://www.carodlibrary.id.vn'))
    ))),
    'allowed_origins_patterns' => [
        '#^https://.*\.vercel\.app$#',
        '#^https://([a-z0-9-]+\.)?carodlibrary\.id\.vn$#',
    ],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => false,
];
