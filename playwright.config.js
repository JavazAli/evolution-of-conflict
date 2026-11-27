import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/e2e',timeout:45000,use:{baseURL:process.env.E2E_BASE_URL||'http://127.0.0.1:4173',trace:'retain-on-failure'},webServer:process.env.E2E_BASE_URL?undefined:{command:'node scripts/serve.js',url:'http://127.0.0.1:4173',reuseExistingServer:true}});
