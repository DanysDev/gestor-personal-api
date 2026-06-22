import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

function daysAgo(n: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}

async function main(): Promise<void> {
  const email = process.env.SEED_EMAIL ?? 'dev@gestor.local';
  const password = process.env.SEED_PASSWORD ?? 'password123';
  const passwordHash = await bcrypt.hash(password, 11);

  // ─── Usuario + áreas ──────────────────────────────────────────────────────

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      passwordHash,
      name: 'Usuario de desarrollo',
      profile: { create: { displayName: 'Usuario de desarrollo' } },
      areas: {
        create: [
          { name: 'Personal',     kind: 'OTRO',         color: '#0F766E' },
          { name: 'Trabajo',      kind: 'TRABAJO',      color: '#4F46E5' },
          { name: 'Salud',        kind: 'SALUD',        color: '#16A34A' },
          { name: 'Finanzas',     kind: 'FINANZAS',     color: '#D97706' },
          { name: 'Aprendizaje',  kind: 'APRENDIZAJE',  color: '#7C3AED' },
          { name: 'Creatividad',  kind: 'CREATIVIDAD',  color: '#E11D48' },
        ],
      },
    },
    select: { id: true, email: true },
  });

  const userId = user.id;

  // Obtener áreas (existan o se hayan creado ahora)
  const areas = await prisma.area.findMany({ where: { userId } });
  const areaByName = Object.fromEntries(areas.map((a) => [a.name, a.id]));

  // ─── Finance: cuentas ──────────────────────────────────────────────────────

  const account = await prisma.financeAccount.upsert({
    where: { userId_name: { userId, name: 'Cuenta principal' } },
    update: {},
    create: { userId, name: 'Cuenta principal', balance: 2500 },
  });

  await prisma.financeAccount.upsert({
    where: { userId_name: { userId, name: 'Efectivo' } },
    update: {},
    create: { userId, name: 'Efectivo', balance: 120 },
  });

  // ─── Finance: categorías ──────────────────────────────────────────────────

  const catAlimentacion = await prisma.financeCategory.upsert({
    where: { userId_name: { userId, name: 'Alimentación' } },
    update: {},
    create: { userId, name: 'Alimentación', budget: 400, color: '#16A34A' },
  });

  const catTransporte = await prisma.financeCategory.upsert({
    where: { userId_name: { userId, name: 'Transporte' } },
    update: {},
    create: { userId, name: 'Transporte', budget: 150, color: '#4F46E5' },
  });

  const catOcio = await prisma.financeCategory.upsert({
    where: { userId_name: { userId, name: 'Ocio' } },
    update: {},
    create: { userId, name: 'Ocio', budget: 200, color: '#E11D48' },
  });

  const catSuscripciones = await prisma.financeCategory.upsert({
    where: { userId_name: { userId, name: 'Suscripciones' } },
    update: {},
    create: { userId, name: 'Suscripciones', budget: 50, color: '#7C3AED' },
  });

  await prisma.financeCategory.upsert({
    where: { userId_name: { userId, name: 'Salud' } },
    update: {},
    create: { userId, name: 'Salud', color: '#0F766E' },
  });

  // ─── Finance: transacciones (solo si no hay) ──────────────────────────────

  const txCount = await prisma.transaction.count({ where: { userId } });
  if (txCount === 0) {
    await prisma.transaction.createMany({
      data: [
        // Ingresos
        { userId, accountId: account.id, type: 'INGRESO', amount: 2200, description: 'Nómina julio', date: daysAgo(15) },
        { userId, accountId: account.id, type: 'INGRESO', amount: 350, description: 'Freelance diseño web', date: daysAgo(8), categoryId: null },

        // Gastos este mes
        { userId, accountId: account.id, type: 'GASTO', amount: 89.50, description: 'Supermercado Mercadona', date: daysAgo(2), categoryId: catAlimentacion.id },
        { userId, accountId: account.id, type: 'GASTO', amount: 45.20, description: 'Supermercado Lidl', date: daysAgo(9), categoryId: catAlimentacion.id },
        { userId, accountId: account.id, type: 'GASTO', amount: 38.00, description: 'Abono transporte mensual', date: daysAgo(12), categoryId: catTransporte.id },
        { userId, accountId: account.id, type: 'GASTO', amount: 12.99, description: 'Netflix', date: daysAgo(5), categoryId: catSuscripciones.id },
        { userId, accountId: account.id, type: 'GASTO', amount: 9.99, description: 'Spotify', date: daysAgo(5), categoryId: catSuscripciones.id },
        { userId, accountId: account.id, type: 'GASTO', amount: 67.00, description: 'Cena con amigos', date: daysAgo(4), categoryId: catOcio.id },
        { userId, accountId: account.id, type: 'GASTO', amount: 24.50, description: 'Farmacia', date: daysAgo(7) },
        { userId, accountId: account.id, type: 'GASTO', amount: 18.00, description: 'Gasolina', date: daysAgo(3), categoryId: catTransporte.id },
        { userId, accountId: account.id, type: 'GASTO', amount: 55.00, description: 'Ropa', date: daysAgo(10), categoryId: catOcio.id },
        { userId, accountId: account.id, type: 'GASTO', amount: 32.80, description: 'Frutas y verduras mercado', date: daysAgo(6), categoryId: catAlimentacion.id },
      ],
    });
  }

  // ─── Metas (solo si no hay) ───────────────────────────────────────────────

  const goalCount = await prisma.goal.count({ where: { userId } });
  if (goalCount === 0) {
    const goalSalud = await prisma.goal.create({
      data: {
        userId,
        areaId: areaByName['Salud'],
        title: 'Mejorar condición física',
        description: 'Establecer rutina de ejercicio y hábitos saludables consistentes.',
        status: 'ACTIVA',
        targetDate: daysFromNow(90),
        progress: 30,
        milestones: {
          create: [
            { title: 'Correr 5km sin parar', status: 'COMPLETADO', targetDate: daysAgo(10) },
            { title: 'Hacer ejercicio 4 días/semana durante 1 mes', status: 'PENDIENTE', targetDate: daysFromNow(30) },
            { title: 'Reducir azúcar refinado', status: 'PENDIENTE' },
          ],
        },
      },
    });

    const goalAprendizaje = await prisma.goal.create({
      data: {
        userId,
        areaId: areaByName['Aprendizaje'],
        title: 'Dominar TypeScript avanzado',
        description: 'Profundizar en tipos avanzados, decoradores y patrones de diseño con TS.',
        status: 'ACTIVA',
        targetDate: daysFromNow(60),
        progress: 50,
        milestones: {
          create: [
            { title: 'Completar curso de generics y utility types', status: 'COMPLETADO' },
            { title: 'Construir proyecto con decoradores', status: 'PENDIENTE', targetDate: daysFromNow(21) },
            { title: 'Contribuir a proyecto open source TS', status: 'PENDIENTE' },
          ],
        },
      },
    });

    // ─── Tareas ───────────────────────────────────────────────────────────────

    const taskCount = await prisma.task.count({ where: { userId } });
    if (taskCount === 0) {
      await prisma.task.createMany({
        data: [
          {
            userId,
            areaId: areaByName['Trabajo'],
            title: 'Preparar presentación para el equipo',
            description: 'Resumen de avances del sprint y próximos pasos.',
            status: 'PENDIENTE',
            priority: 'URGENTE',
            dueDate: daysFromNow(1),
          },
          {
            userId,
            areaId: areaByName['Finanzas'],
            title: 'Revisar presupuesto del mes',
            description: 'Comparar gastos reales vs presupuestados en cada categoría.',
            status: 'PENDIENTE',
            priority: 'ALTA',
            dueDate: daysFromNow(2),
          },
          {
            userId,
            areaId: areaByName['Salud'],
            goalId: goalSalud.id,
            title: 'Reservar cita con médico de cabecera',
            status: 'PENDIENTE',
            priority: 'MEDIA',
            dueDate: daysFromNow(5),
          },
          {
            userId,
            areaId: areaByName['Aprendizaje'],
            goalId: goalAprendizaje.id,
            title: 'Completar módulo 3 del curso TypeScript',
            status: 'EN_PROGRESO',
            priority: 'MEDIA',
            dueDate: daysFromNow(7),
          },
          {
            userId,
            areaId: areaByName['Personal'],
            title: 'Organizar documentos importantes',
            status: 'PENDIENTE',
            priority: 'BAJA',
          },
          {
            userId,
            areaId: areaByName['Trabajo'],
            title: 'Responder correos pendientes del cliente',
            status: 'COMPLETADA',
            priority: 'ALTA',
            completedAt: daysAgo(1),
          },
          {
            userId,
            areaId: areaByName['Salud'],
            title: 'Comprar vitamina D y magnesio',
            status: 'COMPLETADA',
            priority: 'BAJA',
            completedAt: daysAgo(2),
          },
        ],
      });
    }

    // ─── Hábitos ──────────────────────────────────────────────────────────────

    const habitCount = await prisma.habit.count({ where: { userId } });
    if (habitCount === 0) {
      const habitAgua = await prisma.habit.create({
        data: {
          userId,
          areaId: areaByName['Salud'],
          goalId: goalSalud.id,
          name: 'Beber 2L de agua',
          description: 'Hidratación constante a lo largo del día.',
          frequency: 'DIARIO',
          targetCount: 1,
        },
      });

      const habitMeditar = await prisma.habit.create({
        data: {
          userId,
          areaId: areaByName['Personal'],
          name: 'Meditar 10 minutos',
          description: 'Sesión corta de mindfulness al despertar.',
          frequency: 'DIARIO',
          targetCount: 1,
        },
      });

      const habitLeer = await prisma.habit.create({
        data: {
          userId,
          areaId: areaByName['Aprendizaje'],
          goalId: goalAprendizaje.id,
          name: 'Lectura 30 minutos',
          description: 'Leer antes de dormir — técnico o desarrollo personal.',
          frequency: 'DIARIO',
          targetCount: 1,
        },
      });

      await prisma.habit.create({
        data: {
          userId,
          areaId: areaByName['Salud'],
          goalId: goalSalud.id,
          name: 'Ejercicio o caminata',
          description: 'Al menos 30 minutos de actividad física.',
          frequency: 'DIARIO',
          targetCount: 1,
        },
      });

      // Logs de hábitos (últimos días)
      const habitLogData = [
        // Agua: 6 de los últimos 7 días
        ...[0, 1, 2, 3, 5, 6].map((n) => ({ habitId: habitAgua.id, date: daysAgo(n) })),
        // Meditar: 4 de los últimos 7 días
        ...[0, 1, 3, 5].map((n) => ({ habitId: habitMeditar.id, date: daysAgo(n) })),
        // Lectura: 7 días seguidos
        ...[0, 1, 2, 3, 4, 5, 6].map((n) => ({ habitId: habitLeer.id, date: daysAgo(n) })),
      ];

      await prisma.habitLog.createMany({ data: habitLogData, skipDuplicates: true });
    }
  }

  // ─── Inbox / Ideas (solo si no hay) ───────────────────────────────────────

  const inboxCount = await prisma.inboxItem.count({ where: { userId } });
  if (inboxCount === 0) {
    await prisma.inboxItem.createMany({
      data: [
        { userId, content: 'Explorar Bun como alternativa a Node en el proyecto', suggestedType: 'IDEA', status: 'REVISANDO' },
        { userId, content: 'Crear rutina de mañana estructurada con bloques de tiempo', suggestedType: 'IDEA', status: 'ACCIONABLE' },
        { userId, content: 'Podcast interesante sobre gestión del tiempo - escuchar esta semana', suggestedType: 'NOTE', status: 'PENDIENTE' },
        { userId, content: 'Comprar regalo de cumpleaños para Ana', suggestedType: 'TASK', status: 'PENDIENTE' },
        { userId, content: 'Gasto en cafetería reunión con cliente', suggestedType: 'EXPENSE', status: 'PENDIENTE' },
        { userId, content: 'Refactorizar módulo de autenticación — demasiada lógica en el controlador', suggestedType: 'IDEA', status: 'PENDIENTE' },
      ],
    });
  }

  console.log('Seed completado:', user.email);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
