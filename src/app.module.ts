import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CondoviveService } from './condovive.service';
//import { CameraLogService } from './camera-log.service';

@Module({
  imports: [],
  controllers: [AppController],
  providers: [AppService, CondoviveService /*CameraLogService*/],
})
export class AppModule {}
