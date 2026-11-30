import 'dotenv/config';
import app from './app.js';
import { localUnlimitedAi } from './services/ai-config.js';

const port = process.env.PORT || 3000;

const unlimited = localUnlimitedAi();
const address = unlimited ? { port, host: '127.0.0.1' } : port;
app.listen(address, () => {
  console.log(`Career Compass API is listening on port ${port}`);
  if (unlimited) console.log('Local AI daily quota bypass is active on loopback.');
});
