<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pagespeed_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('website_id')->constrained('websites')->cascadeOnDelete();
            $table->foreignUuid('audit_job_id')->nullable()->constrained('audit_jobs')->nullOnDelete();
            $table->text('target_url');
            $table->string('strategy', 16)->default('mobile');
            $table->unsignedTinyInteger('performance_score')->default(0);
            $table->unsignedTinyInteger('accessibility_score')->default(0);
            $table->unsignedTinyInteger('best_practices_score')->default(0);
            $table->unsignedTinyInteger('seo_score')->default(0);
            $table->double('lcp_ms')->nullable();
            $table->double('inp_ms')->nullable();
            $table->double('cls')->nullable();
            $table->double('fcp_ms')->nullable();
            $table->double('ttfb_ms')->nullable();
            $table->jsonb('opportunities')->nullable();
            $table->jsonb('diagnostics')->nullable();
            $table->jsonb('raw_payload')->nullable();
            $table->timestamp('measured_at');
            $table->timestamps();

            $table->index(['website_id', 'strategy', 'measured_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pagespeed_reports');
    }
};
