'use strict';

/**
 * unit controller
 */

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::unit.unit', {
  async find(ctx) {
    // Cache headers - tarayıcı caching yapmasın
    ctx.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    ctx.set('Pragma', 'no-cache');
    ctx.set('Expires', '0');
    ctx.set('Surrogate-Control', 'no-store');
    
    // Her zaman veritabanından fresh veri al
    return await super.find(ctx);
  }
});
