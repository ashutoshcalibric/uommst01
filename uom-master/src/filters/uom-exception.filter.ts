import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class UomExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errorCode = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      
      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const responseObj = exceptionResponse as any;
        message = responseObj.message || responseObj.error || message;
        errorCode = responseObj.errorCode || responseObj.code || errorCode;
      }

      // Map specific error codes
      if (message.includes('system-managed')) {
        errorCode = 'ERR-UOM-001';
      } else if (message.includes('already exists')) {
        errorCode = 'ERR-UOM-002';
      } else if (message.includes('Base standard already defined')) {
        errorCode = 'ERR-UOM-003';
      } else if (message.includes('active references found')) {
        errorCode = 'ERR-UOM-004';
      } else if (message.includes('decimal_precision must be between')) {
        errorCode = 'ERR-UOM-005';
      } else if (message.includes('read-only for system-managed')) {
        errorCode = 'ERR-UOM-006';
      } else if (message.includes('PACKAGING class UOMs must have NULL global_factor')) {
        errorCode = 'ERR-UOM-007';
      }
    }

    const errorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      errorCode,
      message,
    };

    response.status(status).json(errorResponse);
  }
}
