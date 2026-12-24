import { useQuery } from '@tanstack/react-query';
import { useCurrentServer, useServerPermission } from '@pterodactyl/sdk';
import type { ViewProps } from '@pterodactyl/sdk/theme';
import { getSubdomains, keys, type Allocation, type SubdomainRecord } from '../api';
import { showInConsole } from '../config';

/** Picks the subdomain to show in the console Address card, preferring healthy, non-proxied primary-allocation records. */
export function primaryHostname(records: SubdomainRecord[], allocations: Allocation[]): string | null {
    if (records.length === 0) {
        return null;
    }

    const healthy = records.filter((record) => record.error === null);
    const pool = healthy.length > 0 ? healthy : records;
    const primaryAllocationId = allocations.find((allocation) => allocation.primary)?.id ?? null;
    const onPrimary = (record: SubdomainRecord) =>
        record.allocation_id === null || (primaryAllocationId !== null && record.allocation_id === primaryAllocationId);

    const chosen =
        pool.find((record) => !record.proxied && onPrimary(record)) ?? pool.find((record) => !record.proxied) ?? pool[0];

    return chosen?.hostname ?? null;
}

/** Shows the server's primary subdomain in the console's Address stat card while keeping every theme's layout intact. */
export default function ServerStats({ model, Default }: ViewProps<'server.stats'>) {
    const enabled = showInConsole();
    const identifier = useCurrentServer((server) => server.attributes.identifier) ?? '';
    const canRead = useServerPermission('ext.subdomains.read');
    const subdomains = useQuery({
        queryKey: keys.server(identifier),
        queryFn: () => getSubdomains(identifier),
        enabled: enabled && identifier !== '' && canRead,
        retry: false,
    });

    const hostname = enabled && subdomains.data ? primaryHostname(subdomains.data.records, subdomains.data.allocations) : null;

    return <Default model={hostname ? { ...model, address: hostname } : model} />;
}
