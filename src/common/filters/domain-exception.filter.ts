import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { ConflictException } from '../exceptions/conflict.exception.js';
import { DomainValidationException } from '../exceptions/validation.exception.js';
import { NotFoundException } from '../exceptions/not-found.exception.js';
import { UnauthorizedException } from '../exceptions/unauthorized.exception.js';

@Catch(
  NotFoundException,
  ConflictException,
  DomainValidationException,
  UnauthorizedException,
)
export class DomainExceptionFilter implements ExceptionFilter {
  catch(exception: Error, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const statusMap: Record<string, number> = {
      NotFoundException: HttpStatus.NOT_FOUND,
      ConflictException: HttpStatus.CONFLICT,
      DomainValidationException: HttpStatus.UNPROCESSABLE_ENTITY,
      UnauthorizedException: HttpStatus.UNAUTHORIZED,
    };

    const status =
      statusMap[exception.name] ?? HttpStatus.INTERNAL_SERVER_ERROR;

    response.status(status).json({
      statusCode: status,
      error: exception.name,
      message: exception.message,
    });
  }
}
