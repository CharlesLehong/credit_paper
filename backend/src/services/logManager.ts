import { EventEmitter } from 'events';
import { Response } from 'express';
import { settings } from '../config/settings';
import logger from '../utils/logging';

interface LogQueue {
  emitter: EventEmitter;
  created_at: Date;
}

const queues = new Map<string, LogQueue>();

export function create_log_queue(task_id: string): EventEmitter {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(20);
  queues.set(task_id, { emitter, created_at: new Date() });
  logger.debug(`Created log queue for task ${task_id}`);
  return emitter;
}

export function get_log_queue(task_id: string): EventEmitter | null {
  return queues.get(task_id)?.emitter ?? null;
}

export function push_log(task_id: string, event: string, data: string): void {
  const queue = queues.get(task_id);
  if (queue) {
    queue.emitter.emit(event, data);
  }
}

export function destroy_log_queue(task_id: string): void {
  const queue = queues.get(task_id);
  if (queue) {
    queue.emitter.removeAllListeners();
    queues.delete(task_id);
    logger.debug(`Destroyed log queue for task ${task_id}`);
  }
}

export function stream_sse(task_id: string, res: Response): void {
  let emitter = get_log_queue(task_id);

  // If queue doesn't exist yet (race condition), create one and wait
  if (!emitter) {
    emitter = create_log_queue(task_id);
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const send_event = (event: string, data: string) => {
    res.write(`event: ${event}\ndata: ${data}\n\n`);
  };

  const on_log = (data: string) => send_event('log', data);
  const on_stage = (data: string) => send_event('stage', data);
  const on_section = (data: string) => send_event('section', data);
  const on_complete = (data: string) => {
    send_event('complete', data || 'done');
    cleanup();
  };
  const on_error = (data: string) => {
    send_event('error', data);
    cleanup();
  };

  emitter.on('log', on_log);
  emitter.on('stage', on_stage);
  emitter.on('section', on_section);
  emitter.on('complete', on_complete);
  emitter.on('error', on_error);

  // Heartbeat to keep connection alive through proxies
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, settings.sse_heartbeat_interval);

  const cleanup = () => {
    clearInterval(heartbeat);
    emitter.off('log', on_log);
    emitter.off('stage', on_stage);
    emitter.off('section', on_section);
    emitter.off('complete', on_complete);
    emitter.off('error', on_error);
    res.end();
  };

  res.on('close', cleanup);
}
