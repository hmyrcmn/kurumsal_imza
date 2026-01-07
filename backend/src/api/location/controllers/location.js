'use strict';

/**
 * location controller
 */

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::location.location', {
  async find(ctx) {
    // Cache headers - tarayıcı caching yapmasın
    ctx.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    ctx.set('Pragma', 'no-cache');
    ctx.set('Expires', '0');
    ctx.set('Surrogate-Control', 'no-store');
    
    // Published ve Draft verileri dahil et
    ctx.query.publicationState = 'live';
    ctx.query.populate = '*';
    
    return await super.find(ctx);
  }
});
