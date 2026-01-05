import { fail } from '@sveltejs/kit';

export const actions = {
    ldapLogin: async ({ request, fetch }) => {
        const data = await request.formData();
        const email = data.get('ldapEmail');
        const password = data.get('ldapPassword');

        console.log("--- [SVELTE] İSTEK ALINDI ---", email);

        if (!email || !password) {
            return fail(400, { ldapError: 'Kullanıcı adı ve şifre giriniz.' });
        }

        try {
            // DİKKAT: 'localhost' yerine '127.0.0.1' kullandık (Windows için daha garanti)
            const response = await fetch('http://127.0.0.1:1337/api/ldap/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const result = await response.json();
            console.log("--- [SVELTE] STRAPI'DEN DÖNEN YANIT ---", result);

            if (!response.ok) {
                   return fail(response.status, { 
        ldapError: 'Kurumsal kimlik doğrulama sistemine şu an ulaşılamıyor. Lütfen daha sonra tekrar deneyiniz.' 
    });
            }

            return {
                success: true,
                isLdap: true,
                ldapUser: result.user
            };
        } catch (err) {
            console.error("--- [SVELTE] BAĞLANTI HATASI ---", err.message);
            return fail(500, { ldapError: 'Backend sunucusuna ulaşılamadı. Strapi çalışıyor mu?' });
        }
    }
};