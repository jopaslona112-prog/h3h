import {getStore} from '@netlify/blobs';
import {createMediaHandler} from '../lib/media.mjs';

const handler = createMediaHandler({getStore});
export default request => handler(request);
export const config = {rateLimit: {windowLimit: 60, windowSize: 60, aggregateBy: ['ip']}};
