'use strict';

/**
 * activity-log controller
 */

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::activity-log.activity-log', {
  async find(ctx) {
    // Activity log'ları listele
    return await super.find(ctx);
  },

  async findOne(ctx) {
    // Belirli bir activity log'u getir
    return await super.findOne(ctx);
  },
});
