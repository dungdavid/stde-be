import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createApp } from './create-app';

async function bootstrap() {
  const app = await createApp();
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  const port = configService.get<number>('port', 4000);
  const apiPrefix = configService.get<string>('apiPrefix', 'api/v1');
  await app.listen(port);
  logger.log(`Application listening on port ${port} (prefix: /${apiPrefix})`);
  logger.log('Swagger docs available at /api/docs');
}

void bootstrap();
