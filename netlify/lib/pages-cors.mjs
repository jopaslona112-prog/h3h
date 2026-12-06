// Only the public Pages frontend may call public endpoints across origins.
export const PAGES_ORIGIN = 'https://jopaslona112-prog.github.io';
export function publicPages(handler, {kind = 'content', origin = PAGES_ORIGIN} = {}) {
  return async (request, context) => {
    const caller = request.headers.get('origin');
    const local = new URL(request.url).origin;
    if (!caller || caller === local) return handler(request, context);
    const target = new URL(request.url);
    if (caller !== origin || target.searchParams.get('admin') === '1') return new Response(null, {status:403});
    const method = kind === 'content' ? 'GET' : 'POST';
    const headers = {
      'Access-Control-Allow-Origin':origin,
      'Access-Control-Allow-Methods':method,
      'Access-Control-Allow-Headers':'Content-Type',
      'Vary':'Origin',
      'Cache-Control':'no-store'
    };
    if (request.method === 'OPTIONS') {
      if(request.headers.get('access-control-request-method') !== method) return new Response(null,{status:403});
      return new Response(null,{status:204,headers});
    }
    if(request.method !== method)return new Response(null,{status:403});
    // Origin is already validated above. Reuse existing same-origin validation and handlers.
    const safeHeaders = new Headers(request.headers);
    safeHeaders.set('origin',local);
    safeHeaders.set('sec-fetch-site','same-origin');
    safeHeaders.delete('cookie');
    safeHeaders.delete('authorization');
    const response = await handler(new Request(request,{headers:safeHeaders}),context);
    const result = new Response(response.body,response);
    for(const [key,value] of Object.entries(headers))result.headers.set(key,value);
    result.headers.delete('set-cookie');
    return result;
  };
}
