'use strict';

/**
 * Custom activity log routes
 */

module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/activity-logs/log-signature',
      handler: 'api::activity-log.activity-log.logSignatureFromFrontend',
      config: {
        auth: false,
        policies: []
      }
    },
    {
      method: 'GET',
      path: '/activity-logs/email/:email',
      handler: 'api::activity-log.activity-log.getActivitiesByEmail',
      config: {
        auth: false,
        policies: []
      }
    }
  ]
};
