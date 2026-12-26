<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PageSpeedReport extends Model
{
    protected $table = 'pagespeed_reports';

    protected $fillable = [
        'website_id',
        'audit_job_id',
        'target_url',
        'strategy',
        'performance_score',
        'accessibility_score',
        'best_practices_score',
        'seo_score',
        'lcp_ms',
        'inp_ms',
        'cls',
        'fcp_ms',
        'ttfb_ms',
        'opportunities',
        'diagnostics',
        'raw_payload',
        'measured_at',
    ];

    protected function casts(): array
    {
        return [
            'performance_score' => 'integer',
            'accessibility_score' => 'integer',
            'best_practices_score' => 'integer',
            'seo_score' => 'integer',
            'lcp_ms' => 'float',
            'inp_ms' => 'float',
            'cls' => 'float',
            'fcp_ms' => 'float',
            'ttfb_ms' => 'float',
            'opportunities' => 'array',
            'diagnostics' => 'array',
            'raw_payload' => 'array',
            'measured_at' => 'datetime',
        ];
    }

    public function website(): BelongsTo
    {
        return $this->belongsTo(Website::class);
    }
}
