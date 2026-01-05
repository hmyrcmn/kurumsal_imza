import adapter from '@sveltejs/adapter-auto';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		adapter: adapter()
	},
	onwarn: (warning, handler) => {
		// Disable a11y warnings
		if (warning.code?.startsWith('a11y_')) {
			return;
		}
		handler(warning);
	}
};

export default config;
