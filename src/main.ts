import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { CondoviveService } from './condovive.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);

  // Aquí ya viste: "Nest application successfully started"
  const condoviveService = app.get(CondoviveService);
  await condoviveService.initApp();
  await condoviveService.delay(1000)
  condoviveService.running = true;
  let promise = condoviveService.runAutomationLoop();

}
bootstrap();
