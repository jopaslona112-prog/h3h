import {getStore} from '@netlify/blobs';
import {createAdminAuth} from '../lib/admin-auth.mjs';

const handler = createAdminAuth({getStore});
export default (request, context) => handler(request, context);
export const config = {rateLimit: {windowLimit: 12, windowSize: 60, aggregateBy: ['ip']}};
