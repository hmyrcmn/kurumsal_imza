'use strict';

/**
 * signature controller
 */

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::signature.signature', {
  async find(ctx) {
    // 🔍 DEBUG
    console.log('📋 [Signature] GET /signatures');
    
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
    // 🔍 DEBUG: Signature creation
    console.log('📝 [Signature] POST /signatures - Creating new signature');
    console.log('📨 Email:', ctx.request.body.data?.email);
    console.log('👤 Name/Surname:', ctx.request.body.data?.name, ctx.request.body.data?.surname);

    // job_title, unit, location'ları populate et (array format)
    if (!ctx.query.populate) {
      ctx.query.populate = ['job_title', 'unit', 'location'];
    }

    try {
      // Ana işlemi gerçekleştir
      const result = await super.create(ctx);
      
      // 🔍 DEBUG: Log the created signature
      console.log('✅ [Signature] Signature created with ID:', result.data?.id);
      console.log('📊 Created signature data:', {
        id: result.data?.id,
        email: result.data?.email,
        name: result.data?.name,
        surname: result.data?.surname
      });

      // 🔧 Activity Logging - Log this signature creation
      const activityLogService = strapi.service('api::activity-log.activity-log');
      if (activityLogService) {
        try {
          const ipAddress = ctx.request.ip || ctx.request.headers['x-forwarded-for'] || 'unknown';
          const userAgent = ctx.request.headers['user-agent'] || '';
          
          console.log('🔧 [Signature] Logging activity for signature creation');
          await activityLogService.logActivity({
            action: 'SIGNATURE_CREATED',
            email: result.data?.email,
            emailPrefix: result.data?.email?.split('@')[0],
            emailDomain: result.data?.email?.split('@')[1],
            name: result.data?.name,
            surname: result.data?.surname,
            jobTitle: result.data?.job_title?.titleTR || result.data?.job_title?.title,
            unit: result.data?.unit?.name,
            location: result.data?.location?.title,
            extension: result.data?.extension,
            mobilePhone: result.data?.mobilePhone,
            signatureId: result.data?.id,
            details: {
              createdAt: new Date().toISOString()
            },
            ipAddress: ipAddress,
            userAgent: userAgent,
            source: 'BACKEND'
          });
        } catch (logError) {
          console.error('❌ [Signature] Activity logging error:', logError.message);
          // Don't break signature creation if logging fails
        }
      }
      
      return result;
    } catch (error) {
      console.error('❌ [Signature] Creation error:', error.message);
      throw error;
    }
  },

  async update(ctx) {
    // 🔍 DEBUG: Signature update
    console.log('🔄 [Signature] PUT /signatures/:id - Updating signature');
    console.log('📨 Email:', ctx.request.body.data?.email);

    // unit, location'ları populate et (array format)
    if (!ctx.query.populate) {
      ctx.query.populate = ['job_title', 'unit', 'location'];
    }

    try {
      const result = await super.update(ctx);
      
      // 🔍 DEBUG: Log the updated signature
      console.log('✅ [Signature] Signature updated with ID:', result.data?.id);
      
      // 🔧 Activity Logging - Log this signature update
      const activityLogService = strapi.service('api::activity-log.activity-log');
      if (activityLogService) {
        try {
          const ipAddress = ctx.request.ip || ctx.request.headers['x-forwarded-for'] || 'unknown';
          const userAgent = ctx.request.headers['user-agent'] || '';
          
          console.log('🔧 [Signature] Logging activity for signature update');
          await activityLogService.logActivity({
            action: 'SIGNATURE_UPDATED',
            email: result.data?.email,
            emailPrefix: result.data?.email?.split('@')[0],
            emailDomain: result.data?.email?.split('@')[1],
            name: result.data?.name,
            surname: result.data?.surname,
            jobTitle: result.data?.job_title?.titleTR || result.data?.job_title?.title,
            unit: result.data?.unit?.name,
            location: result.data?.location?.title,
            extension: result.data?.extension,
            mobilePhone: result.data?.mobilePhone,
            signatureId: result.data?.id,
            details: {
              updatedAt: new Date().toISOString()
            },
            ipAddress: ipAddress,
            userAgent: userAgent,
            source: 'BACKEND'
          });
        } catch (logError) {
          console.error('❌ [Signature] Activity logging error:', logError.message);
        }
      }
      
      return result;
    } catch (error) {
      console.error('❌ [Signature] Update error:', error.message);
      throw error;
    }
  },

  async delete(ctx) {
    // 🔍 DEBUG: Signature deletion
    console.log('🗑️ [Signature] DELETE /signatures/:id - Deleting signature');

    // unit, location'ları populate et (array format)
    if (!ctx.query.populate) {
      ctx.query.populate = ['job_title', 'unit', 'location'];
    }

    try {
      const result = await super.delete(ctx);
      console.log('✅ [Signature] Signature deleted');
      
      // 🔧 Activity Logging - Log this signature deletion
      const activityLogService = strapi.service('api::activity-log.activity-log');
      if (activityLogService) {
        try {
          const ipAddress = ctx.request.ip || ctx.request.headers['x-forwarded-for'] || 'unknown';
          const userAgent = ctx.request.headers['user-agent'] || '';
          
          console.log('🔧 [Signature] Logging activity for signature deletion');
          await activityLogService.logActivity({
            action: 'SIGNATURE_DELETED',
            email: result.data?.email,
            emailPrefix: result.data?.email?.split('@')[0],
            emailDomain: result.data?.email?.split('@')[1],
            name: result.data?.name,
            surname: result.data?.surname,
            signatureId: result.data?.id,
            details: {
              deletedAt: new Date().toISOString()
            },
            ipAddress: ipAddress,
            userAgent: userAgent,
            source: 'BACKEND'
          });
        } catch (logError) {
          console.error('❌ [Signature] Activity logging error:', logError.message);
        }
      }
      
      return result;
    } catch (error) {
      console.error('❌ [Signature] Delete error:', error.message);
      throw error;
    }
  },
});
