<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('crawled_pages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('website_id')->constrained('websites')->cascadeOnDelete();
            $table->foreignUuid('audit_job_id')->nullable()->constrained('audit_jobs')->nullOnDelete();
            $table->text('url');
            $table->string('url_hash', 64);
            $table->unsignedSmallInteger('http_status')->nullable();
            $table->string('title', 512)->nullable();
            $table->text('meta_description')->nullable();
            $table->string('h1', 512)->nullable();
            $table->text('canonical_url')->nullable();
            $table->unsignedInteger('word_count')->default(0);
            $table->unsignedTinyInteger('seo_score')->nullable();
            $table->unsignedInteger('issues_count')->default(0);
            $table->boolean('is_indexable')->default(true);
            $table->unsignedInteger('load_time_ms')->nullable();
            $table->jsonb('audit_data')->nullable();
            $table->timestamp('crawled_at')->nullable();
            $table->timestamps();

            $table->index(['website_id', 'url_hash']);
            $table->index(['website_id', 'http_status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('crawled_pages');
    }
};
