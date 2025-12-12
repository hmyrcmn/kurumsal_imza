import ActiveDirectory from 'activedirectory2';
import { fail } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

export const actions = {
	// Frontend'den 'ldapLogin' adıyla buraya istek atacağız
	ldapLogin: async ({ request }) => {
		// LDAP sisteminin aktif olup olmadığını kontrol et
		if (env.LDAP_ACTIVE !== 'true') {
			return fail(400, {
				ldapError: 'Kurumsal giriş (LDAP) sistemi şu anda aktif değildir.'
			});
		}

		const data = await request.formData();
		const email = data.get('ldapEmail');
		const password = data.get('ldapPassword');

		if (!email || !password) {
			return fail(400, { ldapError: 'Lütfen tüm alanları doldurun.' });
		}

		// Kullanıcı adına domain ekleme (ahmet -> ahmet@yee.gov.tr)
		let username = email;
		if (!username.includes('@')) {
			// username += '@yee.org.tr';
			username += '@' + env.LDAP_DOMAIN;
		}

		const config = {
			url: env.LDAP_URL,
			baseDN: env.LDAP_BASE_DN
		};

		// LDAP İşlemi (Promise yapısı)
		return new Promise((resolve) => {
			const ad = new ActiveDirectory(config);

			// Giriş Denemesi
			ad.authenticate(username, password, function (err, auth) {
				if (err) {
					console.error('LDAP Hatası:', err);
					resolve(fail(401, { ldapError: 'Giriş yapılamadı. Bilgileri kontrol edin.' }));
					return;
				}

				if (auth) {
					// Şifre doğru, şimdi bilgileri çek
					ad.findUser(username, function (err, user) {
						if (err || !user) {
							resolve(fail(500, { ldapError: 'Bilgiler alınamadı.' }));
							return;
						}

						// Başarılı! Verileri Frontend'e yolla
						resolve({
							success: true,
							isLdap: true,
							ldapUser: {
								name: user.givenName || '',
								surname: user.sn || '',
								title: user.title || '',
								unit: user.department || '',
								phone: user.telephoneNumber || '',
								email: user.mail || email
							}
						});
					});
				} else {
					resolve(fail(401, { ldapError: 'Şifre yanlış.' }));
				}
			});
		});
	}
};
