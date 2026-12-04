import { archiveApi } from '../server/api.mjs';

/** Serves the curl API (server/api.mjs) from the Vite dev and preview servers. */
export default function archiveApiPlugin() {
    const handler = archiveApi();
    return {
        name: 'archive-api',
        configureServer(server) { server.middlewares.use(handler); },
        configurePreviewServer(server) { server.middlewares.use(handler); },
    };
}
