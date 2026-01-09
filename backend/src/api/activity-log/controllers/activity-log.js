'use strict';

/**
 * activity-log controller
 */

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::activity-log.activity-log', {
  async find(ctx) {
    // 🔍 DEBUG: Log endpoint access
    console.log('📋 [ActivityLog] GET /activity-logs');
    return await super.find(ctx);
  },

  async create(ctx) {
    // 🔍 DEBUG: Log creation attempt
    console.log('📝 [ActivityLog] POST /activity-logs');
    console.log('📨 Email:', ctx.request.body.data?.email);
    console.log('🎯 Action:', ctx.request.body.data?.action);
    
    try {
      const result = await super.create(ctx);
      console.log('✅ [ActivityLog] Activity logged successfully:', result.data?.id);
      return result;
    } catch (error) {
      console.error('❌ [ActivityLog] Logging error:', error.message);
      throw error;
    }
  },

  async logSignatureFromFrontend(ctx) {
    // 🔍 DEBUG: Frontend signature logging endpoint
    console.log('📱 [ActivityLog] POST /activity-logs/log-signature - Frontend logging');
    console.log('📨 Email:', ctx.request.body?.email);
    console.log('📝 Name/Surname:', ctx.request.body?.name, ctx.request.body?.surname);

    try {
      const ipAddress = ctx.request.ip || ctx.request.headers['x-forwarded-for'] || 'unknown';
      const userAgent = ctx.request.headers['user-agent'] || '';

      const activityLogService = strapi.service('api::activity-log.activity-log');
      const signatureService = strapi.service('api::signature.signature');
      
      console.log('🔧 [ActivityLog] Logging signature creation from frontend');
      console.log('🌐 IP Address:', ipAddress);

      // 1️⃣ ACTIVITY LOG DATA
      const logData = {
        action: 'SIGNATURE_CREATED',
        email: ctx.request.body?.email,
        emailPrefix: ctx.request.body?.emailPrefix,
        emailDomain: ctx.request.body?.emailDomain,
        name: ctx.request.body?.name,
        surname: ctx.request.body?.surname,
        jobTitle: ctx.request.body?.jobTitle,
        unit: ctx.request.body?.unit,
        location: ctx.request.body?.location,
        extension: ctx.request.body?.extension,
        mobilePhone: ctx.request.body?.mobilePhone,
        signatureId: ctx.request.body?.signatureId,
        details: {
          copiedToClipboard: ctx.request.body?.copiedToClipboard || true,
          frontend: true,
          timestamp: new Date().toISOString()
        },
        ipAddress: ipAddress,
        userAgent: userAgent,
        source: 'FRONTEND'
      };

      console.log('📊 [ActivityLog] Activity data to log:', {
        action: logData.action,
        email: logData.email,
        name: logData.name,
        surname: logData.surname,
        source: logData.source
      });

      // 2️⃣ SIGNATURE DATA - Create signature in backend
      console.log('🔧 [ActivityLog] Creating signature in backend database');
      const signatureData = {
        email: ctx.request.body?.email,
        name: ctx.request.body?.name,
        surname: ctx.request.body?.surname,
        extension: ctx.request.body?.extension,
        mobilePhone: ctx.request.body?.mobilePhone,
        // Relations to be populated by IDs if provided
        job_title: ctx.request.body?.jobTitleId,  // Will be set if ID provided
        unit: ctx.request.body?.unitId,           // Will be set if ID provided
        location: ctx.request.body?.locationId    // Will be set if ID provided
      };

      // Create signature
      let signatureResult = null;
      try {
        signatureResult = await strapi.documents('api::signature.signature').create({
          data: signatureData
        });
        console.log('✅ [ActivityLog] Signature created with ID:', signatureResult?.id);
        
        // Update logData with the created signature ID
        logData.signatureId = signatureResult?.id;
      } catch (sigError) {
        console.warn('⚠️ [ActivityLog] Signature creation failed:', sigError.message);
        // Continue with activity logging even if signature creation fails
      }

      // 3️⃣ LOG ACTIVITY
      const activityResult = await activityLogService.logActivity(logData);

      console.log('✅ [ActivityLog] Frontend signature logged successfully');

      ctx.body = {
        success: true,
        message: 'Activity and Signature logged successfully',
        data: {
          activity: activityResult,
          signature: signatureResult?.id || null
        }
      };
    } catch (error) {
      console.error('❌ [ActivityLog] Frontend logging error:', error.message);
      ctx.status = 500;
      ctx.body = {
        success: false,
        message: 'Logging failed',
        error: error.message
      };
    }
  },

  async getActivitiesByEmail(ctx) {
    // 🔍 DEBUG: Get activities endpoint
    const { email } = ctx.params;
    const limit = ctx.query.limit || 50;

    console.log('🔎 [ActivityLog] GET /activity-logs/email/:email');
    console.log('📨 Email:', email);
    console.log('📊 Limit:', limit);

    try {
      const activityLogService = strapi.service('api::activity-log.activity-log');
      const activities = await activityLogService.getActivitiesByEmail(email, parseInt(limit));

      console.log('✅ [ActivityLog] Found activities:', activities.length);

      ctx.body = {
        success: true,
        email: email,
        count: activities.length,
        data: activities
      };
    } catch (error) {
      console.error('❌ [ActivityLog] Get activities error:', error.message);
      ctx.status = 500;
      ctx.body = {
        success: false,
        message: 'Failed to fetch activities',
        error: error.message
      };
    }
  }
});

