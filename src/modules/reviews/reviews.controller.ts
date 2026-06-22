import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('weekly')
  getWeeklyReview(@Request() req: any, @Query('weekOffset') weekOffset?: string) {
    const offset = weekOffset !== undefined ? parseInt(weekOffset, 10) : 0;
    return this.reviewsService.getWeeklyReview(req.user.id, isNaN(offset) ? 0 : offset);
  }
}
