import pg from 'pg';
import {attachDatabasePool} from '@neon/functions';
import {createApi} from './server.js';

// Functions are long-running Node processes: share a small, attached native Postgres pool.
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:8000,idleTimeoutMillis:30000,statement_timeout:5000,application_name:'evolution-of-conflict'});
attachDatabasePool(pool);
// Never log connection strings, query parameters, identities or raw database errors.
pool.on('error',()=>{});
export default createApi({query:(sql,params)=>pool.query(sql,params),env:process.env});
