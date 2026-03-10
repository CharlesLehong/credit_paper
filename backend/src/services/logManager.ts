import { EventEmitter } from 'events';
import { Response } from 'express';
import { settings } from '../config/settings';
import logger from '../utils/logging';

interface LogQueue {
  emitter: EventEmitter;
  createdAt: Date;
}

const queues = new Map<string, LogQueue>();

export function createLogQueue(taskId: string): EventEmitter {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(20);
  queues.set(taskId, { emitter, createdAt: new Date() });
  logger.debug(`Created log queue for task ${taskId}`);
  return emitter;
}

export function getLogQueue(taskId: string): EventEmitter | null {
  return queues.get(taskId)?.emitter ?? null;
}

export function pushLog(taskId: string, event: string, data: string): void {
  const queue = queues.get(taskId);
  if (queue) {
    queue.emitter.emit(event, data);
  }
}

export function destroyLogQueue(taskId: string): void {
  const queue = queues.get(taskId);
  if (queue) {
    queue.emitter.removeAllListeners();
    queues.delete(taskId);
    logger.debug(`Destroyed log queue for task ${taskId}`);
  }
}

export function streamSSE(taskId: string, res: Response): void {
  const emitter = getLogQueue(taskId);
  if (!emitter) {
    res.status(404).json({ error: 'No active task found' });
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const sendEvent = (event: string, data: string) => {
    res.write(`event: ${event}\ndata: ${data}\n\n`);
  };

  const onLog = (data: string) => sendEvent('log', data);
  const onStage = (data: string) => sendEvent('stage', data);
  const onSection = (data: string) => sendEvent('section', data);
  const onComplete = (data: string) => {
    sendEvent('complete', data || 'done');
    cleanup();
  };
  const onError = (data: string) => {
    sendEvent('error', data);
    cleanup();
  };

  emitter.on('log', onLog);
  emitter.on('stage', onStage);
  emitter.on('section', onSection);
  emitter.on('complete', onComplete);
  emitter.on('error', onError);

  // Heartbeat to keep connection alive through proxies
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, settings.sseHeartbeatInterval);

  const cleanup = () => {
    clearInterval(heartbeat);
    emitter.off('log', onLog);
    emitter.off('stage', onStage);
    emitter.off('section', onSection);
    emitter.off('complete', onComplete);
    emitter.off('error', onError);
    res.end();
  };

  res.on('close', cleanup);
}
