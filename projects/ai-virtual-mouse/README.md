# Gesture Pilot — AI Virtual Mouse

A hand-tracking virtual mouse project with two modes:

- `index.html` is a browser demo that tracks 21 MediaPipe hand landmarks, maps the index fingertip to a virtual pointer, and uses a thumb-index pinch to click sample controls inside the demo panel.
- `virtual_mouse.py` is an optional Python companion that can control the operating-system pointer with PyAutoGUI. It only enables OS control when the user explicitly supplies `--enable-system-control`; without that flag it previews gestures only. Q or Esc exits, and PyAutoGUI's upper-left failsafe remains enabled.

## Browser demo

Run `python -m http.server 8000` in this folder and visit `http://localhost:8000`. Camera permission is needed. The first run downloads MediaPipe Tasks Vision, its WASM files, and the Hand Landmarker model from public CDNs. Browser mode never moves the real system pointer.

## Python companion

Install Python 3.9–3.12 and the packages in `requirements.txt`:

```sh
python -m pip install -r requirements.txt
python virtual_mouse.py
```

That starts in preview-only mode. To opt in to system pointer movement and pinch-to-click:

```sh
python virtual_mouse.py --enable-system-control
```

The script uses a webcam, maps the index fingertip to the screen, and clicks on a pinch transition. Keep your hand clear of the camera when you need the pointer to stop; move the pointer to the upper-left corner for PyAutoGUI's failsafe. Press Q or Esc to quit.

## Limitations

Hand landmarks and pinch gestures can be misread because of lighting, occlusion, camera placement, or movement. The browser demo is confined to its own controls. OS control is opt-in, and the script should only be run when you intentionally want it to move and click the system pointer.
