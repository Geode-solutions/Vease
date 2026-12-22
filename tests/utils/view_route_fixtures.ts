// What the view, viewer and viewers browser commands answer, for the response check of their controller routes

const VIEW_ANGLE = 30;
const DISTANCE = 1.7;
const FIRST_POSITION_ID = 1;
const SECOND_POSITION_ID = 2;
const MAX_VIEWERS = 4;

// A camera as the browser describes it, in scene coordinates
const CAMERA = {
  position: [1, 1, 1],
  focalPoint: [0, 0, 0],
  viewUp: [0, 0, 1],
  viewAngle: VIEW_ANGLE,
  distance: DISTANCE,
};

const CAMERA_POSITIONS = [
  { id: FIRST_POSITION_ID, name: "top" },
  { id: SECOND_POSITION_ID, name: "side" },
];

const ORIENTATIONS = ["xplus", "xminus", "yplus", "yminus", "zplus", "zminus"];

// Two viewers whose cameras are linked
const VIEWERS = {
  viewers: [
    { id: "viewer_1", name: "Viewer 1" },
    { id: "viewer_2", name: "Viewer 2" },
  ],
  links: [["viewer_1", "viewer_2"]],
  maxViewers: MAX_VIEWERS,
};

export { CAMERA, CAMERA_POSITIONS, FIRST_POSITION_ID, ORIENTATIONS, VIEWERS };
