// Third party imports
import { createApp, createRouter } from "h3";
import front_schemas from "@geode/opengeodeweb-front/opengeodeweb_front_typed_schemas.js";
import getIsAppReadyRoute from "@geode/opengeodeweb-front/server/api/microservice/app/get_is_app_ready.get.ts";
import requireInstanceToken from "@geode/opengeodeweb-front/server/middleware/require_instance_token.ts";
import setIsAppReadyRoute from "@geode/opengeodeweb-front/server/api/microservice/app/set_is_app_ready.post.ts";

// Local imports
import { type RouteServer, serveRoute } from "@vease_tests/utils/event_stream_client";
import loadRoute from "@vease_server/api/controller/data/load.post";
import loginRoute from "@vease_server/api/controller/auth/login.post";
import replyRoute from "@vease_server/api/controller/internal/commands/reply.post";
import schemas from "vease/vease_typed_schemas.js";
import streamRoute from "@vease_server/api/controller/internal/commands/stream.get";

const { get_is_app_ready, set_is_app_ready } = front_schemas.api.microservice.app;
const { auth, data, internal } = schemas.api.controller;

// The routes of a cloud instance that the demo and the page call, behind the check of the instance token
async function serveInstance(): Promise<RouteServer> {
  const router = createRouter()
    .get(`/${get_is_app_ready.$id}`, getIsAppReadyRoute)
    .post(`/${set_is_app_ready.$id}`, setIsAppReadyRoute)
    .get(`/${internal.commands.stream.$id}`, streamRoute)
    .post(`/${internal.commands.reply.$id}`, replyRoute)
    .post(`/${auth.login.$id}`, loginRoute)
    .post(`/${data.load.$id}`, loadRoute);
  const server = await serveRoute(createApp().use(requireInstanceToken).use(router).handler);
  return server;
}

export { serveInstance };
