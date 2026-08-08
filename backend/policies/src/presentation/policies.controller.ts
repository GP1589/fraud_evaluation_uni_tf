import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
} from "@nestjs/common";

import { PolicyService } from "../application/policy.service";
import { CreatePolicyDto, UpdatePolicyDto } from "../application/dto";
import {
  PolicyAlreadyExistsError,
  PolicyNotFoundError,
} from "../domain/errors";
import { toPolicyResponse } from "./mappers";

@Controller()
export class PoliciesController {
  constructor(@Inject(PolicyService) private readonly policyService: PolicyService) {}

  @Get()
  async list() {
    const policies = await this.policyService.list();
    return { policies: policies.map(toPolicyResponse) };
  }

  @Get(":policy_id")
  async get(@Param("policy_id") policyId: string) {
    try {
      const policy = await this.policyService.get(policyId);
      return { policy: toPolicyResponse(policy) };
    } catch (error) {
      if (error instanceof PolicyNotFoundError) {
        throw new HttpException("Policy not found", HttpStatus.NOT_FOUND);
      }
      throw error;
    }
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreatePolicyDto) {
    try {
      const policy = await this.policyService.create(dto);
      return { policy: toPolicyResponse(policy) };
    } catch (error) {
      if (error instanceof PolicyAlreadyExistsError) {
        throw new HttpException(
          "Policy already exists",
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
  }

  @Put(":policy_id")
  async update(@Param("policy_id") policyId: string, @Body() dto: UpdatePolicyDto) {
    try {
      const policy = await this.policyService.update(policyId, dto);
      return { policy: toPolicyResponse(policy) };
    } catch (error) {
      if (error instanceof PolicyNotFoundError) {
        throw new HttpException("Policy not found", HttpStatus.NOT_FOUND);
      }
      throw error;
    }
  }

  @Delete(":policy_id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param("policy_id") policyId: string) {
    try {
      await this.policyService.delete(policyId);
    } catch (error) {
      if (error instanceof PolicyNotFoundError) {
        throw new HttpException("Policy not found", HttpStatus.NOT_FOUND);
      }
      throw error;
    }
  }
}
