'use strict';

/**
 * job-title controller
 */

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::job-title.job-title', {
  async find(ctx) {
    // Cache headers - tarayıcı caching yapmasın
    ctx.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    ctx.set('Pragma', 'no-cache');
    ctx.set('Expires', '0');
    ctx.set('Surrogate-Control', 'no-store');
    
    // Published ve Draft verileri dahil et
    ctx.query.publicationState = 'live';
    ctx.query.populate = '*';
    
    const result = await super.find(ctx);
    
    // "belirtilmemiş" veya boş titleTR olanları filtrele
    if (result.data && Array.isArray(result.data)) {
      result.data = result.data.filter(item => {
        const title = item.attributes?.titleTR || item.titleTR || '';
        return title.trim() !== '' && 
               title.toLowerCase() !== 'belirtilmemiş' && 
               title.toLowerCase() !== 'unspecified';
      });
    }
    
    return result;
  }
});
