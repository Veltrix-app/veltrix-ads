import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessGuard } from '../auth/access.guard';
import type { AccessContext } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { ListOperationsDto } from './dto/list-operations.dto';
import { UpdateDisputeCaseDto } from './dto/update-dispute-case.dto';
import { OperationsService } from './operations.service';

@Controller('ops')
@UseGuards(AccessGuard)
export class OperationsController {
  constructor(private readonly operationsService: OperationsService) {}

  @Get('overview')
  overview(
    @CurrentUser() user: AccessContext,
    @Query() query: ListOperationsDto,
  ) {
    return this.operationsService.getOverview(user, query.organizationSlug);
  }

  @Patch('disputes/:disputeId')
  updateDispute(
    @CurrentUser() user: AccessContext,
    @Param('disputeId') disputeId: string,
    @Body() body: UpdateDisputeCaseDto,
  ) {
    return this.operationsService.updateDispute(user, disputeId, body);
  }
}
