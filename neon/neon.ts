import {defineConfig} from '@neon/config/v1';
export default defineConfig({functions:{classroom:{name:'Evolution of Conflict API',source:'./functions.js',env:{ADMIN_SECRET:process.env.ADMIN_SECRET!,SIGNING_SECRET:process.env.SIGNING_SECRET!,HASH_PEPPER:process.env.HASH_PEPPER!,PUBLIC_ORIGIN:'https://javazali.github.io'}}}});
