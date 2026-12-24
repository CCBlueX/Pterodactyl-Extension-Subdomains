<?php

declare(strict_types=1);

namespace Subdomains\Tests\Unit\Dns;

use PHPUnit\Framework\TestCase;
use Subdomains\Dns\Providers;

final class ProvidersTest extends TestCase
{
    public function test_only_cloudflare_supports_proxy(): void
    {
        $this->assertTrue(Providers::supportsProxy('cloudflare'));
        $this->assertFalse(Providers::supportsProxy('bunny'));
        $this->assertFalse(Providers::supportsProxy('powerdns'));
        $this->assertFalse(Providers::supportsProxy('unknown'));
    }

    public function test_proxy_problem_rejects_non_cloudflare_and_disabled_domains(): void
    {
        $this->assertNull(Providers::proxyProblem('cloudflare', true, 'example.com'));
        $this->assertSame('Cloudflare proxy is not enabled on example.com.', Providers::proxyProblem('cloudflare', false, 'example.com'));
        $this->assertSame('Cloudflare proxy is only available on Cloudflare domains.', Providers::proxyProblem('bunny', true, 'example.com'));
        $this->assertSame('Cloudflare proxy is only available on Cloudflare domains.', Providers::proxyProblem('bunny', false, 'example.com'));
        $this->assertSame('Cloudflare proxy is only available on Cloudflare domains.', Providers::proxyProblem('powerdns', true, 'example.com'));
        $this->assertSame('Cloudflare proxy is only available on Cloudflare domains.', Providers::proxyProblem('powerdns', false, 'example.com'));
    }
}
