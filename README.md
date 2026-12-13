# Week 2 Computer Vision Projects

This repository contains four separate demos for the Pynexia Week 2 computer vision assignments. Each project folder has its own README and can run independently.

| Project | Folder | Main technique |
| --- | --- | --- |
| Face Detection & Recognition | repository root | OpenCV Haar Cascade + face-api.js embeddings |
| Emotion Detection | [projects/emotion-detection](projects/emotion-detection) | face-api.js expression classifier |
| Human Pose Estimation | [projects/human-pose](projects/human-pose) | MediaPipe Pose Landmarker |
| AI Virtual Mouse | [projects/ai-virtual-mouse](projects/ai-virtual-mouse) | MediaPipe Hands + pinch gesture; optional PyAutoGUI companion |

Open a project's folder and follow its README to run it. Browser demos require localhost or HTTPS and download model assets on first use. The virtual mouse's Python companion only controls the OS pointer when explicitly started with `--enable-system-control`.

---

## Faceprint — Face Detection & Recognition

A browser-based face detection and recognition demo with a local reference gallery. It uses OpenCV.js and OpenCV's pretrained Haar frontal-face cascade to find faces in a webcam stream or uploaded image, and face-api.js's pretrained neural face-recognition model to create 128-value descriptors for reference photos and detected faces. OpenCV draws the bounding boxes; the descriptor matcher adds identity labels.

## Run it

Camera access requires a secure origin (`https://`) or `localhost`. From this folder, start a local static server:

```sh
python -m http.server 8000
```

Open <http://localhost:8000>. The app loads OpenCV.js, face-api.js, model weights, and the Haar cascade from their public hosts, so the first load needs an internet connection. Allow camera access when prompted, or use **Scan image**. To enroll someone, choose **People → Add a person** and upload clear, front-facing reference photos. Gallery records are saved in this browser's local storage; use **Remove** to delete an entry.

## Recognition notes

Detection uses OpenCV's `CascadeClassifier.detectMultiScale` with the pretrained frontal-face Haar cascade. Recognition uses the face-api.js FaceRecognitionNet descriptor and Euclidean distance to compare the detected face with enrolled descriptors (threshold 0.52). The result is a similarity match, not verified identity; performance depends on image quality, pose, lighting, and the chosen threshold. Use consented reference images and do not rely on it for access control or other consequential decisions.

## Privacy

Camera frames are processed in the current browser tab and are not uploaded by this app. Enrolled reference images and 128-value descriptors are stored in the browser's local storage on this device. Clearing this site's browser data removes the gallery. The static libraries, model weights, and cascade are fetched from their hosts at runtime.

## Files

- `index.html` — app structure and OpenCV.js loader
- `styles.css` — responsive dark dashboard styling
- `app.js` — camera/image input, Haar detection, enrollment, matching, and gallery
