import { Injectable, LoggerService, LogLevel } from '@nestjs/common';

@Injectable()
export class JsonLoggerService implements LoggerService {
  private context: string;

  constructor(context?: string) {
    this.context = context || 'App';
  }

  log(message: any, ...optionalParams: any[]) {
    this.output('log', message, optionalParams);
  }

  error(message: any, ...optionalParams: any[]) {
    this.output('error', message, optionalParams);
  }

  warn(message: any, ...optionalParams: any[]) {
    this.output('warn', message, optionalParams);
  }

  debug?(message: any, ...optionalParams: any[]) {
    if (process.env.LOG_LEVEL !== 'debug') return;
    this.output('debug', message, optionalParams);
  }

  verbose?(message: any, ...optionalParams: any[]) {
    if (process.env.LOG_LEVEL !== 'verbose') return;
    this.output('verbose', message, optionalParams);
  }

  private output(level: LogLevel, message: any, optionalParams: any[]) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      context: this.context,
      message: typeof message === 'string' ? message : JSON.stringify(message),
      ...(optionalParams.length > 0 && { meta: optionalParams }),
      ...(process.env.NODE_ENV === 'production' && {
        pid: process.pid,
        hostname: require('os').hostname(),
      }),
    };
    // 输出单行 JSON（方便 ELK/Grafana Loki 收集）
    process.stdout.write(JSON.stringify(logEntry) + '\n');
  }
}
