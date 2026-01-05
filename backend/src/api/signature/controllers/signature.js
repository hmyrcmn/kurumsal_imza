'use strict';

/**
 * signature controller
 */

const { createCoreController } = require('@strapi/strapi').factories;

module.exports = createCoreController('api::signature.signature', {
  async create(ctx) {
    const user = ctx.state.user;
    const ipAddress = ctx.request.ip || ctx.ip || 'unknown';

    try {
      // Ana işlemi gerçekleştir
      const result = await super.create(ctx);

      // Activity log ekle
      if (result.data) {
        try {
          await strapi.service('api::activity-log.activity-log').logActivity({
            action: 'IMZA_OLUSTURULDU',
            description: `${user?.email || 'Unknown'} tarafından yeni imza oluşturuldu (${result.data.name} ${result.data.surname})`,
            userId: user?.id,
            userName: user?.username,
            userEmail: user?.email,
            entityType: 'signature',
            entityId: result.data.id,
            entityName: `${result.data.name} ${result.data.surname}`,
            ipAddress: ipAddress,
            statusCode: 201,
          });
        } catch (logError) {
          console.error('Activity log kaydı başarısız:', logError);
        }
      }

      return result;
    } catch (error) {
      // Hata durumunda log ekle
      try {
        await strapi.service('api::activity-log.activity-log').logActivity({
          action: 'IMZA_OLUSTUR_HATA',
          description: `İmza oluşturma hatası: ${error.message}`,
          userId: user?.id,
          userName: user?.username,
          userEmail: user?.email,
          entityType: 'signature',
          ipAddress: ipAddress,
          statusCode: 400,
        });
      } catch (logError) {
        console.error('Error log kaydı başarısız:', logError);
      }

      throw error;
    }
  },

  async update(ctx) {
    const user = ctx.state.user;
    const ipAddress = ctx.request.ip || ctx.ip || 'unknown';

    try {
      const result = await super.update(ctx);

      if (result.data) {
        try {
          await strapi.service('api::activity-log.activity-log').logActivity({
            action: 'IMZA_GUNCELLENDI',
            description: `${user?.email || 'Unknown'} tarafından imza güncellendi (${result.data.name} ${result.data.surname})`,
            userId: user?.id,
            userName: user?.username,
            userEmail: user?.email,
            entityType: 'signature',
            entityId: result.data.id,
            entityName: `${result.data.name} ${result.data.surname}`,
            ipAddress: ipAddress,
            statusCode: 200,
          });
        } catch (logError) {
          console.error('Activity log kaydı başarısız:', logError);
        }
      }

      return result;
    } catch (error) {
      try {
        await strapi.service('api::activity-log.activity-log').logActivity({
          action: 'IMZA_GUNCELLE_HATA',
          description: `İmza güncelleme hatası: ${error.message}`,
          userId: user?.id,
          userName: user?.username,
          userEmail: user?.email,
          entityType: 'signature',
          entityId: ctx.params.id,
          ipAddress: ipAddress,
          statusCode: 400,
        });
      } catch (logError) {
        console.error('Error log kaydı başarısız:', logError);
      }

      throw error;
    }
  },

  async delete(ctx) {
    const user = ctx.state.user;
    const ipAddress = ctx.request.ip || ctx.ip || 'unknown';

    try {
      const result = await super.delete(ctx);

      try {
        await strapi.service('api::activity-log.activity-log').logActivity({
          action: 'IMZA_SILINDI',
          description: `${user?.email || 'Unknown'} tarafından imza silindi`,
          userId: user?.id,
          userName: user?.username,
          userEmail: user?.email,
          entityType: 'signature',
          entityId: ctx.params.id,
          ipAddress: ipAddress,
          statusCode: 200,
        });
      } catch (logError) {
        console.error('Activity log kaydı başarısız:', logError);
      }

      return result;
    } catch (error) {
      try {
        await strapi.service('api::activity-log.activity-log').logActivity({
          action: 'IMZA_SIL_HATA',
          description: `İmza silme hatası: ${error.message}`,
          userId: user?.id,
          userName: user?.username,
          userEmail: user?.email,
          entityType: 'signature',
          entityId: ctx.params.id,
          ipAddress: ipAddress,
          statusCode: 400,
        });
      } catch (logError) {
        console.error('Error log kaydı başarısız:', logError);
      }

      throw error;
    }
  },
});
