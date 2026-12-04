import '../env.js';
import pg from 'pg';
import { databaseOptions } from './production-readiness.js';

const { Pool } = pg;

const pool = new Pool(databaseOptions());

export default pool;
