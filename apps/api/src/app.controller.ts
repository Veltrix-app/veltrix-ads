import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import type { ServiceBlueprint } from './domain/service-blueprint';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getOverview(): ServiceBlueprint {
    return this.appService.getOverview();
  }
}
