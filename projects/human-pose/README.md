# Motion Atlas — Human Pose Estimation

A browser-based pose estimator that detects up to two people, tracks 33 body landmarks, and draws a connected skeleton on webcam video or a selected image using MediaPipe Tasks Vision Pose Landmarker.

## Run

From this folder, run `python -m http.server 8000` and open `http://localhost:8000`. Camera access requires localhost or HTTPS. On first use the app downloads MediaPipe's JavaScript/WASM runtime and the Lite Pose Landmarker model from public CDNs.

## Implementation

The app requests camera video without audio, initializes PoseLandmarker in video mode, and processes each new frame. It draws visible keypoints and limbs, and reports how many landmarks pass the visibility threshold. Image mode uses the same model on one uploaded frame. Frames are processed in the browser and are not uploaded by this app.

## Limits

Landmark positions and visibility are estimates. Occlusion, unusual poses, lighting, motion blur, camera placement, and model bias can reduce accuracy. This demo is not a medical or safety assessment.
