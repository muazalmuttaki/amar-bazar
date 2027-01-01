import { Prisma, UserRole } from '@prisma/client';
import { prisma } from './prisma';

export interface AuditActor {
  id: number;
  email: string;
  role: UserRole;
}

export interface CreateAuditLogInput {
  actor: AuditActor;
  action: string;
  targetType: string;
  targetId?: string | number | null;
  details?: Prisma.InputJsonValue;
}

export async function writeAuditLog(
  input: CreateAuditLogInput,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<void> {
  await client.auditLog.create({
    data: {
      userId: input.actor.id,
      userEmail: input.actor.email,
      userRole: input.actor.role,
      action: input.action,
      targetType: input.targetType,
      targetId:
        input.targetId !== undefined && input.targetId !== null
          ? String(input.targetId)
          : null,
      ...(input.details !== undefined ? { details: input.details } : {}),
    },
  });
}
