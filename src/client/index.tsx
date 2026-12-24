import './styles.css';
import { useQuery } from '@tanstack/react-query';
import { definePterodactylExtension, type ScreenContext } from '@pterodactyl/sdk';
import { getSubdomains, keys } from './api';
import BuildLimit from './components/BuildLimit';
import { setConfig } from './config';
import ServerStats from './views/ServerStats';

// No tab until the server may use a domain, unless it still has subdomains.
function useHasDomains({ server }: ScreenContext): boolean {
    const identifier = server?.attributes.identifier ?? '';
    const subdomains = useQuery({ queryKey: keys.server(identifier), queryFn: () => getSubdomains(identifier), enabled: identifier !== '', retry: false });

    return (subdomains.data?.domains.length ?? 0) > 0 || (subdomains.data?.records.length ?? 0) > 0;
}

export default definePterodactylExtension({
    setup({ config, screens, slots, views }) {
        setConfig(config);

        screens.register('subdomains', () => import('./screens/SubdomainsScreen'), { visible: useHasDomains });
        screens.register('admin', () => import('./screens/AdminScreen'));
        screens.register('server-tab', () => import('./screens/ServerTab'));
        screens.register('egg-tab', () => import('./screens/EggTab'));
        slots.register('panel.servers.detail.build.after', BuildLimit);
        views.override('server.stats', ServerStats);
    },
});
