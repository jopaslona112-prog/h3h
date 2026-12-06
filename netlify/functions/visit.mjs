import {notify} from '../lib/notify.mjs';
export default (request, context) => notify(request, context, 'visit');
export const config = {rateLimit:{windowLimit:8, windowSize:60, aggregateBy:['ip']}};
