'use strict';

/**
 * activity-log router
 */

const { createCoreRouter } = require('@strapi/strapi').factories;

// Create a factory function to return both routes object and custom routes
module.exports = ({ strapi }) => {
  const defaultRouter = createCoreRouter('api::activity-log.activity-log', {
    only: ['find', 'findOne', 'create', 'update', 'delete']
  });

  return {
    ...defaultRouter,
    routes: [
      ...(defaultRouter.routes || []),
      {
        method: 'POST',
        path: '/activity-logs/log-signature',
        handler: 'api::activity-log.activity-log.logSignatureFromFrontend',
        config: {
          auth: false
        }
      },
      {
        method: 'GET',
        path: '/activity-logs/email/:email',
        handler: 'api::activity-log.activity-log.getActivitiesByEmail',
        config: {
          auth: false
        }
      }
    ]
  };
};

