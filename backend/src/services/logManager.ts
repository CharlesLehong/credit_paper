import { EventEmitter } from 'events';
import { Response } from 'express';
import { settings } from '../config/settings';
import { get_connection } from '../config/database';
import { AssessmentLog } from '../entities/assessment';
import logger from '../utils/logging';

const EVENT_TYPE_IDS: Record<string, number> = {
  log: 1,
  stage: 2,
  section: 3,
  complete: 4,
  error: 5,
};

interface LogQueue {
  emitter: EventEmitter;
  created_at: Date;
  log_counter: number;
}

const queues = new Map<string, LogQueue>();

export function create_log_queue(task_id: string): EventEmitter {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(20);
  queues.set(task_id, { emitter, created_at: new Date(), log_counter: 0 });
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

    // Persist to database (fire-and-forget)
    const sort_order = queue.log_counter++;
    const event_type_id = EVENT_TYPE_IDS[event];
    if (event_type_id) {
      persist_log(task_id, event_type_id, data, sort_order).catch(err => {
        logger.warn(`Failed to persist log for task ${task_id}: ${err.message}`);
      });
    }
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

// ── Persistence ──

async function persist_log(assessment_id: string, event_type_id: number, data: string, sort_order: number): Promise<void> {
  const repo = get_connection().getRepository(AssessmentLog);
  await repo.save(repo.create({ assessment_id, event_type_id, data, sort_order }));
}

export async function get_assessment_logs(assessment_id: string): Promise<AssessmentLog[]> {
  const repo = get_connection().getRepository(AssessmentLog);
  return repo.find({
    where: { assessment_id },
    relations: ['event_type'],
    order: { sort_order: 'ASC' },
  });
}
