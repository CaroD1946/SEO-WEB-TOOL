<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('broken_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('website_id')->constrained('websites')->cascadeOnDelete();
            $table->foreignUuid('audit_job_id')->nullable()->constrained('audit_jobs')->nullOnDelete();
            $table->text('source_url');
            $table->text('target_url');
            $table->unsignedSmallInteger('http_status')->nullable();
            $table->string('link_type', 16)->default('internal');
            $table->string('issue_type', 64)->default('broken_link');
            $table->string('severity', 20)->default('critical');
            $table->timestamps();

            $table->index(['website_id', 'severity']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('broken_links');
    }
};
