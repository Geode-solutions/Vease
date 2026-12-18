// The part of the contract about the requests to the microservices. Like contract.ts, it only imports types
import type {
  HttpJsonRpcSchema,
  Microservice as RequestMicroservice,
} from "@ogw_internal/utils/api_fetch";
import type { HttpRequestCallbacks } from "@ogw_internal/stores/microservice";
import type { Microservice as InfraMicroservice } from "@ogw_front/stores/infra";
import type { Schemas as OpengeodewebBackSchemas } from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import type { Schemas as VeaseBackSchemas } from "@geode/vease-back/vease_back_typed_schemas.js";

type BackSchemas = OpengeodewebBackSchemas & VeaseBackSchemas;
type RequestSchema = HttpJsonRpcSchema;
type RequestCallbacks<Response> = HttpRequestCallbacks<Response>;

// The store of the microservice of an extension: Vease connects it and sends its requests
type ExtensionMicroservice = InfraMicroservice & RequestMicroservice;

export type { BackSchemas, ExtensionMicroservice, RequestCallbacks, RequestSchema };
