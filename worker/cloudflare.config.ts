import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "api",
		compatibilityDate: "2026-12-01",
		entrypoint: "index.ts",
		workersDev: true,
		previewUrls: false,
		env: {
			DIARIES: bindings.rateLimit({
				namespace: "1001",
				simple: {
					limit: 30,
					period: 60,
				},
			}),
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
					limit: 300,
					period: 60,
				},
			}),
			POSTERS: bindings.rateLimit({
				namespace: "1004",
				simple: {
					limit: 1200,
					period: 60,
				},
			}),
		},
	},
});
