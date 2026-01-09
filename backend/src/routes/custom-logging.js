'use strict';

/**
 * Custom logging routes for frontend activity tracking
 */

module.exports = [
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
];

