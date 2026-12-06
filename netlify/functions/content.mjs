import {publicPages} from '../lib/pages-cors.mjs';
import {getStore} from '@netlify/blobs';
import {createContentHandler} from '../lib/content.mjs';

const handler = createContentHandler({getStore});
export default publicPages(request => handler(request));
