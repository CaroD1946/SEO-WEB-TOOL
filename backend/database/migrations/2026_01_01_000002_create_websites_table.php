<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('websites', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('domain', 255);
            $table->string('base_url', 512);
            $table->text('description')->nullable();
            $table->unsignedTinyInteger('seo_score')->nullable();
            $table->unsignedInteger('total_pages')->default(0);
            $table->unsignedInteger('indexed_pages')->default(0);
            $table->timestamp('last_audit_at')->nullable();
            $table->string('status', 32)->default('active');
            $table->timestamps();

            $table->unique(['user_id', 'domain']);
            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('websites');
    }
};
