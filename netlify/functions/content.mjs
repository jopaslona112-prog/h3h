import {getStore} from '@netlify/blobs';
import {createContentHandler} from '../lib/content.mjs';

const handler = createContentHandler({getStore});
export default request => handler(request);
