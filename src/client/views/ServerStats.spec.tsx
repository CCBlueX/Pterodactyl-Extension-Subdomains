import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { queryClient } from '@pterodactyl/sdk';
import { createTestServer, renderView, type RenderedView } from '@pterodactyl/sdk/testing';
import { getSubdomains, type Allocation, type ServerSubdomains, type SubdomainRecord } from '../api';
import { setConfig } from '../config';
import ServerStats, { primaryHostname } from './ServerStats';

const testState = vi.hoisted(() => ({
    identifier: 'a1b2c3d4',
    canRead: true,
}));

vi.mock('../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../api')>()),
    getSubdomains: vi.fn(),
}));

vi.mock('@pterodactyl/sdk', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@pterodactyl/sdk')>();

    return {
        ...actual,
        useCurrentServer: (select?: (server: ReturnType<typeof createTestServer>) => unknown) => {
            if (testState.identifier === '') {
                return undefined;
            }
            const server = createTestServer({ identifier: testState.identifier });

            return select ? select(server) : server;
        },
        useServerPermission: () => testState.canRead,
    };
});

const allocations: Allocation[] = [
    { id: 10, label: '203.0.113.10:25565', primary: true },
    { id: 11, label: '203.0.113.10:8100', primary: false },
];

const record = (changes: Partial<SubdomainRecord> = {}): SubdomainRecord => ({
    id: 1,
    name: 'play',
    hostname: 'play.example.com',
    domain: 'example.com',
    domain_id: 1,
    target: '203.0.113.10',
    port: 25565,
    allocation_id: null,
    allocation: null,
    allocation_missing: false,
    fallback_from: null,
    note: null,
    srv: false,
    proxied: false,
    error: null,
    created_at: null,
    ...changes,
});

const response = (records: SubdomainRecord[]): ServerSubdomains => ({
    records,
    domains: [{ id: 1, name: 'example.com', naming: 'custom', random: false, preview: null, allow_proxy: true }],
    allocations,
    limit: 3,
});

let rendered: RenderedView | undefined;

afterEach(() => {
    rendered?.unmount();
    rendered = undefined;
    cleanup();
    queryClient.clear();
    setConfig({});
    testState.identifier = 'a1b2c3d4';
    testState.canRead = true;
    vi.clearAllMocks();
});

function renderStats(records: SubdomainRecord[]) {
    vi.mocked(getSubdomains).mockResolvedValue(response(records));
    rendered = renderView('server.stats', {
        themes: [{ views: { 'server.stats': ServerStats } }],
        prefix: 'sub',
        fixture: 'running',
    });
}

test('picks the primary non-proxied subdomain over proxied, secondary and errored ones', () => {
    expect(primaryHostname([], allocations)).toBeNull();

    // BlueMap ("map") sorts alphabetically ahead of "play", but "play" is non-proxied on the primary allocation.
    expect(
        primaryHostname(
            [
                record({ id: 1, name: 'map', hostname: 'map.example.com', allocation_id: 11, proxied: true }),
                record({ id: 2, name: 'alt', hostname: 'alt.example.com', allocation_id: 11, proxied: false }),
                record({ id: 3, name: 'play', hostname: 'play.example.com', allocation_id: 10, proxied: false }),
            ],
            allocations
        )
    ).toBe('play.example.com');

    // Falls back to non-proxied secondary before proxied records.
    expect(
        primaryHostname(
            [
                record({ id: 1, name: 'map', hostname: 'map.example.com', allocation_id: null, proxied: true }),
                record({ id: 2, name: 'alt', hostname: 'alt.example.com', allocation_id: 11, proxied: false }),
            ],
            allocations
        )
    ).toBe('alt.example.com');

    // Falls back to the first proxied subdomain when only proxied ones exist.
    expect(primaryHostname([record({ id: 1, name: 'web', hostname: 'web.example.com', proxied: true })], allocations)).toBe('web.example.com');

    // Prefers healthy records over errored ones.
    expect(
        primaryHostname(
            [
                record({ id: 1, name: 'broken', hostname: 'broken.example.com', allocation_id: null, error: 'Cloudflare timeout' }),
                record({ id: 2, name: 'map', hostname: 'map.example.com', allocation_id: 11, proxied: true }),
            ],
            allocations
        )
    ).toBe('map.example.com');
});

test('shows the primary subdomain in the console Address card', async () => {
    renderStats([
        record({ id: 1, name: 'map', hostname: 'map.example.com', allocation_id: 11, proxied: true }),
        record({ id: 2, name: 'play', hostname: 'play.example.com', allocation_id: null, srv: true, proxied: false }),
    ]);

    expect(await screen.findByText('play.example.com')).toBeTruthy();
    expect(screen.queryByText('203.0.113.10:25565')).toBeNull();
    expect(getSubdomains).toHaveBeenCalledWith('a1b2c3d4');
});

test('keeps the default IP and port when show_in_console is disabled', async () => {
    setConfig({ show_in_console: false });
    renderStats([record()]);

    expect(await screen.findByText('203.0.113.10:25565')).toBeTruthy();
    expect(screen.queryByText('play.example.com')).toBeNull();
    expect(getSubdomains).not.toHaveBeenCalled();
});

test('keeps the default IP and port without read permission or when no subdomains exist', async () => {
    testState.canRead = false;
    renderStats([record()]);

    expect(await screen.findByText('203.0.113.10:25565')).toBeTruthy();
    expect(getSubdomains).not.toHaveBeenCalled();

    testState.canRead = true;
    queryClient.clear();
    renderStats([]);

    await waitFor(() => expect(getSubdomains).toHaveBeenCalledWith('a1b2c3d4'));
    expect(screen.getByText('203.0.113.10:25565')).toBeTruthy();
});
