module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/ldap/login',
      handler: 'api::ldap.ldap.login', // Tam yol tanımladık
      config: {
        auth: false,
      },
    },
  ],
};