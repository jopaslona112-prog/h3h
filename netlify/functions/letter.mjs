import {publicPages} from '../lib/pages-cors.mjs';
import {notify} from '../lib/notify.mjs';
export default publicPages((request, context) => notify(request, context, 'letter'), {kind:'letter'});
export const config = {rateLimit:{windowLimit:4, windowSize:60, aggregateBy:['ip']}};
