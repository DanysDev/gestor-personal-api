export const Prisma = {
  PrismaClientKnownRequestError: class PrismaClientKnownRequestError extends Error {
    code: string;
    clientVersion: string;
    constructor(
      message: string,
      { code, clientVersion }: { code: string; clientVersion: string },
    ) {
      super(message);
      this.name = 'PrismaClientKnownRequestError';
      this.code = code;
      this.clientVersion = clientVersion;
    }
  },
};

export class PrismaClient {
  $connect = jest.fn().mockResolvedValue(undefined);
  $disconnect = jest.fn().mockResolvedValue(undefined);
  user = {
    findUnique: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
  };
  area = {
    createMany: jest.fn(),
    count: jest.fn(),
  };
  $extends = jest.fn();
}

export const AreaKind = {
  PRODUCTIVIDAD: 'PRODUCTIVIDAD',
  TRABAJO: 'TRABAJO',
  SALUD: 'SALUD',
  FINANZAS: 'FINANZAS',
  CREATIVIDAD: 'CREATIVIDAD',
  APRENDIZAJE: 'APRENDIZAJE',
  OTRO: 'OTRO',
} as const;

export const TaskStatus = {
  PENDIENTE: 'PENDIENTE',
  EN_PROGRESO: 'EN_PROGRESO',
  COMPLETADA: 'COMPLETADA',
  POSPUESTA: 'POSPUESTA',
} as const;

export const TaskPriority = {
  BAJA: 'BAJA',
  MEDIA: 'MEDIA',
  ALTA: 'ALTA',
  URGENTE: 'URGENTE',
} as const;

export const InboxItemStatus = {
  PENDIENTE: 'PENDIENTE',
  CONVERTIDO: 'CONVERTIDO',
  ARCHIVADO: 'ARCHIVADO',
} as const;

export const InboxItemType = {
  TASK: 'TASK',
  IDEA: 'IDEA',
  EXPENSE: 'EXPENSE',
  NOTE: 'NOTE',
  REMINDER: 'REMINDER',
} as const;
