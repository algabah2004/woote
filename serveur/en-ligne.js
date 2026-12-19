import { heberger } from './hebergement.js';

const { PORT, RAILWAY_VOLUME_MOUNT_PATH, DOSSIER } = process.env;
Object.assign(process.env, { WOOTE_DEEPSEEK:'0', WOOTE_GEMINI:'0', WOOTE_MAIRE_IA:'0' });
heberger(RAILWAY_VOLUME_MOUNT_PATH || DOSSIER).listen(Number(PORT || 8080), '0.0.0.0');
