import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessGuard } from '../auth/access.guard';
import type { AccessContext } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { ListCampaignsDto } from './dto/list-campaigns.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { UpdateProofReviewDto } from './dto/update-proof-review.dto';
import { UpdateCampaignTargetDto } from './dto/update-campaign-target.dto';
import { UpdateSubmissionReviewDto } from './dto/update-submission-review.dto';
import { UpdateTargetFinanceDto } from './dto/update-target-finance.dto';
import { CampaignsService } from './campaigns.service';

@Controller('campaigns')
@UseGuards(AccessGuard)
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get()
  list(@CurrentUser() user: AccessContext, @Query() query: ListCampaignsDto) {
    return this.campaignsService.listForViewer(user, query);
  }

  @Get(':slug')
  findOne(@CurrentUser() user: AccessContext, @Param('slug') slug: string) {
    return this.campaignsService.findBySlugForViewer(user, slug);
  }

  @Post()
  create(@CurrentUser() user: AccessContext, @Body() body: CreateCampaignDto) {
    return this.campaignsService.create(user, body);
  }

  @Patch(':slug')
  update(
    @CurrentUser() user: AccessContext,
    @Param('slug') slug: string,
    @Body() body: UpdateCampaignDto,
  ) {
    return this.campaignsService.updateCampaign(user, slug, body);
  }

  @Patch(':slug/targets/:targetId')
  updateTarget(
    @CurrentUser() user: AccessContext,
    @Param('slug') slug: string,
    @Param('targetId') targetId: string,
    @Body() body: UpdateCampaignTargetDto,
  ) {
    return this.campaignsService.updateTarget(user, slug, targetId, body);
  }

  @Patch(':slug/targets/:targetId/finance')
  updateTargetFinance(
    @CurrentUser() user: AccessContext,
    @Param('slug') slug: string,
    @Param('targetId') targetId: string,
    @Body() body: UpdateTargetFinanceDto,
  ) {
    return this.campaignsService.updateTargetFinance(
      user,
      slug,
      targetId,
      body,
    );
  }

  @Post(':slug/submissions')
  createSubmission(
    @CurrentUser() user: AccessContext,
    @Param('slug') slug: string,
    @Body() body: CreateSubmissionDto,
  ) {
    return this.campaignsService.createSubmission(user, slug, body);
  }

  @Patch(':slug/submissions/:submissionId')
  reviewSubmission(
    @CurrentUser() user: AccessContext,
    @Param('slug') slug: string,
    @Param('submissionId') submissionId: string,
    @Body() body: UpdateSubmissionReviewDto,
  ) {
    return this.campaignsService.reviewSubmission(
      user,
      slug,
      submissionId,
      body,
    );
  }

  @Patch(':slug/submissions/:submissionId/proofs/:proofId')
  reviewProof(
    @CurrentUser() user: AccessContext,
    @Param('slug') slug: string,
    @Param('submissionId') submissionId: string,
    @Param('proofId') proofId: string,
    @Body() body: UpdateProofReviewDto,
  ) {
    return this.campaignsService.reviewProof(
      user,
      slug,
      submissionId,
      proofId,
      body,
    );
  }
}
