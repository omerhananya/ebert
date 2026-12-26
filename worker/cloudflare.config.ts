import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "api",
		compatibilityDate: "2026-12-01",
		entrypoint: "index.ts",
		workersDev: true,
		previewUrls: false,
		env: {
			REQUESTS: bindings.rateLimit({
				namespace: "1002",
				simple: {
					limit: 5,
					period: 60,
				},
			}),
			FILMS: bindings.rateLimit({
				namespace: "1003",
				simple: {
					limit: 600,
					period: 60,
				},
			}),
		},
	},
});
