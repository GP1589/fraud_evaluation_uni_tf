import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import serverlessExpress from "@codegenie/serverless-express";

import { AppModule } from "./app.module";

let serverlessExpressInstance: ReturnType<typeof serverlessExpress>;

async function setup(event: unknown, context: unknown) {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("/api/v1", { exclude: ["health", "ready"] });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      errorHttpStatusCode: 422,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  await app.init();

  serverlessExpressInstance = serverlessExpress({
    app: app.getHttpAdapter().getInstance(),
  });
  return serverlessExpressInstance(event, context);
}

export function handler(event: unknown, context: unknown) {
  if (serverlessExpressInstance) {
    return serverlessExpressInstance(event, context);
  }
  return setup(event, context);
}
