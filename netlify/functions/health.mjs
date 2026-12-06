import {notify} from '../lib/notify.mjs';
export default (request, context) => notify(request, context, 'health');
