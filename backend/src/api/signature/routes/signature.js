'use strict';

/**
 * signature router
 */

const { createCoreRouter } = require('@strapi/strapi').factories;

module.exports = createCoreRouter('api::signature.signature', {
  only: ['find', 'findOne', 'create', 'update', 'delete'],
  config: {
    create: {
      auth: false
    },
    find: {
      auth: false
    },
    findOne: {
      auth: false
    }
  }
});


