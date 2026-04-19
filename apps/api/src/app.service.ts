import { Injectable } from '@nestjs/common';
import { serviceBlueprint, ServiceBlueprint } from './domain/service-blueprint';

@Injectable()
export class AppService {
  getOverview(): ServiceBlueprint {
    return serviceBlueprint;
  }
}
