import '../env.js';
import pg from 'pg';
import { databaseOptions } from './options.js';

const { Pool } = pg;

const pool = new Pool(databaseOptions());

export default pool;
