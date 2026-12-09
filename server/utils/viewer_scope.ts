// Forwards the viewerId to a controller command only when the request has one
function viewerScope(params: { viewerId?: string }): { viewerId?: string } {
  if (params.viewerId === undefined) {
    return {};
  }
  return { viewerId: params.viewerId };
}

export { viewerScope };
