'use strict';

/**
 * signature controller
 */

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::signature.signature', {
  async find(ctx) {
    // Cache headers - tarayıcı caching yapmasın
    ctx.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    ctx.set('Pragma', 'no-cache');
    ctx.set('Expires', '0');
    ctx.set('Surrogate-Control', 'no-store');

    // job_title, unit, location'ları populate et (array format)
    if (!ctx.query.populate) {
      ctx.query.populate = ['job_title', 'unit', 'location'];
    }

    return await super.find(ctx);
  },

  async create(ctx) {
    // job_title, unit, location'ları populate et (array format)
    if (!ctx.query.populate) {
      ctx.query.populate = ['job_title', 'unit', 'location'];
    }

    try {
      // Ana işlemi gerçekleştir
      const result = await super.create(ctx);
      return result;
    } catch (error) {
      throw error;
    }
  },

  async update(ctx) {
    // unit, location'ları populate et (array format)
    if (!ctx.query.populate) {
      ctx.query.populate = ['job_title', 'unit', 'location'];
    }

    try {
      const result = await super.update(ctx);
      return result;
    } catch (error) {
      throw error;
    }
  },

  async delete(ctx) {
    // unit, location'ları populate et (array format)
    if (!ctx.query.populate) {
      ctx.query.populate = ['job_title', 'unit', 'location'];
    }

    try {
      const result = await super.delete(ctx);
      return result;
    } catch (error) {
      throw error;
    }
  },
});
