'use strict';
const ActiveDirectory = require('activedirectory2');

module.exports = {
  async login(ctx) {
    console.log("--- [STRAPI] ADIM 1: İstek Geldi ---");
    const { email, password } = ctx.request.body;

    const config = {
      url: process.env.LDAP_URL, // ldaps://172.176.0.20
      baseDN: process.env.LDAP_BASE_DN,
      connectTimeout: 10000, // Süreyi 10 saniyeye çıkardık
      // KRİTİK EKLEME: Sertifika hatalarını görmezden gel (Kurumsal ağlarda şarttır)
      tlsOptions: {
        rejectUnauthorized: false
      }
    };

    let username = email.includes('@') ? email : `${email}@${process.env.LDAP_DOMAIN}`;
    console.log(`--- [STRAPI] ADIM 2: Bağlanılıyor... URL: ${config.url}`);

    const ad = new ActiveDirectory(config);

    try {
      console.log("--- [STRAPI] ADIM 3: Kimlik Doğrulanıyor...");
      const auth = await new Promise((res, rej) => {
        ad.authenticate(username, password, (err, auth) => {
          if (err) return rej(err);
          res(auth);
        });
      });

      if (!auth) return ctx.unauthorized('Hatalı şifre.');

      const ldapUser = await new Promise((res, rej) => {
        ad.findUser(username, (err, user) => {
          if (err || !user) return rej(new Error('Kullanıcı bulunamadı.'));
          res(user);
        });
      });

      console.log("--- [STRAPI] BAŞARILI! ---");
      return {
        success: true,
        user: {
          name: ldapUser.givenName || '',
          surname: ldapUser.sn || '',
          email: ldapUser.mail || email,
          title: ldapUser.title || '',
          unit: ldapUser.department || '',
          phone: ldapUser.telephoneNumber || ''
        }
      };

    } catch (err) {
      console.log("--- [STRAPI] HATA DETAYI:", err.message);
      
      // Hata türüne göre uygun mesaj göster
      if (err.message && err.message.includes('timeout')) {
        return ctx.unauthorized('LDAP Sunucusuna bağlanılamadı (Zaman aşımı). Lütfen VPN kontrol edin.');
      } else if (err.message && err.message.includes('authentication')) {
        return ctx.unauthorized('Hatalı kullanıcı adı veya şifre.');
      } else if (err.message && err.message.includes('Kullanıcı bulunamadı')) {
        return ctx.unauthorized('Bu kullanıcı LDAP sisteminde kayıtlı değildir.');
      } else {
        return ctx.unauthorized(`LDAP hatası: ${err.message || 'Bilinmeyen hata'}`);
      }
    }
  },
};