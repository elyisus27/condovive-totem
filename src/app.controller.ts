import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ResponseGeneric } from './globals/response.class';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) { }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('run-condovive')
  runCondovive(): Promise<ResponseGeneric> {
    return this.appService.runCondovive();
  }

  @Get('stop-condovive')
  stopCondovive(): Promise<ResponseGeneric> {
    return this.appService.stopCondovive();
  }

  @Get('idle-condovive')
  idleCondovive(): Promise<ResponseGeneric> {
    return this.appService.idleCondovive();
  }

  @Get('dump-ui')
  dumpUi(): Promise<ResponseGeneric> {
    return this.appService.manualDumpUi();
  }
}
