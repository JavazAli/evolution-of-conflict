import pg from 'pg';
import {readFile} from 'node:fs/promises';
if(!process.env.DATABASE_URL)throw Error('Set DATABASE_URL in the process environment; never put it in the frontend or repository.');
const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:10000});
try{await client.connect();await client.query('BEGIN');await client.query(await readFile(new URL('./schema.sql',import.meta.url),'utf8'));await client.query('COMMIT');console.log('Application schema applied.');}
catch{try{await client.query('ROLLBACK');}catch{}console.error('Schema migration failed. No credentials or data have been logged.');process.exitCode=1;}
finally{await client.end();}
