import {publicPages} from '../lib/pages-cors.mjs';
import {notify} from '../lib/notify.mjs';
export default publicPages((request, context) => notify(request, context, 'visit'), {kind:'visit'});
export const config = {rateLimit:{windowLimit:8, windowSize:60, aggregateBy:['ip']}};
