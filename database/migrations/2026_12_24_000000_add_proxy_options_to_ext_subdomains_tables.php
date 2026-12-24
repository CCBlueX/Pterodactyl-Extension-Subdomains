<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Per-subdomain Cloudflare proxy toggle for HTTP/HTTPS services (such as BlueMap) and per-domain proxy control.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ext_subdomains_domains', function (Blueprint $table): void {
            $table->boolean('allow_proxy')->default(true)->after('naming_length');
        });

        DB::table('ext_subdomains_domains')->where('provider', '!=', 'cloudflare')->update(['allow_proxy' => false]);

        Schema::table('ext_subdomains_records', function (Blueprint $table): void {
            $table->boolean('proxied')->default(false)->after('note');
        });
    }

    public function down(): void
    {
        Schema::table('ext_subdomains_records', function (Blueprint $table): void {
            $table->dropColumn('proxied');
        });

        Schema::table('ext_subdomains_domains', function (Blueprint $table): void {
            $table->dropColumn('allow_proxy');
        });
    }
};
