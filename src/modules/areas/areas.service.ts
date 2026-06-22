import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAreaDto } from './dto/create-area.dto';
import { UpdateAreaDto } from './dto/update-area.dto';

@Injectable()
export class AreasService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.area.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
    });
  }

  async create(userId: string, dto: CreateAreaDto) {
    return this.prisma.area.create({
      data: {
        userId,
        name: dto.name,
        kind: dto.kind ?? 'OTRO',
        color: dto.color ?? null,
        icon: dto.icon ?? null,
      },
    });
  }

  async update(userId: string, areaId: string, dto: UpdateAreaDto) {
    const area = await this.prisma.area.findFirst({
      where: { id: areaId, userId },
      select: { id: true },
    });
    if (!area) throw new NotFoundException('Area no encontrada');

    return this.prisma.area.update({
      where: { id: areaId },
      data: {
        name: dto.name,
        kind: dto.kind,
        color: dto.color,
        icon: dto.icon,
      },
    });
  }

  async remove(userId: string, areaId: string) {
    const area = await this.prisma.area.findFirst({
      where: { id: areaId, userId },
      select: { id: true },
    });
    if (!area) throw new NotFoundException('Area no encontrada');

    return this.prisma.area.delete({ where: { id: areaId } });
  }
}
