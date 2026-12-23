import {createHandler} from '../server/handler.js';
import {redisStore} from '../server/store.js';
import '../public/designs.js';

export default {fetch:createHandler({
  store:redisStore(process.env),
  config:globalThis.PickTwoPoll
})};
