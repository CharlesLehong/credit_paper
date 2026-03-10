import winston from 'winston';
import { settings } from '../config/settings';

const logger = winston.createLogger({
  level: settings.node_env === 'development' ? 'debug' : 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    settings.node_env === 'development'
      ? winston.format.combine(winston.format.colorize(), winston.format.simple())
      : winston.format.json()
  ),
  transports: [new winston.transports.Console()],
});

export default logger;
