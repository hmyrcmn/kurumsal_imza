'use strict';

/**
 * activity-log service
 */

const { createCoreService } = require('@strapi/strapi').factories;

module.exports = createCoreService('api::activity-log.activity-log', {
  async logActivity(data) {
    try {
      const activityLog = await strapi.entityService.create('api::activity-log.activity-log', {
        data: {
          action: data.action,
          description: data.description,
          userId: data.userId,
          userName: data.userName,
          userEmail: data.userEmail,
          entityType: data.entityType,
          entityId: data.entityId,
          entityName: data.entityName,
          ipAddress: data.ipAddress,
          statusCode: data.statusCode,
          timestamp: new Date(),
        },
      });

      return activityLog;
    } catch (error) {
      console.error('Activity log kaydı başarısız:', error);
      throw error;
    }
  },

  async getActivityLogs(filters = {}) {
    try {
      const logs = await strapi.entityService.findMany('api::activity-log.activity-log', {
        filters,
        sort: { createdAt: 'desc' },
      });

      return logs;
    } catch (error) {
      console.error('Activity log alınamadı:', error);
      throw error;
    }
  },

  async getActivityLogsByUser(userId) {
    try {
      return await this.getActivityLogs({ userId: { $eq: userId } });
    } catch (error) {
      console.error('Kullanıcı activity log\'u alınamadı:', error);
      throw error;
    }
  },

  async getActivityLogsByEntity(entityType, entityId) {
    try {
      return await this.getActivityLogs({
        entityType: { $eq: entityType },
        entityId: { $eq: entityId },
      });
    } catch (error) {
      console.error('Entity activity log\'u alınamadı:', error);
      throw error;
    }
  },
});
