import {onRequest,verifyGoogle} from './functions/api/workbook.js';

import {access} from './functions/api/access.js';

import {session} from './functions/api/session.js';

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/session') {
      try{return await session(request,env,verifyGoogle)}
      catch{return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}})}
    }
    if (path === '/api/access') return access(request, env);
    if (path === '/api/workbook') return onRequest({request, env});
    if (path.startsWith('/api/')) return new Response(null, {status: 404});
    return env.ASSETS.fetch(request);
  }
};

