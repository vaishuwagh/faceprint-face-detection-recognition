# Pynexia Week 2 — Computer Vision & Real-Time Landmark Tracking

This repository now includes individual source archives for the three additional assignments. Each ZIP contains a standalone README and runnable implementation.

| Assignment | Archive | Main implementation |
| --- | --- | --- |
| Emotion Detection | `Emotion-Detection.zip` | Webcam/image expression score visualization with face-api.js |
| Human Pose Estimation | `Human-Pose-Estimation.zip` | Webcam/image skeleton tracking with MediaPipe Pose Landmarker |
| AI Virtual Mouse | `AI-Virtual-Mouse.zip` | MediaPipe hand tracking, pinch-to-click demo, and opt-in PyAutoGUI companion |

The Face Detection & Recognition app remains available in the repository root. The browser projects need a local web server and download model assets on first run. Expression scores are approximate visual categories, and pose/gesture estimates can be inaccurate. The virtual-mouse Python script starts in preview mode and needs `--enable-system-control` before it can move or click the operating-system pointer.
