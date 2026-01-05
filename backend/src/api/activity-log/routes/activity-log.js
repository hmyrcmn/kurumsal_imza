'use strict';

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/activity-logs',
      handler: 'api::activity-log.activity-log.find',
    },
    {
      method: 'GET',
      path: '/activity-logs/:id',
      handler: 'api::activity-log.activity-log.findOne',
    },
  ],
};
