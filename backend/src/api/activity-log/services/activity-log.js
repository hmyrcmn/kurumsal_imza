'use strict';

/**
 * activity-log service
 */

const { createCoreService } = require('@strapi/strapi').factories;

module.exports = createCoreService('api::activity-log.activity-log', {
  async logActivity(data) {
    // 🔍 DEBUG: Activity logging
    console.log('🔧 [ActivityLog Service] logActivity called');
    console.log('📊 Activity Data:', {
      action: data.action,
      email: data.email,
      name: data.name,
      surname: data.surname,
      source: data.source || 'FRONTEND'
    });

    try {
      const entry = await strapi.documents('api::activity-log.activity-log').create({
        data: {
          action: data.action || 'SIGNATURE_CREATED',
          email: data.email,
          emailPrefix: data.emailPrefix,
          emailDomain: data.emailDomain,
          name: data.name,
          surname: data.surname,
          jobTitle: data.jobTitle,
          unit: data.unit,
          location: data.location,
          extension: data.extension,
          mobilePhone: data.mobilePhone,
          signatureId: data.signatureId,
          details: data.details || {},
          userAgent: data.userAgent,
          ipAddress: data.ipAddress,
          source: data.source || 'FRONTEND',
          timestamp: new Date()
        }
      });

      console.log('✅ [ActivityLog Service] Activity logged with ID:', entry.id);
      return entry;
    } catch (error) {
      console.error('❌ [ActivityLog Service] Error logging activity:', error.message);
      // Don't throw - logging should not break the main flow
      return null;
    }
  },

  async getActivitiesByEmail(email, limit = 50) {
    console.log('🔎 [ActivityLog Service] Fetching activities for email:', email);
    
    try {
      const entries = await strapi.documents('api::activity-log.activity-log').findMany({
        filters: {
          email: {
            $eq: email
          }
        },
        pagination: {
          limit: limit
        },
        sort: [{ timestamp: 'desc' }]
      });

      console.log(`✅ [ActivityLog Service] Found ${entries.length} activities for ${email}`);
      return entries;
    } catch (error) {
      console.error('❌ [ActivityLog Service] Error fetching activities:', error.message);
      return [];
    }
  }
});
