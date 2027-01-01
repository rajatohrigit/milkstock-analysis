import {onRequest} from './functions/api/workbook.js';

import {access} from './functions/api/access.js';

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/access') return access(request, env);
    if (path === '/api/workbook') return onRequest({request, env});
    if (path.startsWith('/api/')) return new Response(null, {status: 404});
    return env.ASSETS.fetch(request);
  }
};

