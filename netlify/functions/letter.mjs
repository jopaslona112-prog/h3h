import {notify} from '../lib/notify.mjs';
export default (request, context) => notify(request, context, 'letter');
export const config = {rateLimit:{windowLimit:4, windowSize:60, aggregateBy:['ip']}};
