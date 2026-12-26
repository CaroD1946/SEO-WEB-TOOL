<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BrokenLink extends Model
{
    protected $fillable = [
        'website_id',
        'audit_job_id',
        'source_url',
        'target_url',
        'http_status',
        'link_type',
        'issue_type',
        'severity',
    ];

    protected function casts(): array
    {
        return [
            'http_status' => 'integer',
        ];
    }

    public function website(): BelongsTo
    {
        return $this->belongsTo(Website::class);
    }
}
