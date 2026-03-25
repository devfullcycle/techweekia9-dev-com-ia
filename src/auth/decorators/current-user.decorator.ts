import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../../users/enums/role.enum.js';

export interface CurrentUserPayload {
  id: string;
  email: string;
  role: Role;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentUserPayload => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ user: CurrentUserPayload }>();
    return request.user;
  },
);
