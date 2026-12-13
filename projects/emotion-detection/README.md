# Expression Lens — Emotion Detection

A browser demo that locates faces and classifies visible facial expression patterns using face-api.js's pretrained Tiny Face Detector and Face Expression model. It works with a webcam or a selected image and overlays the leading expression and confidence scores.

## Run

From this folder, run `python -m http.server 8000` and open `http://localhost:8000`. Camera access is restricted to localhost or HTTPS. The first run downloads face-api.js and its model files from public CDNs, so internet access is needed.

## How it works

The model detects face boxes and returns scores for neutral, happy, sad, angry, fearful, disgusted, and surprised expressions. The UI ranks those scores and annotates each face in real time. Images and camera frames are processed in the browser and are not sent to an application server.

## Limitations and privacy

Expression scores are uncertain visual estimates. They do not reveal a person's actual emotion, intent, personality, or mental health. Results vary with pose, lighting, image quality, and model bias; do not use them for consequential decisions. Use images with permission. Camera access can be stopped with the Stop button. The external model files are fetched at runtime.
